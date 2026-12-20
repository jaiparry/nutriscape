/**
 * Barcode lookups via Open Food Facts (free, open data, no key).
 *
 * Packaged foods list only what the label must show: energy, fat, saturates,
 * carbs, sugars, fibre, protein, salt. Everything else (vitamins, minerals,
 * amino acids, fat types) is estimated from the closest generic food in our
 * database (matched on name/category, then on macro profile), scaled by the
 * nutrient it travels with, and flagged as estimated.
 */
import type { FoodSnapshot, Serving } from '../nutrition/totals.ts';
import type { FoodDb, FoodRecord } from './db.ts';

/** OFF field → [our id, multiplier from OFF's grams-per-100g]. */
const FIELDS: [string, string, number][] = [
  ['proteins', 'protein', 1], ['carbohydrates', 'carbs', 1], ['fiber', 'fibre', 1], ['sugars', 'sugars', 1],
  ['added-sugars', 'freeSugars', 1], ['fat', 'fat', 1], ['saturated-fat', 'satFat', 1],
  ['monounsaturated-fat', 'monoFat', 1], ['polyunsaturated-fat', 'polyFat', 1], ['trans-fat', 'transFat', 1],
  ['alpha-linolenic-acid', 'omega3ALA', 1], ['linoleic-acid', 'omega6LA', 1],
  ['cholesterol', 'cholesterol', 1e3],
  ['vitamin-a', 'vitA', 1e6], ['vitamin-d', 'vitD', 1e6], ['vitamin-e', 'vitE', 1e3], ['vitamin-k', 'vitK', 1e6],
  ['vitamin-c', 'vitC', 1e3], ['vitamin-b1', 'thiamin', 1e3], ['vitamin-b2', 'riboflavin', 1e3], ['vitamin-pp', 'niacin', 1e3],
  ['pantothenic-acid', 'pantothenic', 1e3], ['vitamin-b6', 'vitB6', 1e3], ['biotin', 'biotin', 1e6],
  ['vitamin-b9', 'folate', 1e6], ['folates', 'folate', 1e6], ['vitamin-b12', 'vitB12', 1e6], ['choline', 'choline', 1e3],
  ['calcium', 'calcium', 1e3], ['phosphorus', 'phosphorus', 1e3], ['magnesium', 'magnesium', 1e3], ['sodium', 'sodium', 1e3],
  ['potassium', 'potassium', 1e3], ['chloride', 'chloride', 1e3], ['iron', 'iron', 1e3], ['zinc', 'zinc', 1e3],
  ['copper', 'copper', 1e3], ['selenium', 'selenium', 1e6], ['iodine', 'iodine', 1e6], ['manganese', 'manganese', 1e3],
  ['chromium', 'chromium', 1e6], ['molybdenum', 'molybdenum', 1e6], ['fluoride', 'fluoride', 1e3], ['caffeine', 'caffeine', 1e3],
];

const AMINO = ['histidine', 'isoleucine', 'leucine', 'lysine', 'methionine', 'cysteine', 'phenylalanine', 'tyrosine', 'threonine',
  'tryptophan', 'valine', 'arginine', 'glycine', 'proline', 'alanine', 'asparticAcid', 'glutamicAcid', 'serine'];
const FATTY = ['satFat', 'monoFat', 'polyFat', 'transFat', 'omega3ALA', 'omega3EPADHA', 'omega6LA'];
const CARBY = ['sugars', 'fibre'];

export interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  quantity?: string;
  product_quantity?: number | string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
  image_front_small_url?: string;
  image_front_url?: string;
  categories_tags?: string[];
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

