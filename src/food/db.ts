/**
 * The offline food database: decoding the compact build output and exposing
 * lookup + search. Loaded lazily so app start-up isn't blocked by ~4 MB of data.
 */
import type { FoodSnapshot, Serving } from '../nutrition/totals.ts';
import { FoodIndex } from './search.ts';
import type { Searchable } from './search.ts';

export interface FoodRecord extends Searchable {
  /** Original USDA description for curated UK foods. */
  subtitle?: string;
  per100: Record<string, number>;
  estimated: string[];
  servings: Serving[];
  liquid: boolean;
}

export interface RawDb {
  keys: string[];
  cats: string[];
  foods: [string, string, number, (number | null)[], string, [string, number][], number, string?, string?][];
}

export function decode(raw: RawDb): FoodRecord[] {
  return raw.foods.map(([id, name, cat, vals, est, portions, flags, words, base]) => {
    const per100: Record<string, number> = {};
    vals.forEach((v, i) => { if (v !== null) per100[raw.keys[i]] = v; });
    const estimated: string[] = [];
    for (let i = 0; i < est.length; i++) if (est[i] === '1') estimated.push(raw.keys[i]);
    const category = raw.cats[cat];
    const liquid = (flags & 4) !== 0 || /^Beverages|^Alcoholic|juice|milk, (fluid|whole|reduced|lowfat|nonfat)/i.test(name);
    return {
      id,
      name,
      subtitle: base,
      // A dish's recipe line ("Made from 65 g tortilla + …") is shown, not searched:
      // otherwise "tortilla" would find every wrap before the tortilla itself.
      words: (id.startsWith('r-') ? [words] : [words, base]).filter(Boolean).join(' '),
      aliases: words,
      category,
      uk: (flags & 2) !== 0,
      foundation: (flags & 1) !== 0,
      per100,
      estimated,
      servings: portions.map(([label, grams]) => ({ label, grams })),
      liquid,
    };
  });
}

export function toSnapshot(f: FoodRecord): FoodSnapshot {
  return {
    id: f.id,
    name: f.name,
    category: f.category,
    per100: f.per100,
    estimated: f.estimated.length ? f.estimated : undefined,
    servings: f.servings,
    liquid: f.liquid || undefined,
  };
}

export interface FoodDb {
  keys: string[];
  all: FoodRecord[];
  byId: Map<string, FoodRecord>;
  index: FoodIndex<FoodRecord>;
  search: (q: string, limit?: number) => FoodRecord[];
}

export function buildDb(raw: RawDb): FoodDb {
  const all = decode(raw);
  const byId = new Map(all.map((f) => [f.id, f]));
  const index = new FoodIndex(all);
  return { keys: raw.keys, all, byId, index, search: (q, limit) => index.search(q, limit) };
}

let dbPromise: Promise<FoodDb> | null = null;
let dbValue: FoodDb | null = null;

/** Load (once) and return the database. */
export function loadDb(): Promise<FoodDb> {
  if (!dbPromise) {
    dbPromise = import('../data/foods.json').then((m) => {
      const mod = m as unknown as { default?: RawDb } & RawDb;
      const raw = mod.default ?? mod;
      dbValue = buildDb(raw);
      return dbValue;
    });
  }
  return dbPromise;
}

export function getDbSync(): FoodDb | null {
  return dbValue;
}

/** Emoji shown for a food's category: a quick visual anchor in lists. */
export function categoryEmoji(category = '', name = ''): string {
  // Judge by the food itself (the first part of the name), so "Peppers, banana" isn't a banana.
  const n = name.toLowerCase().split(',')[0];
  if (/\beggs?\b/.test(n)) return '🥚';
  if (/butter\b/.test(n) && !/peanut|nut butter/.test(n)) return '🧈';
  if (/peanut/.test(n)) return '🥜';
  if (/banana/.test(n)) return '🍌';
  if (/apple/.test(n)) return '🍎';
  if (/berr/.test(n)) return '🫐';
  if (/bread|toast|bagel|croissant/.test(n)) return '🍞';
  if (/rice/.test(n)) return '🍚';
  if (/pasta|spaghetti|noodle/.test(n)) return '🍝';
  if (/pizza/.test(n)) return '🍕';
  if (/burger/.test(n)) return '🍔';
  if (/coffee|espresso/.test(n)) return '☕';
  if (/tea\b|tea,/.test(n)) return '🍵';
  if (/wine/.test(n)) return '🍷';
  if (/beer|lager/.test(n)) return '🍺';
  if (/water/.test(n)) return '💧';
  if (/milk/.test(n)) return '🥛';
  if (/cheese/.test(n)) return '🧀';
  if (/chocolate/.test(n)) return '🍫';
  if (/potato|chips/.test(n)) return '🥔';
  if (/avocado/.test(n)) return '🥑';
  if (/salmon|fish|cod|tuna|mackerel|haddock|sardine/.test(n)) return '🐟';
  if (/prawn|shrimp/.test(n)) return '🦐';
  if (/chicken|turkey/.test(n)) return '🍗';
  if (/beef|steak|lamb|pork|bacon|sausage|ham/.test(n)) return '🥩';
  const map: Record<string, string> = {
    'Dairy and Egg Products': '🥛', 'Spices and Herbs': '🌿', 'Fats and Oils': '🫒', 'Poultry Products': '🍗',
    'Soups, Sauces, and Gravies': '🥣', 'Sausages and Luncheon Meats': '🌭', 'Breakfast Cereals': '🥣',
    'Fruits and Fruit Juices': '🍊', 'Pork Products': '🥓', 'Vegetables and Vegetable Products': '🥦',
    'Nut and Seed Products': '🥜', 'Beef Products': '🥩', 'Beverages': '🥤', 'Finfish and Shellfish Products': '🐟',
    'Legumes and Legume Products': '🫘', 'Lamb, Veal, and Game Products': '🍖', 'Baked Products': '🥐', 'Sweets': '🍬',
    'Cereal Grains and Pasta': '🌾', 'Fast Foods': '🍔', 'Meals, Entrees, and Side Dishes': '🍲', 'Snacks': '🥨',
    'Restaurant Foods': '🍽️', 'Alcoholic Beverages': '🍷',
  };
  return map[category] ?? '🍽️';
}
