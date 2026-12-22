import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toNutrientUnit, unitOptions } from './units.ts';

test('unit options per nutrient', () => {
  assert.deepEqual(unitOptions('vitD'), ['µg', 'mg', 'IU']);
  assert.deepEqual(unitOptions('vitE'), ['mg', 'g', 'µg', 'IU natural', 'IU synthetic']);
  assert.deepEqual(unitOptions('creatine'), ['g', 'mg']);
  assert.deepEqual(unitOptions('energy'), ['kcal']);
});

test('conversions to the nutrient unit', () => {
  assert.equal(toNutrientUnit('creatine', 7500, 'mg'), 7.5);
  assert.equal(toNutrientUnit('vitD', 1000, 'IU'), 25);
  assert.equal(toNutrientUnit('vitA', 1000, 'IU'), 300);
  assert.ok(Math.abs(toNutrientUnit('vitE', 100, 'IU natural')! - 67) < 1e-9);
  assert.ok(Math.abs(toNutrientUnit('vitE', 100, 'IU synthetic')! - 45) < 1e-9);
  assert.equal(toNutrientUnit('zinc', 15000, 'µg'), 15);
  assert.equal(toNutrientUnit('zinc', 10, 'IU'), undefined);
});

test('amounts round-trip back into the unit they were typed in', async () => {
  const { fromNutrientUnit } = await import('./units.ts');
  assert.equal(fromNutrientUnit('omega3EPADHA', 1.583, 'mg'), 1583);
  assert.equal(fromNutrientUnit('vitD', 25, 'IU'), 1000);
  assert.equal(fromNutrientUnit('zinc', 10, 'IU'), undefined);
});
