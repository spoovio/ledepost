// Permanently deletes the signed-in user's account.
//
// Most personal data is removed automatically when the auth user is deleted
// (ON DELETE CASCADE: profile, public profile, Must-Read list, follows,
// bookmarks, roles, claims and newsroom membership). This function first
// clears the few references that don't cascade, then deletes the user.
// A newsroom the user owned becomes unclaimed; its stories and updates stay.

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Missing authorization" }, 401);

  const url = Deno.env.get("SUPABASE_URL")!;
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userErr } = await userClient.auth.getUser();
  if (userErr || !user) return json({ error: "Unauthorized" }, 401);

  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== "DELETE") return json({ error: "Confirmation missing" }, 400);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const uid = user.id;
  const email = (user.email ?? "").toLowerCase();

  try {
    // References without ON DELETE CASCADE / SET NULL.
    await admin.from("newsroom_claims").update({ reviewed_by: null }).eq("reviewed_by", uid);
    await admin.from("notifications").delete().eq("user_id", uid);
    // Keep anonymous feedback, drop the email address.
    await admin.from("feedback").update({ email: null }).eq("user_id", uid);
    if (email) await admin.from("signup_waitlist").delete().eq("email", email);

    const { error } = await admin.auth.admin.deleteUser(uid);
    if (error) throw error;
  } catch (e) {
    console.error("delete-account failed", { uid, err: String(e) });
    return json({ error: "Could not delete the account. Please try again or contact us." }, 500);
  }

  console.log("Account deleted", { uid });
  return json({ success: true });
});
