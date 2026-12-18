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

/** Rank the account's models: newest stable Flash first, then Flash-Lite, then anything else that can see images. */
export function rankModels(models: ModelInfo[]): string[] {
  const usable = models
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((n) => /^gemini-/.test(n) && !/(tts|image-generation|embedding|live|audio|robotics|computer-use|thinking-exp|learnlm|nano)/.test(n));
  const version = (n: string) => parseFloat(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? '0');
  const score = (n: string) =>
    version(n) * 10 +
    (/flash/.test(n) ? 5 : 0) +
    (/lite/.test(n) ? -2 : 0) +
    (/(preview|exp)/.test(n) ? -3 : 0) +
    (/-\d{3}$|-\d{2}-\d{4}$/.test(n) ? -0.5 : 0) + // pinned snapshots: prefer the rolling alias
    (/pro/.test(n) ? -4 : 0); // Pro has much lower free limits
  return usable.sort((a, b) => score(b) - score(a));
}

const FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
let modelCache: { key: string; models: string[] } | null = null;

async function call(path: string, key: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API}/${path}`, { ...init, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key, ...(init?.headers ?? {}) } });
  } catch {
    throw new GeminiFailure({ kind: 'network' });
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
  return new GeminiFailure({ kind: 'other', message });
}

/** The models to try, best first. Also serves as a key check. */
export async function availableModels(key: string): Promise<string[]> {
  if (!key) throw new GeminiFailure({ kind: 'no-key' });
  if (modelCache?.key === key) return modelCache.models;
  const res = await call('models?pageSize=200', key);
  if (!res.ok) throw await errorFor(res);
  const json = (await res.json()) as { models?: ModelInfo[] };
  const ranked = rankModels(json.models ?? []);
  const models = ranked.length ? ranked.slice(0, 4) : FALLBACK_MODELS;
  modelCache = { key, models };
  return models;
}

export async function analysePhoto(key: string, base64Jpeg: string, hint?: string): Promise<PhotoAnalysis> {
  const models = await availableModels(key);
  const body = JSON.stringify({
    contents: [{
      role: 'user',
      parts: [
        { inline_data: { mime_type: 'image/jpeg', data: base64Jpeg } },
        { text: hint?.trim() ? `${PROMPT}\n\nThe person adds: "${hint.trim()}"` : PROMPT },
      ],
    }],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseSchema: SCHEMA },
  });
  let last: GeminiFailure | null = null;
  // Free-tier limits are per model, so a busy model falls through to the next one.
  for (const model of models) {
    const res = await call(`models/${model}:generateContent`, key, { method: 'POST', body });
    if (!res.ok) {
      last = await errorFor(res);
      if (last.detail.kind === 'bad-key') throw last;
      continue;
    }
    const json = await res.json();
    const text: string | undefined = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('');
    if (!text) {
      last = new GeminiFailure({ kind: 'other', message: json?.promptFeedback?.blockReason ? 'Gemini declined to look at this photo.' : 'Gemini returned nothing. Try again.' });
      continue;
    }
    return parseAnalysis(text, model);
  }
  throw last ?? new GeminiFailure({ kind: 'other', message: 'No Gemini model was available.' });
}

export function describeError(e: unknown): string {
  const d = e instanceof GeminiFailure ? e.detail : ({ kind: 'other', message: String(e) } as GeminiError);
  switch (d.kind) {
    case 'no-key': return 'Add your free Gemini key in You → Photo recognition to use this.';
    case 'bad-key': return 'Google didn’t accept your Gemini key. Check it in You → Photo recognition.';
    case 'rate-limit': return 'You’ve hit Gemini’s free limit for now. Wait a minute (or until tomorrow if it’s the daily limit), or type what’s on the plate instead.';
    case 'not-food': return d.note ? `No food spotted: ${d.note}` : 'Gemini couldn’t see any food in this photo.';
    case 'network': return 'Couldn’t reach Gemini. Check your connection.';
    case 'other': return d.message;
  }
}
