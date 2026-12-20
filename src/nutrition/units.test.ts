/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromStored, matchLabelUnit, toStored, unitOptions } from './units.ts';

test('vitamin D: 1,000 IU is 25 µg, and 25 µg shows back as 1,000 IU', () => {
  assert.equal(toStored('vitD', 1000, 'iu'), 25);
  assert.equal(fromStored('vitD', 25, 'iu'), 1000);
  assert.equal(toStored('vitD', 0.025, 'mg'), 25);
});

test('vitamin E IU depends on the form', () => {
  assert.equal(toStored('vitE', 100, 'iu-natural'), 67);
  assert.equal(toStored('vitE', 100, 'iu-synthetic'), 45);
  assert.equal(matchLabelUnit('vitE', 'IU'), undefined); // form unknown: can't convert
  assert.equal(matchLabelUnit('vitE', 'IU', 'synthetic')?.id, 'iu-synthetic');
});

test('vitamin A IU uses 0.3 µg per IU', () => {
  assert.equal(toStored('vitA', 2500, 'iu'), 750);
});

test('mass units convert to each nutrient’s stored unit', () => {
  assert.equal(toStored('magnesium', 0.375, 'g'), 375); // stored in mg
  assert.equal(toStored('vitB12', 1, 'mg'), 1000); // stored in µg
  assert.equal(toStored('omega3EPADHA', 300, 'mg'), 0.3); // stored in g
  assert.equal(toStored('zinc', 15000, 'µg'), 15);
  assert.equal(Math.round(toStored('energy', 42, 'kJ') * 10) / 10, 10);
});

test('no unit chosen means the stored unit', () => {
  assert.equal(toStored('vitC', 80, undefined), 80);
  assert.equal(unitOptions('vitC')[0].id, 'mg');
  assert.equal(unitOptions('vitD')[0].id, 'µg');
});

test('label spellings of micrograms all match', () => {
  for (const s of ['µg', 'μg', 'mcg', 'ug', 'MCG']) assert.equal(matchLabelUnit('folate', s)?.id, 'µg', s);
  assert.equal(matchLabelUnit('vitD', 'IU')?.id, 'iu');
  assert.equal(matchLabelUnit('magnesium', 'IU'), undefined);
});
