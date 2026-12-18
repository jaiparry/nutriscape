/**
 * Turns parsed phrases ("2 slices of wholemeal toast") into a food and a gram
 * amount, using the food's own portions where possible ("Medium slice (36 g)").
 */
import type { Serving } from '../nutrition/totals.ts';
import type { FoodDb, FoodRecord } from './db.ts';
import { parseMeal } from './parse.ts';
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

export function resolveItem(item: ParsedItem, db: FoodDb, extra: FoodRecord[] = []): Resolved {
  const hits = db.search(item.food, 6);
  // The person's own foods (custom, barcoded) win when their name matches well.
  const own = extra.filter((f) => f.name.toLowerCase().includes(item.food.toLowerCase()));
  const options = [...own, ...hits].slice(0, 6);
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
