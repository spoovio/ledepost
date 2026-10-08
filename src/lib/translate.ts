import { supabase } from "@/integrations/supabase/client";

export const LANG_KEY = "investigator-language";
export const AUTO_KEY = "investigator-auto-translate";

export interface TranslationResult {
  text: string;
  source: string;
}

const cache = new Map<string, TranslationResult>();

const keyFor = (target: string, text: string) => `${target}::${text}`;

/**
 * Translate a batch of strings in a single request.
 * Cached per (target, text) so re-opening a story costs nothing.
 */
export async function translateMany(texts: string[], target: string): Promise<TranslationResult[]> {
  const results: (TranslationResult | undefined)[] = texts.map((t) => cache.get(keyFor(target, t)));

  const missingIdx: number[] = [];
  results.forEach((r, i) => {
    if (!r) missingIdx.push(i);
  });
  if (missingIdx.length === 0) return results as TranslationResult[];

  // Deduplicate identical strings within the batch.
  const uniqueTexts = Array.from(new Set(missingIdx.map((i) => texts[i])));

  const { data, error } = await supabase.functions.invoke("translate", {
    body: { texts: uniqueTexts, target },
  });
  if (error) throw error;

  const items = (data as { items?: TranslationResult[] } | null)?.items;
  if (!Array.isArray(items) || items.length !== uniqueTexts.length) {
    throw new Error("Unexpected translation response");
  }

  uniqueTexts.forEach((text, i) => {
    const item = items[i];
    const result: TranslationResult = {
      text: item?.text ?? text,
      source: item?.source ?? "",
    };
    cache.set(keyFor(target, text), result);
  });

  return texts.map((t) => cache.get(keyFor(target, t)) ?? { text: t, source: "" });
}

export async function translate(text: string, target: string): Promise<TranslationResult> {
  const [result] = await translateMany([text], target);
  return result;
}

export async function translateText(text: string, target: string): Promise<string> {
  return (await translate(text, target)).text;
}

export function getAutoTranslateTarget(): string | null {
  const auto = localStorage.getItem(AUTO_KEY) === "true";
  const target = localStorage.getItem(LANG_KEY) || "en";
  if (!auto) return null;
  return target;
}

// Localized machine translation disclaimer. Falls back to English.
const DISCLAIMERS: Record<string, string> = {
  en: "⚠ Machine translation — accuracy not guaranteed.",
  es: "⚠ Traducción automática — precisión no garantizada.",
  fr: "⚠ Traduction automatique — précision non garantie.",
  de: "⚠ Maschinelle Übersetzung — Genauigkeit nicht garantiert.",
  it: "⚠ Traduzione automatica — accuratezza non garantita.",
  pt: "⚠ Tradução automática — precisão não garantida.",
  nl: "⚠ Machinevertaling — nauwkeurigheid niet gegarandeerd.",
  el: "⚠ Αυτόματη μετάφραση — η ακρίβεια δεν είναι εγγυημένη.",
  cs: "⚠ Strojový překlad — přesnost není zaručena.",
  pl: "⚠ Tłumaczenie maszynowe — dokładność nie jest gwarantowana.",
  ro: "⚠ Traducere automată — acuratețea nu este garantată.",
  hu: "⚠ Gépi fordítás — a pontosság nem garantált.",
  sv: "⚠ Maskinöversättning — noggrannhet kan inte garanteras.",
  da: "⚠ Maskinoversættelse — nøjagtighed ikke garanteret.",
  no: "⚠ Maskinoversettelse — nøyaktighet ikke garantert.",
  fi: "⚠ Konekäännös — tarkkuutta ei taata.",
  tr: "⚠ Makine çevirisi — doğruluk garanti edilmez.",
  ar: "⚠ ترجمة آلية — الدقة غير مضمونة.",
  he: "⚠ תרגום מכונה — הדיוק אינו מובטח.",
  ru: "⚠ Машинный перевод — точность не гарантируется.",
  uk: "⚠ Машинний переклад — точність не гарантується.",
  zh: "⚠ 机器翻译 — 准确性不保证。",
  ja: "⚠ 機械翻訳 — 正確性は保証されません。",
  ko: "⚠ 기계 번역 — 정확성은 보장되지 않습니다.",
  hi: "⚠ मशीनी अनुवाद — सटीकता की गारंटी नहीं।",
};

export function getTranslationDisclaimer(target: string): string {
  const base = target.split("-")[0].toLowerCase();
  return DISCLAIMERS[base] ?? DISCLAIMERS.en;
}
