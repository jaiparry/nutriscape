/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NUTRIENTS } from './nutrients.ts';
import { ENERGY_PER_KG } from './calibration.ts';
import { bmr, computeTargets, energyTarget, referenceWeight, statusFor, type Profile } from './targets.ts';

const man: Profile = {
  sex: 'male', age: 25, heightCm: 180, weightKg: 80, activity: 'moderate', goal: 'gain',
  training: 'strength', trainingHoursPerWeek: 5, sun: 'some', diet: 'omnivore', smoker: false, lifeStage: 'none',
};
const woman: Profile = {
  sex: 'female', age: 34, heightCm: 165, weightKg: 62, activity: 'light', goal: 'maintain',
  training: 'none', trainingHoursPerWeek: 0, sun: 'low', diet: 'vegan', smoker: false, lifeStage: 'none',
};

test('every catalogue nutrient has a target entry, and nothing extra', () => {
  for (const p of [man, woman]) {
    const t = computeTargets(p);
    for (const n of NUTRIENTS) assert.ok(t[n.id], `missing target for ${n.id}`);
    for (const id of Object.keys(t)) assert.ok(NUTRIENTS.some((n) => n.id === id), `target for unknown nutrient ${id}`);
  }
});

test('every number is finite and non-negative, and min <= target <= max', () => {
  const profiles: Profile[] = [man, woman,
    { ...woman, lifeStage: 'pregnant3', diet: 'omnivore' },
    { ...woman, lifeStage: 'breastfeeding' },
    { ...man, age: 16, weightKg: 60, heightCm: 172 },
    { ...man, age: 72, activity: 'sedentary', training: 'none', trainingHoursPerWeek: 0, goal: 'maintain' },
    { ...man, weightKg: 140, goal: 'lose' },
    { ...man, training: 'endurance', trainingHoursPerWeek: 12, activity: 'athlete' },
  ];
  for (const p of profiles) {
    for (const [id, t] of Object.entries(computeTargets(p))) {
      for (const k of ['min', 'target', 'max', 'supplementMax'] as const) {
        const v = t[k];
        if (v !== undefined) assert.ok(Number.isFinite(v) && v >= 0, `${id}.${k} = ${v}`);
      }
      if (t.min !== undefined && t.target !== undefined) assert.ok(t.min <= t.target, `${id}: min ${t.min} > target ${t.target}`);
      if (t.target !== undefined && t.max !== undefined && t.kind !== 'info') assert.ok(t.target <= t.max, `${id}: target ${t.target} > max ${t.max}`);
    }
  }
});

test('Henry equations (SACN 2011, Table 18) match the published coefficients', () => {
  assert.equal(bmr(man), 14.4 * 80 + 313 * 1.8 + 113);
  assert.equal(bmr(woman), 8.18 * 62 + 502 * 1.65 - 11.6);
});

test('energy goals shift the target the right way, never below resting needs', () => {
  const maintain = energyTarget({ ...man, goal: 'maintain' }).target;
  assert.ok(energyTarget({ ...man, goal: 'gain' }).target > maintain);
  assert.ok(energyTarget({ ...man, goal: 'lose' }).target < maintain);
  const tinyLoser = { ...woman, weightKg: 48, heightCm: 152, activity: 'sedentary' as const, goal: 'lose' as const };
  const e = energyTarget(tinyLoser);
  assert.equal(e.target, e.tdee - 600);
  if (e.target < e.bmr) assert.match(e.why.join(' '), /below your resting needs/);
});

test('pregnancy pauses weight-loss deficits', () => {
  const p = { ...woman, goal: 'lose' as const, lifeStage: 'pregnant2' as const };
  assert.equal(energyTarget(p).target, energyTarget({ ...p, goal: 'maintain' }).target);
});

test('protein: strength training and gaining gives ~1.8 g/kg', () => {
  assert.equal(computeTargets(man).protein.target, Math.round(1.8 * 80));
  assert.equal(computeTargets(man).protein.min, 60); // UK RNI 0.75 g/kg
});

