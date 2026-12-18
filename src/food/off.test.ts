/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDb } from './db.ts';
import type { RawDb } from './db.ts';
import { labelValues, productToFood } from './off.ts';
import type { OffProduct } from './off.ts';

const db = buildDb(JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url), 'utf8')) as RawDb);
const fx = JSON.parse(readFileSync(new URL('./__fixtures__/off-products.json', import.meta.url), 'utf8')) as Record<string, OffProduct>;

test('label values convert to our units', () => {
  const l = labelValues(fx['5000157024671'])!;
  assert.equal(l.energy, 81);
  assert.equal(l.protein, 4.8);
  assert.ok(Math.abs(l.sodium - 496.8) < 1); // g → mg
});

test('missing micronutrients are borrowed from the right generic food and flagged', () => {
  const cases: [string, RegExp][] = [
    ['5000157024671', /baked beans/i],
    ['5000159484695', /ice cream/i],
    ['3017620422003', /hazelnut spread/i],
  ];
  for (const [code, re] of cases) {
    const f = productToFood(fx[code], db)!;
    assert.match(f.estimatedFrom ?? '', re, code);
    assert.ok(f.estimated!.includes('iron') && f.estimated!.includes('leucine'));
    assert.ok(!f.estimated!.includes('protein') && !f.estimated!.includes('energy'), 'label values are never estimated');
  }
});

test('amino acids scale with the product’s own protein; solids are not drinks', () => {
  const f = productToFood(fx['5000157024671'], db)!;
  const donor = db.search('baked beans', 1)[0];
  const expected = donor.per100.leucine! * (4.8 / donor.per100.protein!);
  assert.ok(Math.abs(f.per100.leucine! - expected) < 1);
  assert.equal(f.liquid, undefined);
  assert.deepEqual(f.servings![0], { label: 'Serving (100 g)', grams: 100 });
});

test('products without a nutrition panel are rejected', () => {
  assert.equal(productToFood({ code: '1', product_name: 'x', nutriments: {} }, db), null);
});
