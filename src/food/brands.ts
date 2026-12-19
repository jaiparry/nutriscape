/**
 * The offline set of popular UK branded products (from Open Food Facts), loaded
 * after the main food database. Each one holds only its label; the rest of its
 * nutrients are estimated from the closest generic food when it's picked.
 */
import type { BrandedLite } from './off.ts';
import { FoodIndex, tokenize } from './search.ts';

export interface RawBrands {
  source: string;
  /** Label nutrient ids, in the order of each row's values. */
  keys: string[];
  /** Common prefix of image URLs. */
  imageBase: string;
  /** [barcode, name, brand, values, servings, flags (1 = liquid), category words, image path] */
  rows: [string, string, string, (number | null)[], [string, number][], number, string, string][];
}

export interface BrandRecord extends BrandedLite {
  /** For the search index. */
  words: string;
  aliases: string;
  category: string;
}

export interface BrandDb {
  all: BrandRecord[];
  byId: Map<string, BrandRecord>;
  /** Tokens of every brand name, to tell when a query names a brand. */
  brandWords: Set<string>;
  search: (q: string, limit?: number) => BrandRecord[];
}

export function decodeBrands(raw: RawBrands): BrandDb {
  const all: BrandRecord[] = raw.rows.map(([code, name, brand, vals, servings, flags, cats, img]) => {
    const label: Record<string, number> = {};
    vals.forEach((v, i) => { if (v !== null) label[raw.keys[i]] = v; });
    return {
      id: `off:${code}`,
      barcode: code,
      name,
      brand: brand || undefined,
      label,
      servings: servings.map(([l, g]) => ({ label: l, grams: g })),
      liquid: (flags & 1) !== 0 || undefined,
      image: img ? raw.imageBase + img : undefined,
      // Category words help pick the generic food to estimate the rest from.
      tags: cats ? cats.split('|').map((c) => `en:${c.replace(/ /g, '-')}`) : [],
      words: `${brand} ${cats.replace(/\|/g, ' ')}`,
      aliases: brand,
      category: 'Brands',
    };
  });
  const index = new FoodIndex(all);
  const brandWords = new Set(all.flatMap((b) => tokenize(b.aliases)));
  return { all, byId: new Map(all.map((b) => [b.id, b])), brandWords, search: (q, limit) => index.search(q, limit) };
}

let promise: Promise<BrandDb> | null = null;
let value: BrandDb | null = null;

export function loadBrands(): Promise<BrandDb> {
  if (!promise) {
    promise = import('../data/brands.json').then((m) => {
      const mod = m as unknown as { default?: RawBrands } & RawBrands;
      value = decodeBrands(mod.default ?? mod);
      return value;
    });
  }
  return promise;
}

export const getBrandsSync = () => value;
