/**
 * Supplement barcodes on Open Food Facts.
 *
 * Open Food Facts is volunteer-entered and built for food, so supplement records
 * are patchy: many have no amounts, and many have the label's per-tablet numbers
 * typed into the per-100 g boxes (OFF's default). For example, Tesco Calcium &
 * Vitamin D (5052004033992) is stored as 400 mg calcium and 2.5 µg vitamin D "per
 * 100 g" with a 0.4 g serving, which would make one tablet 1.6 mg of calcium.
 * A 100 g pot of tablets can't hold that little, so for small servings (tablets,
 * capsules, gummies) the per-100 g numbers are taken as one dose. Everything
 * returned here is shown as "check against your label".
 */
import { NUTRIENT_BY_ID } from '../nutrition/nutrients.ts';
import { FIELDS, type OffProduct } from './off.ts';

export interface SupplementProduct extends OffProduct {
  nutrition_data_per?: string;
}

export type SupplementBasis =
  /** The record was entered per serving. */
  | 'serving'
  /** Small servings: the per-100 g boxes hold the label's per-dose numbers. */
  | 'label-as-dose'
  /** Real per-100 g values (powders), scaled to one serving. */
  | 'scaled';

export type SupplementLookup =
  | { status: 'found'; name: string; amounts: Record<string, number>; basis: SupplementBasis; serving?: string }
  | { status: 'name-only'; name: string }
  | { status: 'not-found' }
  | { status: 'error'; message: string };

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/** Above this many grams a serving is a scoop or a drink, and per-100 g values are real. */
const SMALL_SERVING_G = 5;

function productName(p: SupplementProduct): string {
  const name = (p.product_name_en || p.product_name || '').replace(/\s+/g, ' ').trim();
  const brand = (p.brands ?? '').split(',')[0].trim();
  if (!name) return '';
  return brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name;
}

/** Amounts in one dose, in our stored units. Exported for tests. */
export function supplementAmounts(p: SupplementProduct): { amounts: Record<string, number>; basis: SupplementBasis } {
  const n = p.nutriments ?? {};
  const sq = num(p.serving_quantity);
  const perServing = p.nutrition_data_per === 'serving';
  const basis: SupplementBasis = perServing ? 'serving' : !sq || sq <= SMALL_SERVING_G ? 'label-as-dose' : 'scaled';
  const suffix = basis === 'label-as-dose' ? '_100g' : '_serving';
  const amounts: Record<string, number> = {};
  for (const [field, id, mul] of FIELDS) {
    if (amounts[id] !== undefined || !NUTRIENT_BY_ID[id]) continue;
    // "~" marks values OFF estimated itself (e.g. sugars from the ingredients list), not label values.
    if (n[`${field}_modifier`] === '~') continue;
    // Taking per-100 g as a dose only makes sense for the small amounts on a supplement
    // label (mg and µg), not for grams of sugar or fat in a tablet's filler.
    if (basis === 'label-as-dose' && NUTRIENT_BY_ID[id].unit === 'g') continue;
    const v = num(n[`${field}${suffix}`]);
    if (v !== undefined) amounts[id] = +(v * mul).toPrecision(4);
  }
  if (basis !== 'label-as-dose') {
    const kcal = num(n[`energy-kcal${suffix}`]);
    if (kcal !== undefined) amounts.energy = Math.round(kcal);
  }
  const epa = num(n[`eicosapentaenoic-acid${suffix}`]);
  const dha = num(n[`docosahexaenoic-acid${suffix}`]);
  if (epa !== undefined || dha !== undefined) amounts.omega3EPADHA = +((epa ?? 0) + (dha ?? 0)).toPrecision(4);
  return { amounts, basis };
}

export function supplementFromProduct(p: SupplementProduct): SupplementLookup {
  const name = productName(p);
  const { amounts, basis } = supplementAmounts(p);
  if (!Object.keys(amounts).length) return name ? { status: 'name-only', name } : { status: 'not-found' };
  return { status: 'found', name, amounts, basis, serving: p.serving_size?.trim() || undefined };
}

const FIELDS_PARAM = 'code,product_name,product_name_en,brands,serving_size,serving_quantity,nutrition_data_per,nutriments';

export async function lookupSupplement(code: string, signal?: AbortSignal): Promise<SupplementLookup> {
  const clean = code.replace(/\D/g, '');
  if (clean.length < 6) return { status: 'not-found' };
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=${FIELDS_PARAM}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (res.status === 404) return { status: 'not-found' };
    if (!res.ok) return { status: 'error', message: `Open Food Facts returned ${res.status}. Try again in a moment.` };
    const json = (await res.json()) as { status?: number; product?: SupplementProduct };
    if (json.status !== 1 || !json.product) return { status: 'not-found' };
    return supplementFromProduct(json.product);
  } catch (e) {
    if ((e as Error).name === 'AbortError') return { status: 'error', message: 'Cancelled' };
    return { status: 'error', message: 'Couldn’t reach Open Food Facts. Check your connection.' };
  }
}
