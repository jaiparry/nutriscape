/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { averageTotals, combinedAmount, computeDayTotals, datesBetween, mealForTime, shiftDate, type LogEntry, type Supplement } from './totals.ts';

const egg = { id: 'egg', name: 'Egg', per100: { energy: 143, protein: 12.6, vitD: 2 } };
const oats = { id: 'oats', name: 'Oats', per100: { energy: 379, protein: 13, fibre: 10 }, estimated: ['leucine'] };
const entries: LogEntry[] = [
  { id: '1', date: '2026-12-18', meal: 'breakfast', food: egg, grams: 100, createdAt: 0 },
  { id: '2', date: '2026-12-18', meal: 'breakfast', food: oats, grams: 50, createdAt: 0 },
];
const vitD: Supplement = { id: 's', name: 'Vitamin D', perDose: { vitD: 10 }, dosesPerDay: 1, active: true };

test('food is scaled by grams and summed', () => {
  const t = computeDayTotals(entries, []);
  assert.equal(t.total.energy, 143 + 189.5);
  assert.equal(t.total.protein, 12.6 + 6.5);
});

test('supplements are added and tracked separately', () => {
  const t = computeDayTotals(entries, [vitD]);
  assert.equal(t.total.vitD, 12);
  assert.equal(t.supplements.vitD, 10);
  assert.equal(t.food.vitD, 2);
});

test('skipped or inactive supplements are not counted', () => {
  assert.equal(computeDayTotals(entries, [vitD], ['s']).total.vitD, 2);
  assert.equal(computeDayTotals(entries, [{ ...vitD, active: false }]).total.vitD, 2);
});

test('estimated and missing nutrients are flagged', () => {
  const t = computeDayTotals(entries, [], [], ['fibre', 'protein']);
  assert.ok(t.estimated.has('leucine'));
  assert.ok(t.missing.has('fibre')); // egg has no fibre value
  assert.ok(!t.missing.has('protein'));
});

test('combined amino acids', () => {
  assert.equal(combinedAmount({ methionine: 10, cysteine: 5 }, 'methionine', ['cysteine']), 15);
});

test('dates', () => {
  assert.equal(shiftDate('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftDate('2026-03-29', -1), '2026-03-28'); // across UK clocks change
  assert.deepEqual(datesBetween('2026-12-30', '2027-01-01'), ['2026-12-30', '2026-12-31', '2027-01-01']);
});

test('meal from time of day', () => {
  assert.equal(mealForTime(new Date(2026, 0, 1, 8)), 'breakfast');
  assert.equal(mealForTime(new Date(2026, 0, 1, 13)), 'lunch');
  assert.equal(mealForTime(new Date(2026, 0, 1, 16)), 'snacks');
  assert.equal(mealForTime(new Date(2026, 0, 1, 19)), 'dinner');
});

test('averages ignore unlogged days', () => {
  const day = computeDayTotals(entries, []);
  const empty = computeDayTotals([], [vitD]);
  const { avg, loggedDays } = averageTotals([day, empty]);
  assert.equal(loggedDays, 1);
  assert.equal(avg.energy, day.total.energy);
});

test('supplement beta-carotene also counts as vitamin A at 6:1 (UK)', () => {
  const t = computeDayTotals([], [{ id: 'm', name: 'Multi', perDose: { betaCarotene: 2000, vitA: 400 }, dosesPerDay: 1, active: true }]);
  assert.equal(t.total.betaCarotene, 2000);
  assert.ok(Math.abs(t.total.vitA - (400 + 2000 / 6)) < 1e-9);
  assert.equal(t.supplements.vitA, 400); // only retinol-type vitamin A counts against the supplement limit
});

test('water drunk is added to the water total', () => {
  const t = computeDayTotals([], [], [], [], true, 1500);
  assert.equal(t.total.water, 1500);
  assert.equal(t.drinksMl, 1500);
});
