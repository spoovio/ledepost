import { supabase } from "@/integrations/supabase/client";

export const LANG_KEY = "investigator-language";
export const AUTO_KEY = "investigator-auto-translate";

export interface TranslationResult {
  text: string;
  source: string;
}

// Matches the limits of the `translate` edge function.
const MAX_BATCH = 10;
const MAX_CHARS = 5000;
// How long to wait for more requests before sending a batch.
const BATCH_DELAY_MS = 25;

const keyFor = (target: string, text: string) => `${target}::${text}`;

// Finished translations, and requests already on their way, per (target, text).
const cache = new Map<string, TranslationResult>();
const inFlight = new Map<string, Promise<TranslationResult>>();

// Requests waiting to be sent, grouped by target language.
type Pending = { text: string; resolve: (r: TranslationResult) => void; reject: (e: unknown) => void };
const queues = new Map<string, Pending[]>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

async function sendBatch(target: string, batch: Pending[]) {
  try {
    const { data, error } = await supabase.functions.invoke("translate", {
      body: { texts: batch.map((p) => p.text), target },
    });
    if (error) throw error;
    const items = (data as { items?: TranslationResult[] } | null)?.items;
    if (!Array.isArray(items) || items.length !== batch.length) {
      throw new Error("Unexpected translation response");
    }
    batch.forEach((p, i) => {
      const result = { text: items[i]?.text ?? p.text, source: items[i]?.source ?? "" };
      cache.set(keyFor(target, p.text), result);
      p.resolve(result);
    });
  } catch (e) {
    batch.forEach((p) => p.reject(e));
  } finally {
    batch.forEach((p) => inFlight.delete(keyFor(target, p.text)));
  }
}

function flush(target: string) {
  timers.delete(target);
  const queue = queues.get(target) ?? [];
  queues.delete(target);
  for (let i = 0; i < queue.length; i += MAX_BATCH) {
    void sendBatch(target, queue.slice(i, i + MAX_BATCH));
  }
}

/**
 * Translate one string. Calls made at about the same time (e.g. every card in
 * the feed) are grouped into requests of up to 10 texts. Results are kept for
 * the session, and the server keeps a shared cache for all readers.
 */
function translateOne(text: string, target: string): Promise<TranslationResult> {
  if (!text.trim() || text.length > MAX_CHARS) return Promise.resolve({ text, source: "" });
  const key = keyFor(target, text);
  const done = cache.get(key);
  if (done) return Promise.resolve(done);
  const pending = inFlight.get(key);
  if (pending) return pending;

  const promise = new Promise<TranslationResult>((resolve, reject) => {
    const queue = queues.get(target) ?? [];
    queue.push({ text, resolve, reject });
    queues.set(target, queue);
    if (!timers.has(target)) timers.set(target, setTimeout(() => flush(target), BATCH_DELAY_MS));
  });
  inFlight.set(key, promise);
  return promise;
}

export function translateMany(texts: string[], target: string): Promise<TranslationResult[]> {
  return Promise.all(texts.map((t) => translateOne(t, target)));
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
