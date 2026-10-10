// Transfers a claimed newsroom to a colleague and emails them about it.
//
// All the rules (caller must be the owner, colleague must have a confirmed
// account on the newsroom's email domain, etc.) are enforced by the SQL
// function public.transfer_newsroom_ownership, which we call with the
// caller's own credentials. That function also adds an in-app notification.
// Here we only add the email, sent through Brevo.

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { sendWithBrevo, SITE_URL } from "../_shared/brevo.ts";
import { emailLogoHtml } from "../_shared/email-templates/logo.tsx";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Missing authorization" }, 401);

  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userErr } = await userClient.auth.getUser();
  if (userErr || !user) return json({ error: "Unauthorized" }, 401);

  const body = await req.json().catch(() => ({}));
  const newsroomId = typeof body?.newsroom_id === "string" ? body.newsroom_id : "";
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (!newsroomId || !email) return json({ error: "newsroom_id and email are required" }, 400);

  const { data: newsroomName, error } = await userClient.rpc("transfer_newsroom_ownership", {
    _newsroom_id: newsroomId,
    _new_owner_email: email,
  });
  if (error) return json({ error: error.message }, 400);

  // The transfer is done. The email is a courtesy: if it fails, say so but don't undo anything.
  let emailed = true;
  try {
    const name = escapeHtml(String(newsroomName ?? "a newsroom"));
    const from = escapeHtml(user.email ?? "A colleague");
    const link = `${SITE_URL}/newsroom-admin`;
    await sendWithBrevo({
      to: email,
      subject: `You now manage ${newsroomName ?? "a newsroom"} on Ledepost`,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#111">
${emailLogoHtml(SITE_URL)}
<p>Hello,</p>
<p>${from} has handed <strong>${name}</strong> over to you on Ledepost. You now manage its page: the stories that appear, updates to followers, and its newsletter, support and social links.</p>
<p><a href="${link}" style="display:inline-block;background:#D97959;color:#121212;padding:10px 16px;text-decoration:none;border-radius:6px">Open the newsroom dashboard</a></p>
<p style="color:#555;font-size:13px">If you weren't expecting this, you can transfer it back or to someone else from the dashboard, or just reply to let us know.</p>
<p style="color:#555;font-size:13px">Ledepost</p>
</div>`,
      text:
        `${user.email ?? "A colleague"} has handed ${newsroomName ?? "a newsroom"} over to you on Ledepost.\n` +
        `You now manage its page. Open the dashboard: ${link}\n\n` +
        `If you weren't expecting this, you can transfer it back or to someone else from the dashboard.`,
      tags: ["newsroom-transfer"],
    });
  } catch (e) {
    emailed = false;
    console.error("transfer email failed", { newsroomId, err: String(e) });
  }

  return json({ success: true, newsroom: newsroomName, emailed });
});
