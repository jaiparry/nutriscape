/**
 * Real maintenance from your own data (the energy-balance method):
 *   maintenance = average logged intake − (weight trend in kg/day × energy per kg of weight change)
 *
 * Sources:
 *  - Energy per kg of weight change differs by sex: about 21.8–23.8 MJ/kg in men and
 *    30.1–32.2 MJ/kg in women (Pietrobelli et al. 2002, Int J Obes, measured by neutron
 *    activation). Midpoints: men 22.8 MJ ≈ 5,450 kcal/kg; women 31.15 MJ ≈ 7,445 kcal/kg.
 *    The common 7,700 kcal/kg figure only fits people with a lot of body fat (Hall 2007).
 *  - Over about two weeks, weight changes are mostly water and lean tissue at only about
 *    2,380 kcal/kg (Bhutani et al. 2017), so a window shorter than 3 weeks would be misread.
 *
 * App rules (not from a study, chosen to keep the estimate stable): weigh-ins must span at
 * least 21 days, with at least 4 weigh-ins, and food must be logged on at least 80% of the
 * days in that span. The most recent 28 days are used.
 */
import type { Sex } from './targets.ts';
import { datesBetween, shiftDate } from './totals.ts';

const KCAL_PER_MJ = 1000 / 4.184;
/** kcal per kg of body-weight change, by sex (Pietrobelli 2002 midpoints). */
export const ENERGY_PER_KG: Record<Sex, number> = {
  male: Math.round(22.8 * KCAL_PER_MJ),
  female: Math.round(31.15 * KCAL_PER_MJ),
};

export const MIN_SPAN_DAYS = 21;
export const WINDOW_DAYS = 28;
export const MIN_WEIGHINS = 4;
export const MIN_LOGGED_SHARE = 0.8;

export type Calibration =
  | { ok: true; maintenance: number; avgIntake: number; slopeKgPerWeek: number; trendKg: number; days: number; loggedDays: number; weighIns: number; perKg: number; from: string; to: string }
  | { ok: false; reason: string; weighIns: number; spanDays: number; loggedShare: number };

/** Least-squares slope (kg per day) and the fitted weight on the last day. */
export function weightTrend(points: { day: number; kg: number }[]): { slope: number; end: number } {
  const n = points.length;
  const mx = points.reduce((a, p) => a + p.day, 0) / n;
  const my = points.reduce((a, p) => a + p.kg, 0) / n;
  let sxy = 0, sxx = 0;
  for (const p of points) { sxy += (p.day - mx) * (p.kg - my); sxx += (p.day - mx) ** 2; }
  const slope = sxx ? sxy / sxx : 0;
  const last = Math.max(...points.map((p) => p.day));
  return { slope, end: my + slope * (last - mx) };
}

/**
 * @param weights date → kg
 * @param intake date → kcal logged (only days with at least one entry)
 */
export function calibrate(weights: Record<string, number>, intake: Record<string, number>, sex: Sex, today: string): Calibration {
  const start = shiftDate(today, -(WINDOW_DAYS - 1));
  const dates = Object.keys(weights).filter((d) => d >= start && d <= today).sort();
  const spanDays = dates.length ? datesBetween(dates[0], dates[dates.length - 1]).length : 0;
  const span = dates.length ? datesBetween(dates[0], dates[dates.length - 1]) : [];
  const logged = span.filter((d) => (intake[d] ?? 0) > 0);
  const loggedShare = span.length ? logged.length / span.length : 0;
  const fail = (reason: string): Calibration => ({ ok: false, reason, weighIns: dates.length, spanDays, loggedShare });
  if (dates.length < MIN_WEIGHINS) return fail(`Needs at least ${MIN_WEIGHINS} weigh-ins in the last ${WINDOW_DAYS} days (you have ${dates.length}).`);
  if (spanDays < MIN_SPAN_DAYS) return fail(`Needs weigh-ins spread over at least ${MIN_SPAN_DAYS} days (yours cover ${spanDays}). Shorter changes are mostly water, so they'd mislead it.`);
  if (loggedShare < MIN_LOGGED_SHARE) return fail(`Needs food logged on at least ${Math.round(MIN_LOGGED_SHARE * 100)}% of days between your first and last weigh-in (you've logged ${Math.round(loggedShare * 100)}%).`);
  const points = dates.map((d) => ({ day: datesBetween(dates[0], d).length - 1, kg: weights[d] }));
  const { slope, end } = weightTrend(points);
  const avgIntake = logged.reduce((a, d) => a + intake[d], 0) / logged.length;
  const perKg = ENERGY_PER_KG[sex];
  return {
    ok: true,
    maintenance: avgIntake - slope * perKg,
    avgIntake,
    slopeKgPerWeek: slope * 7,
    trendKg: end,
    days: spanDays,
    loggedDays: logged.length,
    weighIns: dates.length,
    perKg,
    from: dates[0],
    to: dates[dates.length - 1],
  };
}