test('obese reference weight is lower than actual weight', () => {
  const heavy = { ...man, weightKg: 140 };
  assert.ok(referenceWeight(heavy) < 140);
  assert.ok(referenceWeight(heavy) > 27 * 1.8 * 1.8);
  assert.equal(referenceWeight(man), 80);
});

test('UK RNIs land where the tables say', () => {
  const t = computeTargets(man);
  assert.equal(t.vitC.target, 40);
  assert.equal(t.vitD.target, 10);
  assert.equal(t.calcium.target, 700);
  assert.equal(t.iron.target, 8.7);
  assert.equal(t.zinc.target, 9.5);
  assert.equal(t.selenium.target, 75);
  assert.equal(t.sodium.max, 2400);
  const w = computeTargets({ ...woman, diet: 'omnivore' });
  assert.equal(w.iron.target, 14.8);
  assert.equal(w.magnesium.target, 270);
});

test('vegan diet raises iron and zinc targets', () => {
  const omni = computeTargets({ ...woman, diet: 'omnivore' });
  const vegan = computeTargets(woman);
  assert.ok(vegan.iron.target! > omni.iron.target!);
  assert.ok(vegan.zinc.target! > omni.zinc.target!);
});

test('smokers get more vitamin C', () => {
  assert.equal(computeTargets({ ...man, smoker: true }).vitC.target, 75);
});

test('nutrients with no upper limit expose no max', () => {
  const t = computeTargets(man);
  for (const id of ['vitB12', 'vitK', 'potassium', 'magnesium']) assert.equal(t[id].max, undefined, id);
});

test('status classification', () => {
  const t = computeTargets(man);
  assert.equal(statusFor(0, t.vitC), 'low');
  assert.equal(statusFor(20, t.vitC), 'below');
  assert.equal(statusFor(60, t.vitC), 'good');
  assert.equal(statusFor(1000, t.sodium), 'good');
  assert.equal(statusFor(2300, t.sodium), 'high');
  assert.equal(statusFor(3000, t.sodium), 'over');
  assert.equal(statusFor(500, t.cholesterol), 'none');
  assert.equal(statusFor(t.energy.target!, t.energy), 'good');
  assert.equal(statusFor(t.energy.max! + 1, t.energy), 'over');
});

test('macros: carbs ~50% (SACN), fat 20–35% (EFSA), energy band follows the goal', () => {
  for (const p of [man, woman, { ...man, goal: 'lose' as const }]) {
    const t = computeTargets(p);
    const k = t.energy.target!;
    const fatPct = (t.fat.target! * 9) / k;
    assert.ok(fatPct >= 0.195 && fatPct <= 0.355, `fat ${fatPct}`);
    assert.ok(Math.abs(t.protein.target! * 4 + t.carbs.target! * 4 + t.fat.target! * 9 - k) <= 12);
  }
  const mt = computeTargets(man);
  assert.ok(Math.abs((mt.carbs.target! * 4) / mt.energy.target! - 0.5) < 0.01);
  // Low protein would push fat over 35%, so carbs rise instead
  const w = computeTargets(woman);
  assert.ok((w.fat.target! * 9) / w.energy.target! <= 0.355);
  assert.match(w.carbs.why!.join(' '), /35% maximum/);
  const g = energyTarget(man);
  const tg = computeTargets(man).energy;
  assert.equal(tg.min, Math.round(g.tdee * 1.05));
  assert.equal(tg.max, Math.round(g.tdee * 1.2));
  const l = computeTargets({ ...man, goal: 'lose' }).energy;
  const lt = energyTarget({ ...man, goal: 'lose' }).tdee;
  const perWeek = ENERGY_PER_KG.male / 7; // NHS 0.5–1 kg a week, Pietrobelli 2002
  assert.equal(l.min, Math.round(lt - perWeek));
  assert.equal(l.max, Math.round(lt - 0.5 * perWeek));
  const keep = computeTargets({ ...man, goal: 'maintain' }).energy;
  assert.equal(keep.min, Math.round(keep.target! - 0.5 * perWeek));
  assert.equal(keep.max, Math.round(keep.target! * 1.05));
});

