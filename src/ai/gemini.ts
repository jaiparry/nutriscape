/**
 * Photo recognition with Google Gemini (free tier, the person's own API key).
 *
 * Gemini's job is only to say WHAT is on the plate and HOW MUCH (grams). The
 * nutrients then come from our food database, which is far more reliable for
 * vitamins, minerals and amino acids than a vision model's guesses. Gemini's
 * own macro estimate is kept as a fallback for foods we can't match.
 */

const API = 'https://generativelanguage.googleapis.com/v1beta';

export interface PhotoItem {
  /** What Gemini sees, in plain British English ("Chicken tikka masala"). */
  name: string;
  /** A simple generic name to look up in a food database ("chicken curry"). */
  search: string;
  /** Estimated amount in grams (ml for drinks). */
  grams: number;
  liquid: boolean;
  /** 0–1. */
  confidence: number;
  /** Gemini's own per-portion estimate, used only if no database match. */
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface PhotoAnalysis {
  dish: string;
  items: PhotoItem[];
  /** Anything worth telling the person (e.g. "portion hard to judge without a reference"). */
  note?: string;
  model: string;
}

export type GeminiError =
  | { kind: 'no-key' }
  | { kind: 'bad-key' }
  | { kind: 'rate-limit' }
  | { kind: 'not-food'; note?: string }
  | { kind: 'network' }
  | { kind: 'other'; message: string };

export class GeminiFailure extends Error {
  detail: GeminiError;
  constructor(detail: GeminiError) { super(detail.kind); this.detail = detail; }
}

const PROMPT = `You are a nutrition assistant looking at a photo of food someone is about to eat in the UK.
List every distinct food and drink you can see, as separate items (e.g. "chicken breast", "white rice", "broccoli", not one combined dish, unless it is a single mixed dish such as lasagne or a sandwich).
For each item estimate the amount actually on the plate in grams (millilitres for drinks), using the plate, cutlery, hands, packaging or other objects for scale. Typical dinner plates are about 26 cm across.
Use British food names. For "search", give a short generic name a food database would contain, with the cooking method if visible (e.g. "chicken breast, roasted", "white rice, cooked", "chips", "baked beans", "semi-skimmed milk").
Also estimate kcal, protein, carbs and fat for each item AS PORTIONED.
Set confidence between 0 and 1 for how sure you are about the item and its amount.
If the photo does not show food or drink, return an empty items list and explain in note.`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    dish: { type: 'STRING', description: 'Short name for the meal as a whole' },
    note: { type: 'STRING' },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          search: { type: 'STRING' },
          grams: { type: 'NUMBER' },
          liquid: { type: 'BOOLEAN' },
          confidence: { type: 'NUMBER' },
          kcal: { type: 'NUMBER' },
          protein: { type: 'NUMBER' },
          carbs: { type: 'NUMBER' },
          fat: { type: 'NUMBER' },
        },
        required: ['name', 'search', 'grams', 'liquid', 'confidence', 'kcal', 'protein', 'carbs', 'fat'],
      },
    },
  },
  required: ['dish', 'items'],
};

const clampNum = (v: unknown, lo: number, hi: number, dflt: number) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};

/** Validate and tidy Gemini's JSON. Exported for tests. */
export function parseAnalysis(text: string, model: string): PhotoAnalysis {
  let raw: { dish?: unknown; note?: unknown; items?: unknown[] };
  try {
    raw = JSON.parse(text.replace(/^```(json)?\s*|\s*```$/g, ''));
  } catch {
    throw new GeminiFailure({ kind: 'other', message: 'Gemini replied in an unexpected format. Try again.' });
  }
  const items: PhotoItem[] = (Array.isArray(raw.items) ? raw.items : [])
    .map((x) => x as Record<string, unknown>)
    .filter((x) => typeof x.name === 'string' && x.name.trim())
    .map((x) => ({
      name: String(x.name).trim(),
      search: String(x.search ?? x.name).trim() || String(x.name).trim(),
      grams: Math.round(clampNum(x.grams, 1, 3000, 100)),
      liquid: x.liquid === true,
      confidence: clampNum(x.confidence, 0, 1, 0.5),
      kcal: clampNum(x.kcal, 0, 5000, 0),
      protein: clampNum(x.protein, 0, 400, 0),
      carbs: clampNum(x.carbs, 0, 800, 0),
      fat: clampNum(x.fat, 0, 400, 0),
    }));
  const note = typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim() : undefined;
  if (!items.length) throw new GeminiFailure({ kind: 'not-food', note });
  return { dish: typeof raw.dish === 'string' && raw.dish.trim() ? raw.dish.trim() : items.map((i) => i.name).join(', '), items, note, model };
}

interface ModelInfo { name: string; supportedGenerationMethods?: string[] }

