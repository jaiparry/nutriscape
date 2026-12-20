/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { supplementAmounts, supplementFromProduct } from './offSupplement.ts';
import type { SupplementProduct } from './offSupplement.ts';

// Real records from Open Food Facts (fetched 20 Dec 2026).
const fx = JSON.parse(readFileSync(new URL('./__fixtures__/off-supplements.json', import.meta.url), 'utf8')) as Record<string, SupplementProduct>;

test('per-tablet values typed into the per-100 g boxes are read as one dose', () => {
  // Tesco Calcium & Vitamin D: label is 400 mg calcium + 2.5 µg vitamin D per tablet.
  const r = supplementFromProduct(fx['5052004033992']);
  assert.equal(r.status, 'found');
  if (r.status !== 'found') return;
  assert.equal(r.name, 'Tesco Calcium & Vitamin D');
  assert.equal(r.basis, 'label-as-dose');
  assert.equal(r.amounts.calcium, 400);
  assert.equal(r.amounts.vitD, 2.5);
  // OFF's own "~" sugar estimate is not a label value.
  assert.equal(r.amounts.freeSugars, undefined);
});

test('a record with amounts but no name still fills the amounts', () => {
  const r = supplementFromProduct(fx['5065017866013']);
  assert.equal(r.status, 'found');
  if (r.status !== 'found') return;
  assert.equal(r.name, '');
  assert.equal(r.amounts.vitD, 100);
  assert.equal(r.amounts.vitK, 100);
});

test('per-serving records use the serving values', () => {
  const p: SupplementProduct = {
    product_name: 'Magnesium gummies', nutrition_data_per: 'serving', serving_size: '2 gummies', serving_quantity: 5,
    nutriments: { magnesium_serving: 0.18, 'vitamin-b6_serving': 0.0014, 'energy-kcal_serving': 12, magnesium_100g: 3.6 },
  };
  const { amounts, basis } = supplementAmounts(p);
  assert.equal(basis, 'serving');
  assert.equal(amounts.magnesium, 180);
  assert.equal(amounts.vitB6, 1.4);
  assert.equal(amounts.energy, 12);
});

test('powders with real per-100 g values are scaled to a scoop', () => {
  const p: SupplementProduct = {
    product_name: 'Whey', nutrition_data_per: '100g', serving_quantity: 30,
    nutriments: { proteins_100g: 80, proteins_serving: 24, calcium_100g: 0.4, calcium_serving: 0.12 },
  };
  const { amounts, basis } = supplementAmounts(p);
  assert.equal(basis, 'scaled');
  assert.equal(amounts.protein, 24);
  assert.equal(amounts.calcium, 120);
});

test('no amounts: name only, or not found', () => {
  assert.deepEqual(supplementFromProduct({ product_name: 'Fish oil', brands: 'Acme', nutriments: {} }), { status: 'name-only', name: 'Acme Fish oil' });
  assert.deepEqual(supplementFromProduct({ nutriments: {} }), { status: 'not-found' });
});
