import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { publicWebUrl } from "../_shared/safe-fetch.ts";
import { fetchPageMeta, normalizeUrl } from "../_shared/page-meta.ts";

// Lets a newsroom owner add one of their own stories by its web address.

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "story";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing authorization" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return json({ error: "Unauthorized" }, 401);

    const body = await req.json().catch(() => ({}));
    const newsroomId = body?.newsroom_id as string | undefined;
    const rawUrl = body?.url as string | undefined;
    if (!newsroomId || !rawUrl) return json({ error: "newsroom_id and url required" }, 400);
    // Only public web pages: no javascript: links, no private or internal addresses.
    if (!publicWebUrl(rawUrl)) {
      return json({ error: "Please paste the story's web address, starting with https://" }, 400);
    }

    const admin = createClient(supabaseUrl, serviceKey);

    const { data: membership } = await admin
      .from("newsroom_members")
      .select("id")
      .eq("newsroom_id", newsroomId)
      .eq("user_id", user.id)
      .eq("is_owner", true)
      .maybeSingle();
    if (!membership) return json({ error: "Not a newsroom owner" }, 403);

    const normalized = normalizeUrl(rawUrl);
    const parsed = new URL(normalized);

    // Dedupe — check existing stories for this normalized URL
    const { data: existing } = await admin
      .from("stories")
      .select("id, url")
      .eq("newsroom_id", newsroomId);
    if (existing?.some((s) => s.url && normalizeUrl(s.url) === normalized)) {
      return json({ error: "This story has already been added." }, 409);
    }

    const meta = await fetchPageMeta(normalized);
    const title = meta?.title || parsed.hostname;
    const slug = slugify(title) + "-" + crypto.randomUUID().slice(0, 8);

    const { error: insErr } = await admin.from("stories").insert({
      newsroom_id: newsroomId,
      slug,
      title,
      summary: meta?.summary ?? "",
      featured_image: meta?.image || null,
      url: normalized,
      source: "manual",
      added_by: user.id,
      published_at: meta?.publishedAt ?? new Date().toISOString(),
    });
    if (insErr) return json({ error: insErr.message }, 500);

    return json({ success: true });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
