import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayEnergy, emptyWeek, isTrainingDay, sessionKcal, weekdayIndex, weekSummary, withWeek, type Session, type TrainingWeek } from './activity.ts';
import { bmr, computeTargets, energyTarget, type Profile } from './targets.ts';
import { computeDayTotals, supplementTaken, type Supplement } from './totals.ts';

const me: Profile = {
  sex: 'male', age: 19, heightCm: 178, weightKg: 75, activity: 'moderate', goal: 'gain', training: 'none', trainingHoursPerWeek: 0,
  sun: 'some', diet: 'omnivore', smoker: false, lifeStage: 'none',
};
const gym: Session = { kind: 'gym', minutes: 75, intensity: 'moderate' };
const bjj: Session = { kind: 'martial', minutes: 90, intensity: 'hard' };
// Gym Sat, Sun, Tue, Thu; rest Mon, Wed, Fri; martial arts Wednesday.
const week: TrainingWeek = { dailyLife: 'mixed', days: [[], [gym], [bjj], [gym], [], [gym], [gym]] };

test('weekday index starts on Monday', () => {
  assert.equal(weekdayIndex('2026-12-21'), 0); // Monday
  assert.equal(weekdayIndex('2026-12-27'), 6); // Sunday
});

test('session calories use MET above resting', () => {
  assert.equal(Math.round(sessionKcal(gym, 75)), 248); // (4 − 1.35) × 75 × 1.25: only what's above daily life
  assert.ok(sessionKcal(bjj, 75) < 700); // a hard 90-min class, breaks included
  assert.ok(sessionKcal(bjj, 75) > sessionKcal(gym, 75));
});

test('week summary sets training type and hours, ignoring walks', () => {
  const s = weekSummary(week);
  assert.equal(s.training, 'strength'); // 300 of 390 min
  assert.equal(s.hours, 6.5);
  assert.equal(s.trainingDays, 5);
  const walks: TrainingWeek = { dailyLife: 'desk', days: [[{ kind: 'walk', minutes: 60, intensity: 'easy' }], [], [], [], [], [], []] };
  assert.equal(weekSummary(walks).training, 'none');
  assert.equal(isTrainingDay(walks.days[0]), false);
  assert.equal(withWeek(me, week).trainingHoursPerWeek, 6.5);
});

test('typed steps replace the usual estimate, minus steps taken during a run', () => {
  const rest = bmr(me);
  const usual = dayEnergy(rest, 75, 'mixed', []);
  assert.equal(usual.lifeSteps, 8000);
  const lazy = dayEnergy(rest, 75, 'mixed', [], 3000);
  const busy = dayEnergy(rest, 75, 'mixed', [], 15000);
  assert.ok(busy.life - lazy.life > 400 && busy.life - lazy.life < 500); // 12,000 steps ≈ 450 kcal at 75 kg
  const run = dayEnergy(rest, 75, 'mixed', [{ kind: 'run', minutes: 30, intensity: 'moderate' }], 12000);
  assert.equal(run.lifeSteps, 12000 - 4800);
});

const day = (date: string, steps?: number) => computeTargets(me, { activity: { week, day: { sessions: week.days[weekdayIndex(date)], steps } } });

test('training days get more calories, carbs and water; protein and micronutrients do not change', () => {
  const monRest = day('2026-12-21');
  const tueGym = day('2026-12-22');
  const wedBjj = day('2026-12-23');
  assert.ok(Math.abs(tueGym.energy.target! - monRest.energy.target! - 248) <= 1); // surplus is the same 250 on both days
  assert.ok(wedBjj.energy.target! > tueGym.energy.target!);
  assert.ok(tueGym.carbs.target! > monRest.carbs.target!);
  assert.ok(tueGym.water.target! > monRest.water.target!);
  assert.equal(tueGym.protein.target, monRest.protein.target);
  for (const id of ['vitD', 'iron', 'zinc', 'magnesium', 'vitB12', 'fibre']) assert.deepEqual(tueGym[id].target, monRest[id].target, id);
  assert.match(monRest.energy.why!.join(' '), /Rest day/);
});

test('the average day sits between the lightest and hardest days', () => {
  const e = energyTarget(withWeek(me, week), { week });
  assert.ok(e.range!.low < e.tdee && e.tdee < e.range!.high);
  const avg = computeTargets(me, { activity: { week } });
  assert.ok(avg.energy.target! > day('2026-12-21').energy.target! && avg.energy.target! < day('2026-12-23').energy.target!);
});

test('a hard 90-minute session raises the day’s sodium limit; a rest day does not', () => {
  assert.ok(day('2026-12-23').sodium.max! > 2400);
  assert.equal(day('2026-12-21').sodium.max, 2400);
});

test('long endurance days get the carb floor for endurance', () => {
  const ride: TrainingWeek = { ...emptyWeek('desk'), days: [[{ kind: 'cycle', minutes: 180, intensity: 'moderate' }], [], [], [], [], [], []] };
  const small = { ...me, goal: 'lose' as const };
  const t = computeTargets(small, { activity: { week: ride, day: { sessions: ride.days[0] } } });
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

test('muscle-gain surplus is capped at 250 kcal, and the personal adjustment moves every day', () => {
  const maintain = computeTargets({ ...me, goal: 'maintain' }, { activity: { week, day: { sessions: [bjj] } } }).energy.target!;
  const gain = computeTargets(me, { activity: { week, day: { sessions: [bjj] } } }).energy.target!;
  assert.equal(gain - maintain, 250);
  const flat = { ...me, goal: 'maintain' as const };
  const less = computeTargets({ ...flat, calorieAdjust: -300 }, { activity: { week, day: { sessions: [] } } });
  assert.equal(less.energy.target, computeTargets(flat, { activity: { week, day: { sessions: [] } } }).energy.target! - 300);
  assert.match(less.energy.why!.join(' '), /your own adjustment/);
  const e = energyTarget(withWeek({ ...me, calorieAdjust: -300 }, week), { week });
  assert.equal(e.range!.low, energyTarget(withWeek(me, week), { week }).range!.low - 300);
});
