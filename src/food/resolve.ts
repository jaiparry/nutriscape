/**
 * Turns parsed phrases ("2 slices of wholemeal toast") into a food and a gram
 * amount, using the food's own portions where possible ("Medium slice (36 g)").
 */
import type { Serving } from '../nutrition/totals.ts';
import type { FoodDb, FoodRecord } from './db.ts';
import { parseMeal } from './parse.ts';
import { normalise } from './search.ts';
import type { ParsedItem, Unit } from './parse.ts';

export interface Resolved {
  item: ParsedItem;
  food: FoodRecord | null;
  grams: number;
  /** How the amount was worked out, shown under the item ("2 × Medium slice (36 g)"). */
  amountLabel: string;
  /** Other plausible matches, for a one-tap swap. */
  options: FoodRecord[];
  /** True when we had to guess the amount (no unit or matching portion). */
  guessed: boolean;
  /** Extra context shown under the item (e.g. from photo recognition). */
  note?: string;
}

/** Words that, in a portion label, mean the same as a typed unit. */
const UNIT_LABEL: Partial<Record<Unit, RegExp>> = {
  slice: /slice/i, piece: /piece|unit|item/i, can: /\b(tin|can)\b/i, tin: /\b(tin|can)\b/i, bowl: /bowl/i,
  handful: /handful/i, glass: /glass/i, mug: /mug|cup\b/i, cup: /\bcup\b/i, tbsp: /tablespoon|tbsp/i, tsp: /teaspoon|tsp/i,
  scoop: /scoop/i, portion: /portion|serving/i, bar: /\bbar\b/i, bag: /bag|pack/i, pot: /\bpot\b|tub|container/i,
  shot: /shot/i, bottle: /bottle/i, rasher: /rasher|slice/i, fillet: /fillet/i, square: /square/i, pint: /pint/i,
};

/** Fallback sizes when the food has no matching portion. */
const UNIT_TYPICAL: Partial<Record<Unit, number>> = {
  slice: 35, piece: 30, can: 330, tin: 400, bowl: 250, handful: 30, glass: 200, mug: 250, cup: 240, tbsp: 15, tsp: 5,
  scoop: 30, portion: 100, bar: 45, bag: 30, pot: 125, shot: 30, bottle: 500, rasher: 25, fillet: 120, square: 7,
};

/** The serving a person most likely means when they type just "an egg" or "a banana". */
export function defaultServing(servings: Serving[]): Serving | undefined {
  const pick = (re: RegExp) => servings.find((s) => re.test(s.label));
  return pick(/^medium/i) ?? pick(/^(regular|portion|serving|mug|glass|bowl|plate|breast|fillet|single)/i) ?? servings[0];
}

function amountFor(item: ParsedItem, food: FoodRecord): { grams: number; label: string; guessed: boolean } {
  const q = item.quantity;
  const times = (label: string) => (q === 1 ? label : `${+q.toFixed(2)} × ${label}`);
  if (item.grams !== undefined) return { grams: item.grams, label: `${Math.round(item.grams)} ${food.liquid ? 'ml' : 'g'}`, guessed: false };
  if (item.unit) {
    const re = UNIT_LABEL[item.unit];
    // A whole unit: "half a tin" is half of "Full tin", not half of "Half a tin".
    const matching = re ? food.servings.filter((x) => re.test(x.label)) : [];
    const s = matching.find((x) => !/\bhalf\b/i.test(x.label)) ?? (matching[0] && { ...matching[0], grams: matching[0].grams * 2, label: matching[0].label.replace(/half (a )?/i, '') });
    if (s) return { grams: s.grams * q, label: times(s.label), guessed: false };
    const typical = UNIT_TYPICAL[item.unit] ?? 100;
    return { grams: typical * q, label: times(`${item.unit} (~${typical} ${food.liquid ? 'ml' : 'g'})`), guessed: true };
  }
  const s = defaultServing(food.servings);
  if (s) return { grams: s.grams * q, label: times(s.label), guessed: false };
  return { grams: 100 * q, label: times('100 g'), guessed: true };
}

const DISH_STOP = new Set(['and', 'with', 'of', 'the', 'a', 'an', 'in', 'on', 'some', 'n']);
const stem = (w: string) => w.replace(/ies?$/, 'y').replace(/oes$/, 'o').replace(/([^s])s$/, '$1');
const wordsOf = (t: string) => normalise(t).split(/[^a-z0-9]+/).filter((w) => w && !DISH_STOP.has(w)).map(stem);

/**
 * Ready-made dishes ("r-…" ids) only count as a match when the text actually names the
 * dish, so an ingredient like "flour tortilla" never turns into a whole "Chicken wrap".
 */
