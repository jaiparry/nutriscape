/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSupplementLabel } from './supplementLabel.ts';
import { GeminiFailure } from './gemini.ts';

const reply = (o: object) => JSON.stringify(o);

test('keeps the label’s units and sums EPA + DHA', () => {
  const r = parseSupplementLabel(reply({
    name: 'Fish Oil Liquid', serving: 'per 5 ml', servingsPerDay: 1,
    nutrients: [
      { id: 'omega3EPADHA', label: 'EPA', amount: 814, unit: 'mg' },
      { id: 'omega3EPADHA', label: 'DHA', amount: 542, unit: 'mg' },
      { id: 'vitD', label: 'Vitamin D3', amount: 10, unit: 'µg' },
      { id: 'energy', label: 'Energy', amount: 188, unit: 'kJ' },
    ],
  }), 'm');
  assert.deepEqual(r.amounts.omega3EPADHA, { value: 1356, unit: 'mg' });
  assert.deepEqual(r.amounts.vitD, { value: 10, unit: 'µg' });
  assert.deepEqual(r.amounts.energy, { value: 188, unit: 'kJ' });
  assert.equal(r.serving, 'per 5 ml');
});

test('things the app doesn’t track are listed, not dropped silently', () => {
  const r = parseSupplementLabel(reply({
    name: 'TRIP Magnesium Gummies', servingsPerDay: 2,
    nutrients: [
      { id: 'magnesium', label: 'Magnesium', amount: 90, unit: 'mg' },
      { id: 'other', label: 'L-Theanine', amount: 50, unit: 'mg' },
    ],
  }), 'm');
  assert.deepEqual(r.amounts.magnesium, { value: 90, unit: 'mg' });
  assert.deepEqual(r.untracked, ['L-Theanine 50 mg']);
  assert.equal(r.servingsPerDay, 2);
});

test('vitamin E in IU of unknown form is handed back to check, not guessed', () => {
  const r = parseSupplementLabel(reply({
    name: 'E', nutrients: [{ id: 'vitE', label: 'Vitamin E', amount: 400, unit: 'IU', vitaminEForm: 'unknown' }, { id: 'zinc', label: 'Zinc', amount: 10, unit: 'mg' }],
  }), 'm');
  assert.equal(r.amounts.vitE, undefined);
  assert.deepEqual(r.check, ['Vitamin E 400 IU']);
  const nat = parseSupplementLabel(reply({ name: 'E', nutrients: [{ id: 'vitE', label: 'Vitamin E', amount: 400, unit: 'IU', vitaminEForm: 'natural' }] }), 'm');
  assert.deepEqual(nat.amounts.vitE, { value: 400, unit: 'iu-natural' });
});

test('a mineral in IU (impossible) goes to check', () => {
  const r = parseSupplementLabel(reply({ name: 'x', nutrients: [{ id: 'zinc', label: 'Zinc', amount: 10, unit: 'IU' }] }), 'm');
  assert.deepEqual(r.check, ['Zinc 10 IU']);
});

test('no table found is an error with Gemini’s note', () => {
  assert.throws(() => parseSupplementLabel(reply({ name: '', nutrients: [], note: 'This is a cat.' }), 'm'),
    (e: unknown) => e instanceof GeminiFailure && /cat/.test((e.detail as { message: string }).message));
});
