import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing authorization" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return json({ error: "Unauthorized" }, 401);
    // The email domain proves the claim, so the email must be confirmed.
    if (!user.email_confirmed_at) {
      return json({ error: "Please confirm your email address first" }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const newsroomId = body?.newsroom_id as string | undefined;
    if (!newsroomId) return json({ error: "newsroom_id required" }, 400);

    const admin = createClient(supabaseUrl, serviceKey);

    const { data: newsroom, error: nrErr } = await admin
      .from("newsrooms")
      .select("id, website")
      .eq("id", newsroomId)
      .maybeSingle();
    if (nrErr || !newsroom) return json({ error: "Newsroom not found" }, 404);
    if (!newsroom.website) return json({ error: "Newsroom has no website" }, 400);

    const emailDomain = (user.email ?? "").split("@")[1]?.toLowerCase() ?? "";
    let webDomain = "";
    try {
      webDomain = new URL(newsroom.website).hostname.replace(/^www\./, "").toLowerCase();
    } catch {
      return json({ error: "Invalid newsroom website" }, 400);
    }
    const ok = !!emailDomain && (emailDomain === webDomain || emailDomain.endsWith("." + webDomain));
    if (!ok) return json({ error: "Email domain does not match newsroom" }, 403);

    const { data: existing } = await admin
      .from("newsroom_members")
      .select("id")
      .eq("newsroom_id", newsroomId)
      .eq("is_owner", true)
      .maybeSingle();
    if (existing) return json({ error: "Newsroom already has an owner" }, 409);

    const { error: insErr } = await admin
      .from("newsroom_members")
      .insert({ newsroom_id: newsroomId, user_id: user.id, is_owner: true });
    if (insErr) return json({ error: insErr.message }, 500);

    await admin.from("profiles").update({ account_type: "newsroom" }).eq("user_id", user.id);

    await admin
      .from("newsroom_claims")
      .update({ status: "approved", reviewed_at: new Date().toISOString() })
      .eq("newsroom_id", newsroomId)
      .eq("user_id", user.id)
      .eq("status", "pending");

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