/**
 * Rank the account's models: newest numbered Flash first, then Flash-Lite, then the
 * rolling "flash-latest" aliases. Only known families are used: specialised models
 * (image generation, speech, transcription, robotics) and unannounced codenames are skipped.
 */
export function rankModels(models: ModelInfo[]): string[] {
  const usable = models
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((n) => /^gemini-(\d+(\.\d+)?-)?(flash|pro)(-lite)?(-latest|-preview(-\d\d-\d{4})?|-\d{3})?$/.test(n));
  const version = (n: string) => parseFloat(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? '0');
  const score = (n: string) =>
    (/latest/.test(n) ? 20 : version(n) * 10) + // aliases rank as "fairly recent"
    (/flash/.test(n) ? 5 : 0) +
    (/lite/.test(n) ? -2 : 0) +
    (/preview/.test(n) ? -3 : 0) +
    (/pro/.test(n) ? -8 : 0); // Pro has much lower free limits and is slower
  return usable.sort((a, b) => score(b) - score(a));
}

const FALLBACK = { quick: ['gemini-flash-lite-latest', 'gemini-flash-latest'], careful: ['gemini-flash-latest', 'gemini-flash-lite-latest'] };
export interface ModelPlan { quick: string[]; careful: string[] }
let modelCache: { key: string; plan: ModelPlan } | null = null;

async function call(path: string, key: string, init?: RequestInit, timeoutMs = 20000): Promise<Response> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    return await fetch(`${API}/${path}`, { ...init, signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key, ...(init?.headers ?? {}) } });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new GeminiFailure({ kind: 'other', message: 'Gemini took too long to answer.' });
    throw new GeminiFailure({ kind: 'network' });
  } finally {
    clearTimeout(timer);
  }
}

async function errorFor(res: Response): Promise<GeminiFailure> {
  let message = `Gemini returned ${res.status}`;
  try {
    const j = await res.json();
    message = j?.error?.message ?? message;
  } catch { /* not JSON */ }
  if (res.status === 400 && /api key/i.test(message)) return new GeminiFailure({ kind: 'bad-key' });
  if (res.status === 401 || res.status === 403) return new GeminiFailure({ kind: 'bad-key' });
  if (res.status === 429) return new GeminiFailure({ kind: 'rate-limit' });
  if (res.status === 503) return new GeminiFailure({ kind: 'other', message: 'Gemini is very busy right now. Try again in a moment.' });
  return new GeminiFailure({ kind: 'other', message });
}

/**
 * Which models to try. On the free tier the Lite models answer in about a second,
 * while full Flash can take 30–70 s or be "overloaded", so Lite is the default and
 * Flash is kept for "look more carefully".
 */
export function planModels(ranked: string[]): ModelPlan {
  if (!ranked.length) return FALLBACK;
  const lites = ranked.filter((m) => /lite/.test(m));
  const flashes = ranked.filter((m) => /flash/.test(m) && !/lite/.test(m));
  return {
    quick: [...new Set([...lites.slice(0, 2), ...flashes.slice(0, 1)])],
    careful: [...new Set([...flashes.slice(0, 2), ...lites.slice(0, 1)])],
  };
}

/** Works out the models to use. Also serves as the key check. */
export async function availableModels(key: string): Promise<ModelPlan> {
  if (!key) throw new GeminiFailure({ kind: 'no-key' });
  if (modelCache?.key === key) return modelCache.plan;
  const res = await call('models?pageSize=200', key);
  if (!res.ok) throw await errorFor(res);
  const json = (await res.json()) as { models?: ModelInfo[] };
  const plan = planModels(rankModels(json.models ?? []));
  modelCache = { key, plan };
  return plan;
}

/** Recognising food doesn't need long reasoning, which is the slow part: keep it short. */
function thinkingFor(model: string, careful: boolean): Record<string, unknown> | undefined {
  const v = parseFloat(model.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? '0');
  if (v >= 3 || /latest/.test(model)) return { thinkingLevel: careful ? 'low' : /lite/.test(model) ? 'minimal' : 'low' };
  if (v >= 2.5) return { thinkingBudget: careful ? 512 : 0 };
  return undefined;
}

