/**
 * Storage shape: each food's nutrient values are kept once, with log entries
 * pointing at them, instead of repeating ~70 numbers on every entry.
 */
import type { FoodSnapshot, LogEntry, Meal } from '../nutrition/totals.ts';
import type { BackupFile } from './store.ts';

type Data = BackupFile['data'];
type Ref = { foodId: string };
export interface Compact extends Omit<Data, 'entries' | 'recents'> {
  foods: Record<string, FoodSnapshot>;
  entries: (Omit<LogEntry, 'food'> & Ref)[];
  recents: { grams: number; meal: Meal; foodId: string }[];
}

export function compact(s: Data): Compact {
  const foods: Record<string, FoodSnapshot> = {};
  const ref = (f: FoodSnapshot) => {
    // Same id but different values (e.g. an edited custom food) keeps both versions.
    let key = f.id;
    for (let n = 2; foods[key] && foods[key] !== f && JSON.stringify(foods[key]) !== JSON.stringify(f); n++) key = `${f.id}#${n}`;
    foods[key] = f;
    return key;
  };
  return {
    profile: s.profile,
    supplements: s.supplements,
    skipped: s.skipped,
    favourites: s.favourites,
    customFoods: s.customFoods,
    week: s.week ?? null,
    dayActivity: s.dayActivity ?? {},
    weekPromptHidden: s.weekPromptHidden ?? false,
    weights: s.weights ?? {},
    drinks: s.drinks ?? {},
    supplementLibrary: s.supplementLibrary ?? {},
    entries: s.entries.map(({ food, ...e }) => ({ ...e, foodId: ref(food) })),
    recents: s.recents.map(({ food, ...r }) => ({ ...r, foodId: ref(food) })),
    foods,
  };
}

export function expand(c: Partial<Compact> | undefined): Partial<Data> {
  if (!c) return {};
  const foods = c.foods ?? {};
  const { foods: _f, entries: _e, recents: _r, ...rest } = c;
  const out: Partial<Data> = { ...rest };
  if (c.entries) out.entries = c.entries.filter((e) => foods[e.foodId]).map(({ foodId, ...e }) => ({ ...e, food: foods[foodId] }));
  if (c.recents) out.recents = c.recents.filter((r) => foods[r.foodId]).map(({ foodId, ...r }) => ({ ...r, food: foods[foodId] }));
  return out;
}

