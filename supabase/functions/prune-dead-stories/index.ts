import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { safeFetch } from "../_shared/safe-fetch.ts";

const UA = "Mozilla/5.0 (compatible; LedepostBot/1.0; +https://ledepost.com)";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const expected = Deno.env.get("CRON_AUTH_TOKEN");
  if (!expected || req.headers.get("x-cron-auth") !== expected) {
    return json({ error: "Forbidden" }, 403);
  }
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceKey);

    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: stories, error } = await admin
      .from("stories")
      .select("id, url, consecutive_failures, dead_since")
      .not("url", "is", null)
      .or(`last_checked_at.is.null,last_checked_at.lt.${cutoff}`)
      .limit(50);
    if (error) return json({ error: error.message }, 500);

    let checked = 0;
    let hidden = 0;
    let recovered = 0;

    for (const s of stories ?? []) {
      checked++;
      let status = 0;
      try {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 10_000);
        // Only public web addresses are checked; anything else counts as unreachable.
        const res = await safeFetch(s.url!, {
          method: "HEAD",
          headers: { "User-Agent": UA },
          signal: controller.signal,
        });
        clearTimeout(t);
        status = res?.status ?? 0;
      } catch {
        status = 0;
      }

      const isDead = status === 404 || status === 410;
      const isOk = status >= 200 && status < 400;

      const patch: Record<string, unknown> = {
        last_checked_at: new Date().toISOString(),
        last_status: status,
      };

      if (isDead) {
        const fails = (s.consecutive_failures ?? 0) + 1;
        patch.consecutive_failures = fails;
        if (!s.dead_since) patch.dead_since = new Date().toISOString();
        const deadOver48h = s.dead_since && Date.now() - new Date(s.dead_since).getTime() > 48 * 3600 * 1000;
        if (fails >= 3 || deadOver48h) {
          patch.is_hidden = true;
          hidden++;
        }
      } else if (isOk) {
        if (s.dead_since || (s.consecutive_failures ?? 0) > 0) {
          patch.consecutive_failures = 0;
          patch.dead_since = null;
          patch.is_hidden = false;
          recovered++;
        }
      }
      await admin.from("stories").update(patch).eq("id", s.id);
    }

    return json({ checked, hidden, recovered });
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