test('creatine gets its own target only when taken, and adds no unsourced water', () => {
  const p = man;
  const without = computeTargets(p);
  const withC = computeTargets(p, { creatinePerDay: 5 });
  assert.equal(withC.water.target, without.water.target);
  assert.equal(without.creatine.kind, 'info');
  assert.equal(withC.creatine.kind, 'reach');
  assert.equal(computeTargets(p, { creatinePerDay: 1 }).water.target, without.water.target);
});

test('creatine advice scales with body weight', () => {
  const at = (g: number) => computeTargets(man, { creatinePerDay: g }).creatine.why!.join(' ');
  assert.match(at(7.5), /within the range used for your weight/);
  assert.match(at(20), /more than your muscles can store/);
  assert.doesNotMatch(at(5), /You take/);
});

test('caffeine, iron and B12 follow weight, training and age', () => {
  assert.equal(computeTargets({ ...man, weightKg: 55 }).caffeine.max, 310);
  assert.equal(computeTargets({ ...man, weightKg: 90 }).caffeine.max, 400);
  assert.equal(computeTargets({ ...man, age: 16, weightKg: 60 }).caffeine.max, 180);
  const base = computeTargets({ ...man, training: 'endurance', trainingHoursPerWeek: 2 }).iron.target!;
  assert.ok(computeTargets({ ...man, training: 'endurance', trainingHoursPerWeek: 6 }).iron.target! > base * 1.25);
  assert.ok(computeTargets({ ...man, age: 60 }).vitB12.why!.some((w) => /Over 50/.test(w)));
});

test('muscle vs fat: waist or body fat decide, not BMI alone', () => {
  const lifter = { ...man, heightCm: 180, weightKg: 100, training: 'strength' as const, trainingHoursPerWeek: 6 };
  // BMI 30.9 but trains: full weight used, vitamin D unchanged, prompt to add waist
  assert.equal(referenceWeight(lifter), 100);
  assert.equal(computeTargets(lifter).vitD.target, 10);
  assert.ok(computeTargets(lifter).vitD.why!.some((w) => /waist/.test(w)));
  // Same person with a lean waist: still full weight, no prompt
  const lean = { ...lifter, waistCm: 84 };
  assert.equal(referenceWeight(lean), 100);
  assert.ok(!computeTargets(lean).vitD.why!.some((w) => /waist size/.test(w)));
  // Same weight, high waist: adjusted protein weight and more vitamin D
  const fat = { ...lifter, waistCm: 115 };
  assert.ok(referenceWeight(fat) < 100);
  assert.equal(computeTargets(fat).vitD.target, 20);
  // Body fat % overrides waist
  assert.equal(computeTargets({ ...fat, bodyFatPct: 14 }).vitD.target, 10);
  // NICE NG246: below BMI 35 waist decides for everyone, so no measurement means 'unknown'
  assert.equal(computeTargets({ ...lifter, training: 'none' as const, trainingHoursPerWeek: 0 }).vitD.target, 10);
  // BMI 35+ (here 37) with no measurements: treated as likely fat; protein weight capped at BMI 30 (Weijs 2024)
  const big = { ...lifter, weightKg: 120, training: 'none' as const, trainingHoursPerWeek: 0 };
  assert.equal(computeTargets(big).vitD.target, 20);
  assert.equal(referenceWeight(big), 30 * 1.8 * 1.8);
  // Body fat thresholds: 30% men, 42% women (JCEM 2025)
  assert.equal(computeTargets({ ...lifter, bodyFatPct: 29 }).vitD.target, 10);
  assert.equal(computeTargets({ ...lifter, bodyFatPct: 31 }).vitD.target, 20);
});
