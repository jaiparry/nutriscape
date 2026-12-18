/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDb } from './db.ts';
import type { RawDb } from './db.ts';
import { resolveMeal } from './resolve.ts';

const db = buildDb(JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url), 'utf8')) as RawDb);

test('a typical breakfast resolves to sensible foods and portions', () => {
  const r = resolveMeal('2 eggs, 2 slices of wholemeal toast with butter and a flat white', db);
  assert.deepEqual(r.map((x) => x.food?.name), ['Boiled egg', 'Wholemeal bread', 'Butter', 'Flat white']);
  assert.deepEqual(r.map((x) => x.grams), [100, 72, 7, 180]);
  assert.equal(r[1].amountLabel, '2 × Medium slice (36 g)');
});

test('weights, tins and pints use the right amounts', () => {
  const [chicken, beans, beer] = resolveMeal('200g chicken breast, half a tin of baked beans, a pint of lager', db);
  assert.equal(chicken.grams, 200);
  assert.match(beans.food!.name, /baked beans/i);
  assert.ok(beans.grams > 180 && beans.grams < 240, String(beans.grams));
  assert.match(beer.food!.name, /beer|lager/i);
  assert.equal(beer.grams, 568);
});

test('dish names with "and" stay together', () => {
  const r = resolveMeal('salt and vinegar crisps and a cola', db);
  assert.equal(r.length, 2);
});

test('unknown foods come back unmatched instead of guessed', () => {
  const [x] = resolveMeal('3 zxqv', db);
  assert.equal(x.food, null);
});