export function dishFits(food: FoodRecord, text: string): boolean {
  if (!food.id.startsWith('r-')) return true;
  const have = new Set(wordsOf(text));
  if (wordsOf(food.name).every((w) => have.has(w))) return true;
  const phrase = normalise(text).trim();
  return phrase.length > 2 && ` ${normalise(food.words ?? '')} `.includes(` ${phrase} `);
}

/** Dishes the text doesn't name go to the back (still offered as a swap). */
function rankForText(foods: FoodRecord[], text: string): FoodRecord[] {
  const fit = foods.filter((f) => dishFits(f, text));
  return fit.length ? [...fit, ...foods.filter((f) => !fit.includes(f))] : foods;
}

export function resolveItem(item: ParsedItem, db: FoodDb, extra: FoodRecord[] = []): Resolved {
  const hits = db.search(item.food, 6);
  // The person's own foods (custom, barcoded) win when their name matches well.
  const own = extra.filter((f) => f.name.toLowerCase().includes(item.food.toLowerCase()));
  const options = [...own, ...rankForText(hits, item.food)].slice(0, 6);
  const food = options[0] ?? null;
  if (!food) return { item, food: null, grams: 0, amountLabel: '', options: [], guessed: true };
  const a = amountFor(item, food);
  return { item, food, grams: Math.round(a.grams), amountLabel: a.label, options, guessed: a.guessed };
}

/** Re-work the amount after the person swaps to a different food. */
export function withFood(r: Resolved, food: FoodRecord): Resolved {
  const a = amountFor(r.item, food);
  return { ...r, food, grams: Math.round(a.grams), amountLabel: a.label, guessed: a.guessed };
}

export function resolveMeal(text: string, db: FoodDb, extra: FoodRecord[] = []): Resolved[] {
  return parseMeal(text).map((i) => resolveItem(i, db, extra));
}

/** What photo recognition reports for one item (see ai/gemini.ts). */
export interface SeenItem {
  name: string;
  search: string;
  grams: number;
  liquid: boolean;
  confidence: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** A stand-in food built from the AI's own estimate, for things the database doesn't have. */
function estimatedFood(it: SeenItem): FoodRecord {
  const per = (v: number) => +((v / Math.max(1, it.grams)) * 100).toFixed(2);
  return {
    id: `ai:${it.search.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: it.name,
    category: 'My foods',
    per100: { energy: per(it.kcal), protein: per(it.protein), carbs: per(it.carbs), fat: per(it.fat) },
    estimated: ['energy', 'protein', 'carbs', 'fat'],
    servings: [],
    liquid: it.liquid,
  };
}

/**
 * Match a recognised item to the database. The AI's calorie estimate is used as a
 * sanity check: a match that disagrees wildly (e.g. "rice" → dry rice) is skipped
 * in favour of a closer one.
 */
export function resolveSeen(it: SeenItem, db: FoodDb, extra: FoodRecord[] = [], source: 'photo' | 'Gemini' = 'photo'): Resolved {
  const est = `(estimated from ${source})`;
  const item: ParsedItem = { text: it.name, food: it.search, quantity: 1, grams: it.grams };
  const seen = new Set<string>();
  const options = [...db.search(it.search, 6), ...db.search(it.name, 4)].filter((f) => !seen.has(f.id) && !!seen.add(f.id));
  const named = (f: FoodRecord) => dishFits(f, it.search) || dishFits(f, it.name);
  const own = extra.filter((f) => f.name.toLowerCase().includes(it.name.toLowerCase()));
  const all = [...own, ...options];
  const kcalAt = (f: FoodRecord) => ((f.per100.energy ?? 0) * it.grams) / 100;
  const plausible = (f: FoodRecord) => {
    if (it.kcal < 30) return true;
    const r = kcalAt(f) / it.kcal;
    return r > 0.45 && r < 2.2;
  };
  const sure = it.confidence >= 0.6 ? '' : ' · not sure, check this';
  const food = all.find((f) => named(f) && plausible(f));
  if (food) {
    return { item, food, grams: it.grams, amountLabel: `${it.grams} ${it.liquid ? 'ml' : 'g'} ${est}`, options: all.slice(0, 6), guessed: it.confidence < 0.6, note: `${source === 'photo' ? 'Seen as' : 'Gemini said'} “${it.name}”${sure}` };
  }
  // Nothing in the database fits: keep the AI's own estimate (macros only), clearly labelled.
  const guess = estimatedFood(it);
  return {
    item, food: guess, grams: it.grams, amountLabel: `${it.grams} ${it.liquid ? 'ml' : 'g'} ${est}`,
    options: [guess, ...all].slice(0, 6), guessed: true,
    note: `No close match in the food database, so only Gemini’s calorie and macro estimate is used${all.length ? '. Tap ▾ for similar foods' : ''}`,
  };
}