/** Sends one request through the model plan, falling through busy models. */
async function generate(key: string, parts: unknown[], careful: boolean, blockedMessage: string): Promise<PhotoAnalysis>;
async function generate<T>(key: string, parts: unknown[], careful: boolean, blockedMessage: string, schema: object, parse: (text: string, model: string) => T): Promise<T>;
async function generate(key: string, parts: unknown[], careful: boolean, blockedMessage: string, schema: object = SCHEMA, parse: (text: string, model: string) => unknown = parseAnalysis): Promise<unknown> {
  const plan = await availableModels(key);
  const bodyFor = (model: string, thinking: boolean) => JSON.stringify({
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: 0.2, responseMimeType: 'application/json', responseSchema: schema,
      ...(thinking && thinkingFor(model, careful) ? { thinkingConfig: thinkingFor(model, careful) } : {}),
    },
  });
  let last: GeminiFailure | null = null;
  // Limits and load are per model, so a busy model falls through to the next.
  for (const model of careful ? plan.careful : plan.quick) {
    const timeout = careful || !/lite/.test(model) ? 90000 : 25000;
    let res = await call(`models/${model}:generateContent`, key, { method: 'POST', body: bodyFor(model, true) }, timeout).catch((e: GeminiFailure) => e);
    if (res instanceof GeminiFailure) { last = res; if (res.detail.kind === 'network') throw res; continue; }
    if (res.status === 400) {
      // Some models reject a thinking setting; ask again without it.
      const err = await errorFor(res.clone());
      if (err.detail.kind === 'other' && /thinking/i.test(err.detail.message)) {
        const retry = await call(`models/${model}:generateContent`, key, { method: 'POST', body: bodyFor(model, false) }, timeout).catch((e: GeminiFailure) => e);
        if (retry instanceof GeminiFailure) { last = retry; continue; }
        res = retry;
      }
    }
    if (!res.ok) {
      last = await errorFor(res);
      if (last.detail.kind === 'bad-key') throw last;
      continue;
    }
    const json = await res.json();
    const text: string | undefined = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('');
    if (!text) {
      last = new GeminiFailure({ kind: 'other', message: json?.promptFeedback?.blockReason ? blockedMessage : 'Gemini returned nothing. Try again.' });
      continue;
    }
    return parse(text, model);
  }
  throw last ?? new GeminiFailure({ kind: 'other', message: 'No Gemini model was available.' });
}

/** For other kinds of request (e.g. reading a supplement label): same model plan and fallbacks, own answer format. */
export function generateStructured<T>(key: string, parts: unknown[], opts: { careful?: boolean; blockedMessage: string; schema: object; parse: (text: string, model: string) => T }): Promise<T> {
  return generate(key, parts, !!opts.careful, opts.blockedMessage, opts.schema, opts.parse);
}

export async function analysePhoto(key: string, base64Jpeg: string, opts: { hint?: string; careful?: boolean } = {}): Promise<PhotoAnalysis> {
  const prompt = opts.hint?.trim() ? `${PROMPT}\n\nThe person adds: "${opts.hint.trim()}"` : PROMPT;
  return generate(key, [{ inline_data: { mime_type: 'image/jpeg', data: base64Jpeg } }, { text: prompt }], !!opts.careful, 'Gemini declined to look at this photo.');
}

const DISH_PROMPT = `You are a nutrition assistant. Someone in the UK has eaten the dish or meal described below and wants to log it, but it is not in their food database.
Break it into its main ingredients as separate items, with the amount of each in ONE typical UK portion in grams (millilitres for drinks), unless the description gives an amount or size (e.g. "large", "two", "half"), which you must respect.
Include cooking fats, sauces and dressings that are normally part of it. Leave out trace seasonings such as salt, pepper and dried herbs.
Use British food names. For "search", give a short generic name a food database would contain, with the cooking method (e.g. "white bread", "cheddar cheese", "ham, sliced", "butter", "chicken breast, roasted").
Also estimate kcal, protein, carbs and fat for each item AS PORTIONED. Set "dish" to a tidy name for the whole thing.
If the text is not a food or drink, return an empty items list and explain in note.

Description: `;

/** Breaks a named dish ("ham and cheese toastie") into ingredients and grams. */
export async function analyseDish(key: string, description: string, opts: { careful?: boolean } = {}): Promise<PhotoAnalysis> {
  const d = description.trim().slice(0, 300);
  if (!d) throw new GeminiFailure({ kind: 'other', message: 'Type a dish first.' });
  return generate(key, [{ text: DISH_PROMPT + JSON.stringify(d) }], !!opts.careful, 'Gemini declined to answer that.');
}

export function describeError(e: unknown): string {
  const d = e instanceof GeminiFailure ? e.detail : ({ kind: 'other', message: String(e) } as GeminiError);
  switch (d.kind) {
    case 'no-key': return 'Add your free Gemini key in You → Photo recognition to use this.';
    case 'bad-key': return 'Google didn’t accept your Gemini key. Check it in You → Photo recognition.';
    case 'rate-limit': return 'You’ve hit Gemini’s free limit for now. Wait a minute (or until tomorrow if it’s the daily limit), or type what’s on the plate instead.';
    case 'not-food': return d.note ? `No food found: ${d.note}` : 'Gemini couldn’t find any food in that.';
    case 'network': return 'Couldn’t reach Gemini. Check your connection.';
    case 'other': return d.message;
  }
}
