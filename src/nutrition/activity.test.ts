import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayEnergy, emptyWeek, isTrainingDay, normaliseWeek, sessionKcal, weekdayIndex, weekSummary, withWeek, type Session, type TrainingWeek } from './activity.ts';
import { bmr, computeTargets, energyTarget, type Profile } from './targets.ts';
import { computeDayTotals, supplementTaken, type Supplement } from './totals.ts';

// A test profile (not a real person): the numbers below are worked by hand from the published formulas.
const me: Profile = {
  sex: 'male', age: 19, heightCm: 178, weightKg: 75, activity: 'moderate', goal: 'maintain', training: 'none', trainingHoursPerWeek: 0,
  sun: 'some', diet: 'omnivore', smoker: false, lifeStage: 'none',
};
const gym: Session = { activity: 'weights', minutes: 75 };
const bjj: Session = { activity: 'martialPractice', minutes: 90 };
// Gym Sat, Sun, Tue, Thu; rest Mon, Fri; martial arts Wednesday.
const week: TrainingWeek = { usualSteps: 7500, days: [[], [gym], [bjj], [gym], [], [gym], [gym]] };

test('weekday index starts on Monday', () => {
  assert.equal(weekdayIndex('2026-12-21'), 0); // Monday
  assert.equal(weekdayIndex('2026-12-27'), 6); // Sunday
});

test('resting needs use the Henry equations from SACN 2011', () => {
  assert.equal(Math.round(bmr(me)), Math.round(14.4 * 75 + 313 * 1.78 + 113)); // men 18–29: 1,750
  assert.equal(Math.round(bmr({ sex: 'female', age: 45, weightKg: 65, heightCm: 165 })), Math.round(8.18 * 65 + 502 * 1.65 - 11.6));
  assert.equal(Math.round(bmr({ sex: 'male', age: 16, weightKg: 60, heightCm: 172 })), Math.round(15.6 * 60 + 266 * 1.72 + 299));
});

test('session calories are Compendium MET × kg × hours, minus the baseline for that time', () => {
  const rest = bmr(me);
  assert.equal(Math.round(sessionKcal(gym, 75, rest)), Math.round(3.5 * 75 * 1.25 - 1.4 * (rest / 24) * 1.25));
  assert.equal(Math.round(sessionKcal(bjj, 75, rest)), Math.round(5.3 * 75 * 1.5 - 1.4 * (rest / 24) * 1.5));
});

test('week summary sets training type and hours, ignoring walks', () => {
  const s = weekSummary(week);
  assert.equal(s.training, 'strength'); // 300 of 390 min
  assert.equal(s.hours, 6.5);
  assert.equal(s.trainingDays, 5);
  const walks: TrainingWeek = { usualSteps: 5000, days: [[{ activity: 'walk', minutes: 60 }], [], [], [], [], [], []] };
  assert.equal(weekSummary(walks).training, 'none');
  assert.equal(isTrainingDay(walks.days[0]), false);
  assert.equal(withWeek(me, week).trainingHoursPerWeek, 6.5);
});

test('steps above 5,000 add calories at 100 steps/min = 3 METs; steps during a run are not counted twice', () => {
  const rest = bmr(me);
  const perHour = 3 * 75 - 1.4 * (rest / 24);
  const usual = dayEnergy(rest, 75, 7500, []);
  assert.equal(usual.extraSteps, 2500);
  assert.equal(Math.round(usual.stepsKcal), Math.round(perHour * (2500 / 100 / 60)));
  assert.equal(dayEnergy(rest, 75, 7500, [], 3000).stepsKcal, 0);
  const run = dayEnergy(rest, 75, 7500, [{ activity: 'run10', minutes: 30 }], 12000);
  assert.equal(run.extraSteps, 12000 - 30 * 130 - 5000);
});

test('old saved weeks are converted, not lost', () => {
  const w = normaliseWeek({ dailyLife: 'feet', days: [[{ kind: 'gym', minutes: 60, intensity: 'hard' }], [], [], [], [], [], []] })!;
  assert.equal(w.usualSteps, 10000);
  assert.deepEqual(w.days[0][0], { activity: 'weightsVigorous', minutes: 60 });
});

const day = (date: string, steps?: number) => computeTargets(me, { activity: { week, day: { sessions: week.days[weekdayIndex(date)], steps } } });

test('a day is resting needs × 1.40 + steps + sessions', () => {
  const rest = bmr(me);
  const steps = (3 * 75 - 1.4 * (rest / 24)) * (2500 / 6000);
  assert.equal(day('2026-12-21').energy.target, Math.round(rest * 1.4 + steps));
  assert.equal(day('2026-12-22').energy.target, Math.round(rest * 1.4 + steps + sessionKcal(gym, 75, rest)));
});

