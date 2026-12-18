/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compact, expand } from './compact.ts';
import type { FoodSnapshot, LogEntry } from '../nutrition/totals.ts';

const egg: FoodSnapshot = { id: 'e', name: 'Egg', per100: { energy: 143, protein: 12.6 } };
const egg2: FoodSnapshot = { id: 'e', name: 'Egg (edited)', per100: { energy: 150 } };
const entry = (food: FoodSnapshot, id: string): LogEntry => ({ id, date: '2026-12-18', meal: 'breakfast', food, grams: 50, createdAt: 1 });

test('foods are stored once and entries round-trip exactly', () => {
  const data = {
    profile: null, supplements: [], skipped: {}, favourites: [], customFoods: [],
    entries: [entry(egg, '1'), entry(egg, '2'), entry(egg2, '3')],
    recents: [{ food: egg, grams: 50, meal: 'breakfast' as const }],
  };
  const c = compact(data);
  assert.equal(Object.keys(c.foods).length, 2); // same id, different values → both kept
  const back = JSON.parse(JSON.stringify(c));
  const x = expand(back);
  assert.deepEqual(x.entries, JSON.parse(JSON.stringify(data.entries)));
  assert.deepEqual(x.recents, JSON.parse(JSON.stringify(data.recents)));
  assert.equal((x as Record<string, unknown>).foods, undefined);
});
