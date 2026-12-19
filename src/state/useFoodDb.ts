/** Loads the offline food database once (lazily) and shares it. */
import { useEffect, useState } from 'react';
import { getDbSync, loadDb } from '../food/db.ts';
import { getBrandsSync, loadBrands } from '../food/brands.ts';
import type { BrandDb } from '../food/brands.ts';
import type { FoodDb, FoodRecord } from '../food/db.ts';
import type { FoodSnapshot } from '../nutrition/totals.ts';

export function useFoodDb(): FoodDb | null {
  const [db, setDb] = useState<FoodDb | null>(getDbSync());
  useEffect(() => {
    if (db) return;
    let live = true;
    loadDb().then((d) => { if (live) setDb(d); });
    return () => { live = false; };
  }, [db]);
  return db;
}

/** The offline UK branded products, loaded after the main database. */
export function useBrands(): BrandDb | null {
  const [b, setB] = useState<BrandDb | null>(getBrandsSync());
  useEffect(() => {
    if (b) return;
    let live = true;
    // Let the main database (needed first) load before this bigger, optional set.
    loadDb().then(() => loadBrands()).then((d) => { if (live) setB(d); }).catch((e) => console.warn('Brands not loaded', e));
    return () => { live = false; };
  }, [b]);
  return b;
}

/** Treat a saved food (custom or barcoded) like a database record so it can be searched and resolved. */
export function snapshotToRecord(f: FoodSnapshot): FoodRecord {
  return {
    id: f.id,
    name: f.name,
    words: [f.brand, f.estimatedFrom].filter(Boolean).join(' '),
    category: f.category ?? 'My foods',
    per100: f.per100 as Record<string, number>,
    estimated: f.estimated ?? [],
    servings: f.servings ?? [],
    liquid: !!f.liquid,
  };
}
