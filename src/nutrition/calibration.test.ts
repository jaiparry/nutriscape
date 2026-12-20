import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calibrate, ENERGY_PER_KG, weightTrend } from './calibration.ts';
import { shiftDate } from './totals.ts';

const today = '2026-12-20';
// Hypothetical data for testing: 28 days, 2,500 kcal logged daily.
const days = Array.from({ length: 28 }, (_, i) => shiftDate(today, -27 + i));
const intake = Object.fromEntries(days.map((d) => [d, 2500]));

test('energy per kg of weight change uses Pietrobelli 2002 midpoints by sex', () => {
  assert.equal(ENERGY_PER_KG.male, Math.round((22.8 * 1000) / 4.184)); // ≈ 5,449
  assert.equal(ENERGY_PER_KG.female, Math.round((31.15 * 1000) / 4.184)); // ≈ 7,445
});

test('least-squares trend recovers a known slope', () => {
  const t = weightTrend([0, 7, 14, 21].map((day) => ({ day, kg: 80 + day * 0.05 })));
  assert.ok(Math.abs(t.slope - 0.05) < 1e-9);
  assert.ok(Math.abs(t.end - 81.05) < 1e-9);
});

test('stable weight: maintenance equals average intake', () => {
  const w = Object.fromEntries([0, 7, 14, 21, 27].map((i) => [days[i], 80]));
  const c = calibrate(w, intake, 'male', today);
  assert.ok(c.ok);
  if (c.ok) assert.equal(Math.round(c.maintenance), 2500);
});

test('gaining 0.25 kg a week: maintenance = intake − slope × energy per kg', () => {
  const w = Object.fromEntries([0, 7, 14, 21, 27].map((i) => [days[i], 80 + (i * 0.25) / 7]));
  const c = calibrate(w, intake, 'male', today);
  assert.ok(c.ok);
  if (c.ok) assert.equal(Math.round(c.maintenance), Math.round(2500 - (0.25 / 7) * ENERGY_PER_KG.male));
});

test('refuses too few weigh-ins, too short a span, or patchy logging', () => {
  assert.equal(calibrate({ [days[0]]: 80, [days[27]]: 80 }, intake, 'male', today).ok, false);
  const short = Object.fromEntries([14, 18, 22, 27].map((i) => [days[i], 80]));
  const s = calibrate(short, intake, 'male', today);
  assert.equal(s.ok, false);
  if (!s.ok) assert.match(s.reason, /21 days/);
  const w = Object.fromEntries([0, 7, 14, 21, 27].map((i) => [days[i], 80]));
  const patchy = Object.fromEntries(days.filter((_, i) => i % 2 === 0).map((d) => [d, 2500]));
  const p = calibrate(w, patchy, 'male', today);
  assert.equal(p.ok, false);
  if (!p.ok) assert.match(p.reason, /80%/);
});
