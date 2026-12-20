import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adviseSupplement } from './supplementAdvice.ts';
import { computeTargets, type Profile } from './targets.ts';

const me: Profile = { sex: 'male', age: 18, heightCm: 178, weightKg: 75, activity: 'moderate', goal: 'gain', training: 'strength', trainingHoursPerWeek: 4, sun: 'some', diet: 'omnivore', smoker: false, lifeStage: 'none' };
const targets = computeTargets(me);
const run = (perDose: Record<string, number>, food: Record<string, number>, days = 7, others: Record<string, number> = {}) =>
  adviseSupplement({ perDose, dosesPerDay: 1, targets, foodAverage: food, daysLogged: days, otherSupplements: others });

test('vitamin D fills the usual winter gap', () => {
  const [d] = run({ vitD: 10 }, { vitD: 3 });
  assert.equal(d.verdict, 'fills-gap');
});

test('a supplement the diet already covers is flagged as maybe not needed', () => {
  const [b12] = run({ vitB12: 1000 }, { vitB12: 6 });
  assert.equal(b12.verdict, 'not-needed');
});

test('supplement limits and food totals are both checked', () => {
  assert.equal(run({ zinc: 30 }, { zinc: 9 })[0].verdict, 'over-limit');
  assert.equal(run({ zinc: 15 }, { zinc: 9 })[0].verdict, 'near-limit');
  assert.equal(run({ magnesium: 250 }, { magnesium: 200 }, 7, { magnesium: 200 })[0].verdict, 'over-limit');
});

test('without enough logged food it gives the share of target and says why it can’t judge', () => {
  const [d] = run({ vitD: 25 }, {}, 1);
  assert.equal(d.verdict, 'tracking');
  assert.match(d.message, /250% of your 10 µg target/);
});

test('caffeine is judged against the weight-based limit', () => {
  const [c] = run({ caffeine: 300 }, { caffeine: 150 });
  assert.equal(c.verdict, 'over-limit');
});

test('creatine is judged on the dose, not on food logs', () => {
  const [c] = adviseSupplement({ perDose: { creatine: 7.5 }, dosesPerDay: 1, targets: computeTargets(me, { creatinePerDay: 7.5 }), foodAverage: {}, daysLogged: 0, otherSupplements: {} });
  assert.equal(c.verdict, 'fills-gap');
  assert.doesNotMatch(c.message, /Log food/);
});

test('nutrients the food logs lack data for are not treated as zero', () => {
  const [e] = adviseSupplement({ perDose: { vitE: 12 }, dosesPerDay: 1, targets, foodAverage: {}, daysLogged: 7, otherSupplements: {}, foodUnknown: new Set(['vitE']) });
  assert.equal(e.verdict, 'tracking');
  assert.match(e.message, /no figure for this/);
});

test('near-limit advice explains the limit', () => {
  const [z] = run({ zinc: 15 }, { zinc: 9 });
  assert.match(z.message, /close to your 25 mg limit/);
});

test('electrolyte sodium explains sweat losses and rest days', () => {
  const advice = run({ sodium: 1000, potassium: 200 }, { sodium: 2000, potassium: 2500 });
  const na = advice.find((a) => a.id === 'sodium')!;
  assert.match(na.message, /litre of sweat/);
  assert.equal(advice.find((a) => a.id === 'potassium')!.verdict, 'partial');
});
