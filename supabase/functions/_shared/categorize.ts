// Multilingual story classifier. Primary: LLM via Lovable AI Gateway.
// Fallback: keyword matcher covering EN/FR/ES/IT/NL/CS/EL/PT/DE/PL/HU/RO.
export type StoryCategory =
  | "environment"
  | "health"
  | "justice"
  | "migration"
  | "politics"
  | "technology";

const ALLOWED: StoryCategory[] = [
  "environment",
  "health",
  "justice",
  "migration",
  "politics",
  "technology",
];

const KEYWORDS: Record<StoryCategory, RegExp> = {
  environment:
    /\b(climate|carbon|emission|emissions|pollut\w*|biodivers\w*|wildlife|deforest\w*|fossil\s*fuel|renewable|ecolog\w*|clima|environnement|écolog\w*|medio\s*ambiente|milieu|natuur|životní\s*prostředí|περιβάλλον|κλιματ\w*|klima|umwelt|środowisk\w*|klimat\w*|éghajlat|környezet|mediu|schimbări\s*climatice)\b/i,
  migration:
    /\b(migrant\w*|migration|refugee\w*|asylum|asile|border|frontex|réfugié\w*|migrante\w*|frontera|μετανάστ\w*|πρόσφυγ\w*|uprchlík\w*|flüchtling\w*|geflüchtet\w*|asyl|uchodźc\w*|migrac\w*|menekült|migráció|refugiat\w*|azil)\b/i,
  technology:
    /\b(ai|a\.i\.|artificial\s+intelligence|algorithm\w*|software|cyber\w*|hacker\w*|tech|technolog\w*|data|startup|τεχνολογ\w*|tecnología|tecnologia|technologi\w*|technik|künstliche\s+intelligenz|sztuczna\s+inteligencja|technologi\w*|mesterséges\s+intelligencia|inteligență\s+artificială)\b/i,
  health:
    /\b(health|hospital|doctor|patient|disease|vaccine|covid|pandemic|santé|salud|saúde|gezondheid|zdraví|υγεία|medic\w*|gesundheit|krankenhaus|impfung|zdrowie|szpital|szczepion\w*|egészség|kórház|sănătate|spital|vaccin\w*)\b/i,
  justice:
    /\b(court|judge|trial|prosecut\w*|lawsuit|crimin\w*|justice|tribunal|justicia|giustizia|spravedl\w*|δικαιοσύνη|δικαστ\w*|gericht|richter|staatsanwalt\w*|sąd|prokurat\w*|bíróság|ügyész\w*|instanță|procuror)\b/i,
  politics:
    /\b(government|minister|parliament|election|president|policy|politic\w*|gobierno|gouvernement|governo|regering|vláda|κυβέρνηση|πολιτικ\w*|regierung|bundestag|wahl|rząd|parlament|wybor\w*|kormány|választás|guvern|alegeri|președinte)\b/i,
};

const ORDER: StoryCategory[] = [
  "environment",
  "migration",
  "technology",
  "health",
  "justice",
  "politics",
];

// Legacy single-category classifier — kept for callers that still want one pick.
export function classifyCategory(title: string | null, summary: string | null): StoryCategory | null {
  const cats = classifyCategories(title, summary);
  return cats[0] ?? null;
}

// Keyword classifier (fallback).
export function classifyCategories(title: string | null, summary: string | null): StoryCategory[] {
  const t = (title ?? "").toLowerCase();
  const s = (summary ?? "").toLowerCase();
  if (!t && !s) return [];
  const scored: { cat: StoryCategory; score: number }[] = [];
  for (const cat of ORDER) {
    const re = KEYWORDS[cat];
    const tMatches = (t.match(new RegExp(re.source, "gi")) ?? []).length;
    const sMatches = (s.match(new RegExp(re.source, "gi")) ?? []).length;
    const score = tMatches * 2 + sMatches;
    if (score > 0) scored.push({ cat, score });
  }
  if (scored.length === 0) return [];
  scored.sort((a, b) => b.score - a.score);
  const top = scored[0].score;
  return scored.filter((x) => x.score >= Math.max(1, top / 2)).slice(0, 3).map((x) => x.cat);
}

// LLM classifier via Lovable AI Gateway (OpenAI-compatible).
export async function classifyWithLLM(
  title: string | null,
  summary: string | null,
): Promise<StoryCategory[]> {
  const key = Deno.env.get("LOVABLE_API_KEY");
  if (!key) return [];
  const t = (title ?? "").trim();
  const s = (summary ?? "").trim();
  if (!t && !s) return [];

  const system =
    "You classify news stories into up to 3 topical categories. " +
    "Allowed categories (lowercase): environment, health, justice, migration, politics, technology. " +
    "Pick only categories clearly supported by the title/summary. If none fit, return an empty list. " +
    'Respond ONLY as JSON: {"categories":[...]}. Language-agnostic.';
  const user = `TITLE: ${t}\nSUMMARY: ${s || "(none)"}`;

  try {
    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_object" },
      }),
    });
    if (!resp.ok) {
      console.warn("[categorize] gateway", resp.status, await resp.text().catch(() => ""));
      return [];
    }
    const data = await resp.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return [];
    const parsed = JSON.parse(content);
    const raw = Array.isArray(parsed?.categories) ? parsed.categories : [];
    const out: StoryCategory[] = [];
    for (const c of raw) {
      const norm = String(c).toLowerCase().trim();
      if ((ALLOWED as string[]).includes(norm) && !out.includes(norm as StoryCategory)) {
        out.push(norm as StoryCategory);
      }
    }
    return out.slice(0, 3);
  } catch (e) {
    console.warn("[categorize] llm error", e instanceof Error ? e.message : String(e));
    return [];
  }
}

// LLM first, keyword fallback.
export async function classifyCategoriesSmart(
  title: string | null,
  summary: string | null,
): Promise<StoryCategory[]> {
  const llm = await classifyWithLLM(title, summary);
  if (llm.length > 0) return llm;
  return classifyCategories(title, summary);
}
