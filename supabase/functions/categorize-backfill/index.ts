import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { classifyCategoriesSmart } from "../_shared/categorize.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const authHeader = req.headers.get("Authorization") ?? "";
  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // Authenticate caller and require admin role.
  const asUser = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user } } = await asUser.auth.getUser();
  if (!user) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const admin = createClient(url, serviceKey);
  const { data: role } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .maybeSingle();
  if (!role) {
    return new Response(JSON.stringify({ error: "forbidden" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const body = await req.json().catch(() => ({}));
  const batchSize = Math.min(Number(body?.batchSize) || 80, 200);
  const maxBatches = Math.min(Number(body?.maxBatches) || 30, 50);
  const timeBudgetMs = Math.min(Number(body?.timeBudgetMs) || 100_000, 140_000);
  const startedAt = Date.now();

  let totalProcessed = 0;
  let totalUpdated = 0;
  let batches = 0;
  // Track ids we've already attempted this run so we don't re-fetch rows the LLM couldn't classify.
  const skipIds = new Set<string>();

  while (batches < maxBatches && Date.now() - startedAt < timeBudgetMs) {
    let query = admin
      .from("stories")
      .select("id,title,summary")
      .or("categories.is.null,categories.eq.{}")
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(batchSize);
    if (skipIds.size > 0) {
      query = query.not("id", "in", `(${Array.from(skipIds).join(",")})`);
    }
    const { data: rows, error } = await query;
    if (error) {
      return new Response(JSON.stringify({ error: error.message, totalProcessed, totalUpdated }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!rows || rows.length === 0) break;

    let idx = 0;
    const CONCURRENCY = 6;
    async function worker() {
      while (idx < rows!.length) {
        const my = idx++;
        const row = rows![my];
        try {
          const cats = await classifyCategoriesSmart(row.title, row.summary);
          if (cats.length > 0) {
            const { error: upErr } = await admin
              .from("stories")
              .update({ categories: cats, category: cats[0] })
              .eq("id", row.id);
            if (!upErr) totalUpdated++;
          } else {
            skipIds.add(row.id);
          }
        } catch (e) {
          console.warn("[backfill] row", row.id, e instanceof Error ? e.message : String(e));
          skipIds.add(row.id);
        }
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
    totalProcessed += rows.length;
    batches++;
    // Cap skipIds to avoid overly long IN clause.
    if (skipIds.size > 2000) break;
  }

  return new Response(
    JSON.stringify({ totalProcessed, totalUpdated, batches, remainingSkipped: skipIds.size, elapsedMs: Date.now() - startedAt }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});
