/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMeal, parsePhrase } from './parse.ts';

test('splits a sentence into foods', () => {
  const items = parseMeal('2 eggs, 2 slices of wholemeal toast with butter and a flat white');
  assert.deepEqual(items.map((i) => i.food), ['eggs', 'wholemeal toast', 'butter', 'flat white']);
  assert.equal(items[0].quantity, 2);
  assert.equal(items[1].unit, 'slice');
  assert.equal(items[1].quantity, 2);
});

test('weights and volumes become grams', () => {
  assert.equal(parsePhrase('200g chicken breast')!.grams, 200);
  assert.equal(parsePhrase('chicken breast 150 g')!.grams, 150);
  assert.equal(parsePhrase('1.5kg potatoes')!.grams, 1500);
  assert.equal(parsePhrase('a pint of semi-skimmed milk')!.grams, 568);
  assert.equal(parsePhrase('330ml cola')!.grams, 330);
});

test('word numbers and fractions', () => {
  assert.equal(parsePhrase('half a tin of baked beans')!.quantity, 0.5);
  assert.equal(parsePhrase('half a tin of baked beans')!.unit, 'tin');
  assert.equal(parsePhrase('half a tin of baked beans')!.food, 'baked beans');
  assert.equal(parsePhrase('three rashers of bacon')!.quantity, 3);
  assert.equal(parsePhrase('1 1/2 cups rice')!.quantity, 1.5);
  assert.equal(parsePhrase('a couple of biscuits')!.quantity, 2);
});

test('plain food names', () => {
  const p = parsePhrase('banana')!;
  assert.equal(p.food, 'banana');
  assert.equal(p.quantity, 1);
  assert.equal(p.unit, undefined);
});
