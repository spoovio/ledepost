// Adds a story by another newsroom to a newsroom's "Suggestions" tab.
//
// The caller must own the newsroom. The story can be on Ledepost or not:
// if it is, we copy it from public.stories and link to its newsroom; if
// not, we read the page's title, lede, image and site name ourselves. Either
// way the owner only sends a link, so suggestions can't carry made-up titles.
// Up to 6 per newsroom (also enforced by the database).

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { publicWebUrl } from "../_shared/safe-fetch.ts";
import { fetchPageMeta, normalizeUrl, sameSite, siteDomain } from "../_shared/page-meta.ts";

const MAX_SUGGESTIONS = 6;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing authorization" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return json({ error: "Unauthorized" }, 401);

    const body = await req.json().catch(() => ({}));
    const newsroomId = typeof body?.newsroom_id === "string" ? body.newsroom_id : "";
    const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";
    if (!newsroomId || !rawUrl) return json({ error: "newsroom_id and url are required" }, 400);
    if (!publicWebUrl(rawUrl)) {
      return json({ error: "Please paste the story's web address, starting with https://" }, 400);
    }

    const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const { data: membership } = await admin
      .from("newsroom_members")
      .select("id")
      .eq("newsroom_id", newsroomId)
      .eq("user_id", user.id)
      .eq("is_owner", true)
      .maybeSingle();
    if (!membership) return json({ error: "Only the newsroom's owner can add suggestions" }, 403);

    const url = normalizeUrl(rawUrl);
    const host = siteDomain(url);

    const [{ data: newsrooms }, { data: current }] = await Promise.all([
      admin.from("newsrooms").select("id, name, website"),
      admin.from("newsroom_suggestions").select("url, position").eq("newsroom_id", newsroomId),
    ]);
    const own = newsrooms?.find((n) => n.id === newsroomId);
    if (own?.website && sameSite(host, siteDomain(own.website))) {
      return json({ error: "That's one of your own stories. Suggestions are for other newsrooms' work; use Feature on the Stories tab for your own." }, 400);
    }
    if ((current?.length ?? 0) >= MAX_SUGGESTIONS) {
      return json({ error: `You can suggest up to ${MAX_SUGGESTIONS} stories. Remove one first.` }, 409);
    }
    if (current?.some((s) => normalizeUrl(s.url) === url)) {
      return json({ error: "You've already suggested this story." }, 409);
    }

    // Is it a story Ledepost already has?
    const candidates = [...new Set([url, `${url}/`, rawUrl])];
    const { data: known } = await admin
      .from("stories")
      .select("slug, newsroom_id, title, summary, featured_image, published_at, url")
      .in("url", candidates)
      .eq("is_hidden", false)
      .limit(1);
    const story = known?.[0];
    if (story && story.newsroom_id === newsroomId) {
      return json({ error: "That's one of your own stories. Use Feature on the Stories tab instead." }, 400);
    }

    // Which newsroom on Ledepost published it, if any (by website domain).
    const sourceNewsroom = story
      ? newsrooms?.find((n) => n.id === story.newsroom_id)
      : newsrooms
          ?.filter((n) => n.id !== newsroomId && n.website && sameSite(host, siteDomain(n.website)))
          .sort((a, b) => siteDomain(b.website!).length - siteDomain(a.website!).length)[0];

    let row: {
      title: string;
      summary: string;
      image_url: string | null;
      published_at: string | null;
      source_name: string;
      story_slug: string | null;
    };
    if (story) {
      row = {
        title: story.title,
        summary: story.summary ?? "",
        image_url: story.featured_image,
        published_at: story.published_at,
        source_name: sourceNewsroom?.name ?? host,
        story_slug: story.slug,
      };
    } else {
      const meta = await fetchPageMeta(url);
      if (!meta?.title) {
        return json({ error: "We couldn't read that page. Check the link and try again." }, 422);
      }
      row = {
        title: meta.title,
        summary: meta.summary,
        image_url: meta.image || null,
        published_at: meta.publishedAt,
        source_name: sourceNewsroom?.name || meta.siteName || host,
        story_slug: null,
      };
    }

    const nextPosition = Math.max(-1, ...(current ?? []).map((s) => s.position ?? 0)) + 1;
    const { data: inserted, error: insErr } = await admin
      .from("newsroom_suggestions")
      .insert({
        newsroom_id: newsroomId,
        story_slug: row.story_slug,
        source_newsroom_id: sourceNewsroom?.id ?? null,
        source_name: row.source_name.slice(0, 200),
        url,
        title: row.title.slice(0, 500),
        summary: row.summary.slice(0, 1000),
        image_url: row.image_url,
        published_at: row.published_at,
        position: nextPosition,
        added_by: user.id,
      })
      .select("id")
      .single();
    if (insErr) {
      const msg = /up to 6/.test(insErr.message) ? insErr.message : "Could not save the suggestion";
      console.error("insert failed", insErr.message);
      return json({ error: msg }, insErr.code === "23505" ? 409 : 500);
    }

    return json({ success: true, id: inserted.id, source: row.source_name, on_ledepost: !!story });
  } catch (e) {
    console.error("add-newsroom-suggestion failed", String(e));
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