/** Label values per 100 g/ml in our units. Returns null if there's no usable nutrition panel. */
export function labelValues(p: OffProduct): Record<string, number> | null {
  const n = p.nutriments ?? {};
  const out: Record<string, number> = {};
  for (const [field, id, mul] of FIELDS) {
    const v = num(n[`${field}_100g`]);
    if (v !== undefined && out[id] === undefined) out[id] = v * mul;
  }
  const kcal = num(n['energy-kcal_100g']) ?? (num(n['energy-kj_100g'] ?? n['energy_100g']) !== undefined ? num(n['energy-kj_100g'] ?? n['energy_100g'])! / 4.184 : undefined);
  if (kcal !== undefined) out.energy = kcal;
  if (out.sodium === undefined && num(n['salt_100g']) !== undefined) out.sodium = num(n['salt_100g'])! * 400;
  const epa = num(n['eicosapentaenoic-acid_100g']); const dha = num(n['docosahexaenoic-acid_100g']);
  if (epa !== undefined || dha !== undefined) out.omega3EPADHA = (epa ?? 0) + (dha ?? 0);
  const abv = num(n['alcohol_100g']);
  out.alcohol = abv !== undefined ? abv * 0.789 : 0; // % vol → g per 100 ml
  if (out.energy === undefined || (out.protein === undefined && out.carbs === undefined && out.fat === undefined)) return null;
  // Labels in the UK/EU round tiny amounts to 0 or omit them; treat missing macros as 0.
  for (const k of ['protein', 'carbs', 'fat']) out[k] ??= 0;
  return out;
}

function macroDistance(a: Record<string, number | undefined>, b: Record<string, number | undefined>) {
  const d = (k: string, scale: number) => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) / scale;
  return d('energy', 80) + d('protein', 6) + d('carbs', 12) + d('fat', 6) + d('sugars', 15) * 0.5 + d('fibre', 4) * 0.5;
}

const tagWords = (t: string) => t.replace(/^\w\w:/, '').replace(/-/g, ' ');

/** Pick the generic food whose nutrients we'll borrow. */
export function findDonor(name: string, tags: string[], label: Record<string, number>, db: FoodDb): FoodRecord | null {
  const seen = new Map<string, number>(); // id → rank penalty (lower is better)
  const hits = new Map<string, number>(); // id → how many queries found it
  // Most specific category tags come last in OFF's list.
  const tagQs = tags.filter((t) => t.startsWith('en:')).slice(-6).reverse().map(tagWords)
    .flatMap((t) => { const w = t.split(' ').filter((x) => x !== 'and'); return w.length > 2 ? [t, w.slice(0, 2).join(' ')] : [t]; });
  const queries = [name, ...tagQs];
  // Also try shorter versions of the name ("Beanz in a rich tomato sauce" → "beanz tomato", "beanz").
  const words = name.split(/\s+/).filter((w) => w.length > 2);
  if (words.length > 2) queries.push(words.slice(0, 2).join(' '));
  if (words.length > 1) queries.push(words[0], words[words.length - 1]);
  queries.forEach((q, qi) => {
    db.search(q, 12).forEach((f, ri) => {
      const bonus = qi * 0.2 + ri * 0.08;
      if (!seen.has(f.id) || seen.get(f.id)! > bonus) seen.set(f.id, bonus);
      hits.set(f.id, (hits.get(f.id) ?? 0) + 1);
    });
  });
  let best: FoodRecord | null = null;
  let bestScore = Infinity;
  let bestDist = Infinity;
  for (const [id, bonus] of seen) {
    const f = db.byId.get(id)!;
    const dist = macroDistance(label, f.per100);
    // Found by several name/category queries = very likely the same kind of food.
    const score = dist + bonus - 0.4 * Math.min(4, (hits.get(id) ?? 1) - 1);
    if (score < bestScore) { bestScore = score; bestDist = dist; best = f; }
  }
  // Nothing by name/category is nutritionally similar: use the closest macro profile overall.
  if (!best || bestDist > 4) {
    let fallbackDist = Infinity;
    let fallback: FoodRecord | null = null;
    for (const f of db.all) {
      const dist = macroDistance(label, f.per100);
      if (dist < fallbackDist) { fallbackDist = dist; fallback = f; }
    }
    if (fallback && fallbackDist + 1.5 < bestDist) best = fallback;
  }
  return best;
}

const ratio = (a?: number, b?: number) => (b && b > 0.01 ? (a ?? 0) / b : (a ?? 0) > 0 ? 1 : 0);

