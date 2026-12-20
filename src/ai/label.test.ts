import { test } from 'node:test';
import assert from 'node:assert/strict';
import { amountsFrom, convertLine, parseLabel, type LabelLine } from './label.ts';

const line = (id: string, amount: number, unit: string, extra: Partial<LabelLine> = {}): LabelLine => ({ name: id, id, amount, unit, basis: 'serving', ...extra });
const one = (l: LabelLine) => Object.fromEntries(convertLine(l));

test('vitamin D: 1 IU = 0.025 µg', () => {
  assert.deepEqual(one(line('vitD', 1000, 'IU')), { vitD: 25 });
  assert.deepEqual(one(line('vitD', 25, 'mcg')), { vitD: 25 });
});

test('vitamin A: retinol IU × 0.3 µg and counts as retinol; carotene IU is not converted', () => {
  assert.deepEqual(one(line('vitA', 1000, 'IU', { form: 'as retinyl palmitate' })), { vitA: 300, retinol: 300 });
  assert.deepEqual(one(line('vitA', 5000, 'IU', { form: 'beta-carotene' })), {});
  assert.deepEqual(one(line('vitA', 800, 'µg', { form: 'beta-carotene' })), { vitA: 800 });
});

test('vitamin E: natural IU × 0.67 mg, synthetic dl- × 0.45 mg', () => {
  assert.ok(Math.abs(one(line('vitE', 100, 'IU', { form: 'd-alpha tocopherol' })).vitE - 67) < 1e-9);
  assert.ok(Math.abs(one(line('vitE', 100, 'IU', { form: 'dl-alpha tocopheryl acetate' })).vitE - 45) < 1e-9);
});

test('salt → sodium (salt = sodium × 2.5), kJ → kcal, mass units', () => {
  assert.deepEqual(one(line('salt', 1, 'g')), { sodium: 400 });
  assert.ok(Math.abs(one(line('energy', 4184, 'kJ')).energy - 1000) < 1e-9);
  assert.deepEqual(one(line('energy', 250, 'kcal')), { energy: 250 });
  assert.deepEqual(one(line('zinc', 0.01, 'g')), { zinc: 10 });
  assert.deepEqual(one(line('other', 5, 'mg')), {});
});

test('amountsFrom scales between serving and per 100 g when the serving size is known', () => {
  const r = parseLabel(JSON.stringify({ isLabel: true, product: 'Bar', servingGrams: 40, lines: [
    { name: 'Energy', id: 'energy', amount: 200, unit: 'kcal', basis: 'serving' },
    { name: 'Protein', id: 'protein', amount: 25, unit: 'g', basis: '100g' },
  ] }), 'm');
  assert.deepEqual(amountsFrom(r, '100g'), { energy: 500, protein: 25 });
  assert.deepEqual(amountsFrom(r, 'serving'), { energy: 200, protein: 10 });
  const noSize = { ...r, servingGrams: undefined };
  assert.deepEqual(amountsFrom(noSize, '100g'), { protein: 25 });
});

test('parseLabel drops bad rows, caps doses, treats an empty panel as not a label', () => {
  const r = parseLabel(JSON.stringify({ isLabel: true, product: ' Gummies ', dosesPerDay: 2.4, lines: [
    { name: 'B12', id: 'vitB12', amount: 25, unit: 'µg', basis: 'serving' },
    { name: 'junk', id: 'zinc', amount: -1, unit: 'mg' },
    { name: 'nan', id: 'zinc', amount: 'x', unit: 'mg' },
  ] }), 'm');
  assert.equal(r.product, 'Gummies');
  assert.equal(r.dosesPerDay, 2);
  assert.equal(r.lines.length, 1);
  assert.equal(parseLabel(JSON.stringify({ isLabel: true, product: '', lines: [] }), 'm').isLabel, false);
  assert.throws(() => parseLabel('not json', 'm'));
});