test('training days get more calories, carbs and water; protein and micronutrients do not change', () => {
  const monRest = day('2026-12-21');
  const tueGym = day('2026-12-22');
  assert.ok(tueGym.carbs.target! > monRest.carbs.target!);
  assert.ok(tueGym.water.target! > monRest.water.target!);
  assert.equal(tueGym.protein.target, monRest.protein.target);
  for (const id of ['vitD', 'iron', 'zinc', 'magnesium', 'vitB12', 'fibre']) assert.deepEqual(tueGym[id].target, monRest[id].target, id);
  assert.match(monRest.energy.why!.join(' '), /Rest day/);
  assert.match(tueGym.energy.why!.join(' '), /02054/);
});

test('goals: NHS 600 kcal deficit; 10% surplus (Iraki 2019); +191 kcal third trimester', () => {
  const m = day('2026-12-21').energy.target!;
  const lose = computeTargets({ ...me, goal: 'lose' }, { activity: { week, day: { sessions: [] } } }).energy.target!;
  const gain = computeTargets({ ...me, goal: 'gain' }, { activity: { week, day: { sessions: [] } } }).energy.target!;
  assert.ok(Math.abs(m - lose - 600) <= 1);
  assert.ok(Math.abs(gain - m * 1.1) <= 1);
  const her: Profile = { ...me, sex: 'female', age: 30, weightKg: 62, heightCm: 165 };
  const base = energyTarget(her).target;
  assert.equal(energyTarget({ ...her, lifeStage: 'pregnant3' }).target - base, 191);
});

test('without a week, measured UK activity levels (SACN 2011) are used', () => {
  assert.equal(energyTarget({ ...me, activity: 'moderate' }).target, Math.round(bmr(me) * 1.63));
  assert.equal(energyTarget({ ...me, activity: 'sedentary' }).target, Math.round(bmr(me) * 1.4));
});

test('the average day sits between the lightest and hardest days', () => {
  const e = energyTarget(withWeek(me, week), { week });
  assert.ok(e.range!.low < e.tdee && e.tdee < e.range!.high);
});

test('sweat sodium (826 mg/L, Baker 2015) raises the day’s limit; a rest day does not', () => {
  const sweatL = (5.3 * (0.71 / 5.93) * 1.5);
  assert.equal(day('2026-12-23').sodium.max, 2400 + Math.round((sweatL * 826) / 50) * 50);
  assert.equal(day('2026-12-21').sodium.max, 2400);
});

test('creatine does not add a made-up water allowance', () => {
  const a = computeTargets(me, { activity: { week, day: { sessions: [] } } }).water.target;
  const b = computeTargets(me, { creatinePerDay: 7.5, activity: { week, day: { sessions: [] } } }).water.target;
  assert.equal(a, b);
});

test('long endurance days get the carb floor for endurance', () => {
  const ride: TrainingWeek = { ...emptyWeek(5000), days: [[{ activity: 'cycleModerate', minutes: 180 }], [], [], [], [], [], []] };
  const t = computeTargets({ ...me, goal: 'lose' }, { activity: { week: ride, day: { sessions: ride.days[0] } } });
  assert.ok(t.carbs.target! >= 6 * 75);
});

test('training-only supplements count on training days, and a tick flips the default', () => {
  const salts: Supplement = { id: 'e', name: 'Electrolytes', perDose: { sodium: 500 }, dosesPerDay: 1, active: true, when: 'training' };
  const d3: Supplement = { id: 'd', name: 'D3', perDose: { vitD: 10 }, dosesPerDay: 1, active: true };
  assert.equal(supplementTaken(salts, [], true), true);
  assert.equal(supplementTaken(salts, [], false), false);
  assert.equal(supplementTaken(salts, ['e'], false), true);
  assert.equal(supplementTaken(d3, [], false), true);
  assert.equal(supplementTaken(d3, ['d'], true), false);
  assert.equal(computeDayTotals([], [salts, d3], [], [], false).total.sodium, undefined);
  assert.equal(computeDayTotals([], [salts, d3], [], [], true).total.sodium, 500);
});

test('the personal adjustment moves every day', () => {
  const flat = { ...me, goal: 'maintain' as const };
  const less = computeTargets({ ...flat, calorieAdjust: -300 }, { activity: { week, day: { sessions: [] } } });
  assert.equal(less.energy.target, computeTargets(flat, { activity: { week, day: { sessions: [] } } }).energy.target! - 300);
  assert.match(less.energy.why!.join(' '), /your own adjustment/);
  const e = energyTarget(withWeek({ ...me, calorieAdjust: -300 }, week), { week });
  assert.equal(e.range!.low, energyTarget(withWeek(me, week), { week }).range!.low - 300);
});