export function fillFromDonor(label: Record<string, number>, donor: FoodRecord | null, keys: string[]) {
  const per100: Record<string, number> = { ...label };
  const estimated: string[] = [];
  if (!donor) return { per100, estimated };
  const d = donor.per100;
  const rEnergy = Math.min(4, ratio(label.energy, d.energy));
  for (const k of keys) {
    if (per100[k] !== undefined || d[k] === undefined || k === 'energy' || k === 'alcohol') continue;
    let r = rEnergy;
    if (AMINO.includes(k)) r = ratio(label.protein, d.protein);
    else if (FATTY.includes(k) || k === 'cholesterol') r = ratio(label.fat, d.fat);
    else if (CARBY.includes(k)) r = ratio(label.carbs, d.carbs);
    else if (k === 'freeSugars') r = ratio(label.sugars, d.sugars);
    else if (k === 'caffeine') r = 1;
    else if (k === 'water') continue;
    per100[k] = +(d[k]! * r).toPrecision(4);
    estimated.push(k);
  }
  if (per100.water === undefined) {
    per100.water = Math.max(0, 100 - per100.protein - per100.carbs - per100.fat - (per100.fibre ?? 0) - (per100.sodium ?? 0) * 2.5 / 1000 - (per100.alcohol ?? 0) - 1);
    estimated.push('water');
  }
  if (per100.chloride === undefined && per100.sodium !== undefined) { per100.chloride = per100.sodium * 1.54; estimated.push('chloride'); }
  return { per100, estimated };
}

