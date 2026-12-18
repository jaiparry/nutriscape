/** Loads the offline food database once (lazily) and shares it. */
import { useEffect, useState } from 'react';
import { getDbSync, loadDb } from '../food/db.ts';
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
