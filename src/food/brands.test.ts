import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDb } from './db.ts';
import type { RawDb } from './db.ts';
import { decodeBrands } from './brands.ts';
import type { RawBrands } from './brands.ts';
import { completeBranded } from './off.ts';

const db = buildDb(JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url), 'utf8')) as RawDb);
const brands = decodeBrands(JSON.parse(readFileSync(new URL('../data/brands.json', import.meta.url), 'utf8')) as RawBrands);

test('popular UK brands are in the offline set', () => {
  const cases: [string, RegExp][] = [
    ['sensations crisps', /sensations/i],
    ['heinz beans', /beans/i],
    ['warburtons', /./],
    ['lucozade', /lucozade/i],
    ['grenade bar', /bar/i],
  ];
  for (const [q, re] of cases) {
    const top = brands.search(q, 1)[0];
    assert.ok(top && re.test(top.name), `"${q}" → ${top?.name}`);
  }
});

test('every product has a sane label', () => {
  for (const b of brands.all) {
    const { energy, protein, carbs, fat } = b.label;
    assert.ok(energy >= 0 && energy <= 950, b.name);
    assert.ok(protein + carbs + fat <= 101, b.name);
  }
});

test('a branded crisp keeps its label and borrows the rest from crisps', () => {
  const b = brands.search('sensations thai sweet chilli crisps', 1)[0];
  const f = completeBranded(b, db);
  assert.equal(f.per100.energy, b.label.energy);
  assert.equal(f.per100.protein, b.label.protein);
  assert.match(f.estimatedFrom ?? '', /crisp|chip/i);
  assert.ok((f.per100.potassium ?? 0) > 0 && f.estimated!.includes('potassium'));
  assert.ok(!f.estimated!.includes('protein'));
});