/** "2 biscuits (25 g)" stays descriptive; "30g", "1 serving (30 g)" or "100 portion" become "Serving (30 g)". */
export function servingLabel(text: string | undefined, sq: number, unit: string): string {
  let desc = (text ?? '').replace(/\(.*?\)/g, ' ').replace(/\d+(?:[.,]\d+)?\s*(kg|g|ml|cl|l)\b/gi, ' ');
  desc = desc.replace(/\b(serving|servings|portion|portions|per|approx\.?|about|of|e)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  if (!/[a-z]{3,}/i.test(desc)) return `Serving (${+sq.toFixed(1)} ${unit})`;
  return `${desc[0].toUpperCase()}${desc.slice(1)} (${+sq.toFixed(1)} ${unit})`.slice(0, 48);
}

function servingsOf(p: OffProduct, liquid: boolean): Serving[] {
  const out: Serving[] = [];
  const unit = liquid ? 'ml' : 'g';
  const sq = num(p.serving_quantity);
  if (sq && sq > 0 && sq < 2000) out.push({ label: servingLabel(p.serving_size, sq, unit), grams: sq });
  const pq = num(p.product_quantity);
  if (pq && pq > 0 && pq <= 1500 && pq !== sq) out.push({ label: `Whole pack (${pq} ${unit})`, grams: pq });
  if (pq && pq > 1 && pq <= 1500 && sq && pq / sq >= 3) out.push({ label: `Half pack (${Math.round(pq / 2)} ${unit})`, grams: Math.round(pq / 2) });
  return out;
}

const DRINK_TAG = /^en:(beverages|drinks|waters|sodas|juices|milks|beers|wines|ciders|spirits|teas|coffees|[a-z-]+-(drinks|juices|milks|beverages|sodas|waters))$/;

function isLiquid(p: OffProduct, tags: string[]): boolean {
  if (tags.some((t) => DRINK_TAG.test(t) && !/-and-beverages$/.test(t))) return true;
  const q = `${p.quantity ?? ''} ${p.serving_size ?? ''}`;
  return /\d\s*(ml|cl|l)\b/i.test(q) && !/\d\s*(g|kg)\b/i.test(q);
}

/**
 * A branded product with only what its label says. Cheap to search and list;
 * the rest of its nutrients are estimated when it's picked (completeBranded).
 */
export interface BrandedLite {
  id: string;
  barcode: string;
  name: string;
  brand?: string;
  label: Record<string, number>;
  servings: Serving[];
  liquid?: boolean;
  image?: string;
  tags: string[];
}

const tidy = (s: string) => s.replace(/\s+/g, ' ').trim();

export function liteFromProduct(p: OffProduct): BrandedLite | null {
  const label = labelValues(p);
  if (!label || !p.code) return null;
  const name = tidy(p.product_name_en || p.product_name || '');
  if (!name) return null;
  const tags = p.categories_tags ?? [];
  const liquid = isLiquid(p, tags);
  return {
    id: `off:${p.code}`,
    barcode: p.code,
    name,
    brand: tidy(p.brands?.split(',')[0] ?? '') || undefined,
    label,
    servings: servingsOf(p, liquid),
    liquid: liquid || undefined,
    image: p.image_front_small_url || p.image_front_url || undefined,
    tags,
  };
}

export function completeBranded(b: BrandedLite, db: FoodDb): FoodSnapshot {
  const donor = findDonor(b.name, b.tags, b.label, db);
  const { per100, estimated } = fillFromDonor(b.label, donor, db.keys);
  return {
    id: b.id,
    barcode: b.barcode,
    name: b.name,
    brand: b.brand,
    per100,
    estimated: estimated.length ? estimated : undefined,
    estimatedFrom: donor && estimated.length ? donor.name : undefined,
    servings: b.servings,
    liquid: b.liquid,
    image: b.image,
    category: donor?.category,
  };
}

export function productToFood(p: OffProduct, db: FoodDb): FoodSnapshot | null {
  const lite = liteFromProduct(p);
  return lite ? completeBranded(lite, db) : null;
}

/** Live search of UK products on Open Food Facts, for anything not in the offline set. */
export async function searchProducts(query: string, signal?: AbortSignal): Promise<BrandedLite[]> {
  const params = new URLSearchParams({
    search_terms: query, search_simple: '1', action: 'process', json: '1', page_size: '30',
    tagtype_0: 'countries', tag_contains_0: 'contains', tag_0: 'united-kingdom', fields: FIELDS_PARAM,
  });
  const res = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?${params}`, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(res.status === 429 || res.status === 503 ? 'busy' : `status ${res.status}`);
  const json = (await res.json()) as { products?: OffProduct[] };
  return (json.products ?? []).map(liteFromProduct).filter((x): x is BrandedLite => !!x);
}

export type LookupResult =
  | { status: 'found'; food: FoodSnapshot }
  | { status: 'no-nutrition'; name?: string; brand?: string; tags: string[] }
  | { status: 'not-found' }
  | { status: 'error'; message: string };

const FIELDS_PARAM = 'code,product_name,product_name_en,brands,quantity,product_quantity,serving_size,serving_quantity,nutriments,image_front_small_url,image_front_url,categories_tags';

export async function lookupBarcode(code: string, db: FoodDb, signal?: AbortSignal): Promise<LookupResult> {
  const clean = code.replace(/\D/g, '');
  if (clean.length < 6) return { status: 'not-found' };
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=${FIELDS_PARAM}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (res.status === 404) return { status: 'not-found' };
    if (!res.ok) return { status: 'error', message: `Open Food Facts returned ${res.status}` };
    const json = (await res.json()) as { status?: number; product?: OffProduct };
    if (json.status !== 1 || !json.product) return { status: 'not-found' };
    const food = productToFood({ ...json.product, code: json.product.code ?? clean }, db);
    return food ? { status: 'found', food } : { status: 'no-nutrition', name: json.product.product_name, brand: json.product.brands?.split(',')[0]?.trim() || undefined, tags: json.product.categories_tags ?? [] };
  } catch (e) {
    if ((e as Error).name === 'AbortError') return { status: 'error', message: 'Cancelled' };
    return { status: 'error', message: 'Couldn’t reach Open Food Facts. Check your connection.' };
  }
}

/** Just the product's name, brand and categories (for supplements, whose nutrition isn't usually on Open Food Facts). */
export async function lookupProductInfo(code: string, signal?: AbortSignal): Promise<{ name?: string; brand?: string; tags: string[] } | null> {
  const clean = code.replace(/\D/g, '');
  if (clean.length < 6) return null;
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=product_name,product_name_en,brands,categories_tags`, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const json = (await res.json()) as { status?: number; product?: OffProduct };
    if (json.status !== 1 || !json.product) return null;
    const p = json.product;
    return { name: tidy(p.product_name_en || p.product_name || '') || undefined, brand: tidy(p.brands?.split(',')[0] ?? '') || undefined, tags: p.categories_tags ?? [] };
  } catch {
    return null;
  }
}

/** Open Food Facts categories that mean "this is a supplement, not a food". */
export function isSupplementProduct(tags: string[]): boolean {
  return tags.some((t) => /dietary-supplements|food-supplements|vitamins|multivitamins|minerals-supplements|fish-oil|omega-3-supplements|protein-powders/.test(t));
}
