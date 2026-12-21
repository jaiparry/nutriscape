/**
 * Personal daily targets for every nutrient.
 *
 * Source priority (decided once, applied everywhere):
 *  1. UK Dietary Reference Values (COMA 1991, updated by SACN: vitamin D 2016,
 *     carbohydrate/fibre/sugars 2015, saturated fat 2019, salt 2003, energy 2011).
 *     RNI is the target, LRNI the minimum.
 *  2. EFSA (European Food Safety Authority) where the UK sets no figure or only
 *     a vague "safe intake" (vitamin E, K, pantothenic acid, biotin, choline,
 *     manganese, water) and for total-diet upper limits.
 *  3. NHS / UK Expert Group on Vitamins and Minerals (EVM) for supplement upper
 *     levels. These apply to supplements only, never to food.
 *  4. WHO/FAO/UNU 2007 for amino acids (mg per kg body weight).
 *  5. Sports nutrition consensus (ISSN / ACSM) for protein when training.
 *
 * Kinds of target:
 *  reach  – aim to get at least to `target`; `min` marks the deficiency line.
 *  range  – aim to land near `target`, between `min` and `max` (calories, carbs).
 *  limit  – stay under `max` (salt, saturated fat, free sugars, caffeine…).
 *  info   – tracked and explained, no target (e.g. cholesterol, non-essential amino acids).
 */

import { ENERGY_PER_KG } from './calibration.ts';
import { BASE_PAL, BASE_STEPS, SWEAT_SODIUM_MG_PER_L, activityOf, dayEnergy, type DayEnergy, type Session, sessionKcal, sessionLabel, type TrainingWeek, withWeek } from './activity.ts';

export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'very' | 'athlete';
export type Goal = 'lose' | 'maintain' | 'gain';
export type Training = 'none' | 'strength' | 'endurance' | 'mixed';
export type SunExposure = 'low' | 'some' | 'lots';
export type Diet = 'omnivore' | 'pescatarian' | 'vegetarian' | 'vegan';
export type LifeStage = 'none' | 'pregnant1' | 'pregnant2' | 'pregnant3' | 'breastfeeding';

export interface Profile {
  name?: string;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: Activity;
  goal: Goal;
  training: Training;
  trainingHoursPerWeek: number;
  sun: SunExposure;
  diet: Diet;
  smoker: boolean;
  lifeStage: LifeStage;
  /** Optional: waist at belly-button height. Tells fat from muscle far better than BMI. */
  waistCm?: number;
  /** Optional: from a scan, calipers or a smart scale (least reliable). */
  bodyFatPct?: number;
  /** kcal added to (or taken off) maintenance, from how your weight actually responds. */
  calorieAdjust?: number;
}

export type TargetKind = 'reach' | 'range' | 'limit' | 'info';

export interface Target {
  kind: TargetKind;
  min?: number;
  target?: number;
  /** Upper limit for food + supplements combined. */
  max?: number;
  /** Upper limit for supplements alone (food is not counted against it). */
  supplementMax?: number;
  /** Other nutrient ids whose amounts are added before comparing (e.g. methionine + cysteine). */
  combinedWith?: string[];
  source: string;
  /** Profile-specific explanation, e.g. why the number is higher than usual. */
  why?: string[];
}

/**
 * Physical activity levels measured by doubly labelled water in UK-relevant adults
 * (SACN 2011 Dietary Reference Values for Energy, Table 7, trimmed data):
 * 10th centile 1.40, 25th 1.49, median 1.63, 75th 1.78, 90th 1.96.
 */
export const ACTIVITY_PAL: Record<Activity, number> = {
  sedentary: 1.4,
  light: 1.49,
  moderate: 1.63,
  very: 1.78,
  athlete: 1.96,
};
const PAL_CENTILE: Record<Activity, string> = { sedentary: '10th', light: '25th', moderate: 'middle (50th)', very: '75th', athlete: '90th' };

export const ACTIVITY_LABEL: Record<Activity, { title: string; detail: string }> = {
  sedentary: { title: 'Mostly sitting', detail: 'Desk job, little walking, no regular exercise' },
  light: { title: 'Lightly active', detail: 'On your feet some of the day, or exercise 1–2× a week' },
  moderate: { title: 'Active', detail: 'Exercise 3–5× a week, or an active job' },
  very: { title: 'Very active', detail: 'Hard training most days, or a physical job' },
  athlete: { title: 'Athlete', detail: 'Training twice a day, or very heavy manual work' },
};

/**
 * Henry (2005) resting energy equations, as adopted by SACN 2011 (Table 18) for the UK.
 * kcal/day = a × weight (kg) + b × height (m) + c.
 */
const HENRY: Record<Sex, [maxAge: number, a: number, b: number, c: number][]> = {
  male: [[18, 15.6, 266, 299], [30, 14.4, 313, 113], [60, 11.4, 541, -137], [Infinity, 11.4, 541, -256]],
  female: [[18, 9.4, 249, 462], [30, 10.4, 615, -282], [60, 8.18, 502, -11.6], [Infinity, 8.52, 421, 10.7]],
};
export function bmr(p: Pick<Profile, 'sex' | 'weightKg' | 'heightCm' | 'age'>): number {
  const [, a, b, c] = HENRY[p.sex].find(([max]) => p.age < max)!;
  return a * p.weightKg + b * (p.heightCm / 100) + c;
}
export function henryBand(age: number): string {
  return age < 18 ? '10–17' : age < 30 ? '18–29' : age < 60 ? '30–59' : '60+';
}

export function bmi(p: Pick<Profile, 'weightKg' | 'heightCm'>): number {
  const m = p.heightCm / 100;
  return p.weightKg / (m * m);
}

/**
 * The weight used for per-kg requirements (protein, amino acids).
 * For BMI over 30, scaling by total weight overshoots because fat tissue needs
 * little protein, so we use the weight at a BMI of 27 plus a quarter of the excess.
 */
export type FatLevel = 'high' | 'normal' | 'unknown';

/**
 * Is a lot of the person's weight body fat? BMI alone can't tell muscle from fat, so
 * waist-to-height (NICE) or body fat % are used when given. Without them, a BMI over 30
 * in someone who strength-trains regularly is treated as unknown rather than as fat.
 */
export function bodyFat(p: Pick<Profile, 'weightKg' | 'heightCm' | 'sex' | 'training' | 'trainingHoursPerWeek' | 'waistCm' | 'bodyFatPct'>): { level: FatLevel; basis: string } {
  if (p.bodyFatPct && p.bodyFatPct > 2 && p.bodyFatPct < 70) {
    // Only accepted from a DXA scan (smart scales and calipers disagree with DXA too much for one person:
    // Frija-Masson 2021, Merrigan 2022). Obesity by DXA matched to health risk: 30% men, 42% women (JCEM 2025).
    const high = p.bodyFatPct >= (p.sex === 'female' ? 42 : 30);
    return { level: high ? 'high' : 'normal', basis: `body fat of ${p.bodyFatPct}%` };
  }
  if (p.waistCm && p.waistCm > 40 && p.waistCm < 250) {
    const ratio = p.waistCm / p.heightCm;
    return { level: ratio >= 0.6 ? 'high' : 'normal', basis: `waist of ${Math.round(p.waistCm)} cm (${ratio.toFixed(2)} × your height)` };
  }
  const b = bmi(p);
  if (b < 30) return { level: 'normal', basis: `BMI of ${b.toFixed(1)}` };
  // NICE NG246: below a BMI of 35, use waist-to-height alongside BMI, and interpret BMI with
  // caution in people with high muscle mass. At 35 and above, BMI alone is taken as enough.
  return { level: b < 35 ? 'unknown' : 'high', basis: `BMI of ${b.toFixed(1)}` };
}

export function referenceWeight(p: Pick<Profile, 'weightKg' | 'heightCm' | 'sex' | 'training' | 'trainingHoursPerWeek' | 'waistCm' | 'bodyFatPct'>): number {
  const b = bmi(p);
  // Only scale back when the extra weight is likely fat: muscle needs the protein.
  // Weijs 2024 (Curr Opin Clin Nutr Metab Care): in obesity, use body weight up to a maximum of a BMI of 30.
  if (b <= 30 || bodyFat(p).level !== 'high') return p.weightKg;
  const m = p.heightCm / 100;
  return 30 * m * m;
}

/** Your training week, and optionally one day's sessions and steps. Without a day, targets are for your average day. */
export interface ActivityContext {
  week: TrainingWeek;
  day?: { sessions: Session[]; steps?: number };
}

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');

export interface EnergyResult {
  target: number;
  tdee: number;
  bmr: number;
  why: string[];
  /** Set when a specific day was asked for. */
  day?: DayEnergy;
  /** With a training week: maintenance on your lightest and heaviest usual days. */
  range?: { low: number; high: number };
  /** Average daily sweat over your usual week, in ml. */
  avgSweatMl?: number;
}

export function energyTarget(p: Profile, act?: ActivityContext): EnergyResult {
  const rest = bmr(p);
  const restWhy = `Resting needs ${fmt(rest)} kcal: the Henry equation for ${p.sex === 'male' ? 'men' : 'women'} aged ${henryBand(p.age)} (used by SACN for the UK), from your ${+p.weightKg.toFixed(1)} kg and ${Math.round(p.heightCm)} cm.`;
  let tdee: number;
  let why: string[];
  let day: DayEnergy | undefined;
  let range: EnergyResult['range'];
  let avgSweatMl: number | undefined;
  const dayTotal = (d: DayEnergy) => d.base + d.stepsKcal + d.training;
  if (!act) {
    const pal = ACTIVITY_PAL[p.activity];
    tdee = rest * pal;
    why = [restWhy, `× ${pal}, the ${PAL_CENTILE[p.activity]} centile of measured UK activity levels (SACN 2011), = ${fmt(tdee)} kcal to maintain. Set up your training week for a day-by-day figure.`];
  } else {
    const days = act.week.days.map((ss) => dayEnergy(rest, p.weightKg, act.week.usualSteps, ss));
    const totals = days.map(dayTotal);
    range = { low: Math.round(Math.min(...totals)), high: Math.round(Math.max(...totals)) };
    avgSweatMl = days.reduce((a, d) => a + d.sweatMl, 0) / 7;
    if (act.day) {
      day = dayEnergy(rest, p.weightKg, act.week.usualSteps, act.day.sessions, act.day.steps);
      tdee = dayTotal(day);
      why = [
        restWhy,
        `× ${BASE_PAL} for a day with little movement (the lowest 10% of activity levels measured in UK adults, SACN 2011) = ${fmt(day.base)} kcal. That covers about ${fmt(BASE_STEPS)} steps of ordinary moving around.`,
        day.extraSteps > 0
          ? `+${fmt(day.stepsKcal)} kcal for ${fmt(day.extraSteps)} steps beyond that (${day.measuredSteps ? 'from the steps you entered' : 'from your usual steps'}), walked at 100 steps a minute, which measures as 3 METs (CADENCE-Adults study).`
          : `No extra for steps: ${day.measuredSteps ? 'the steps you entered are' : 'your usual steps are'} within the ${fmt(BASE_STEPS)} already counted.`,
        day.sessions.length
          ? `Training: ${day.sessions.map((s) => `${sessionLabel(s)} (${activityOf(s).met} METs, Compendium code ${activityOf(s).code}) +${fmt(sessionKcal(s, p.weightKg, rest))} kcal`).join('; ')}. Each session counts only what it burns above the baseline you'd have burnt anyway in that time.`
          : 'Rest day: no training calories. Protein, vitamins and minerals stay the same: muscles rebuild on rest days.',
        `= ${fmt(tdee)} kcal to maintain on this day.`,
      ];
      if (day.measuredSteps && day.sessions.some((s) => activityOf(s).stepsPerMin)) {
        why.push('Steps taken during runs, walks and matches are taken off your step count, because the session already counts them.');
      }
    } else {
      tdee = totals.reduce((a, b) => a + b, 0) / 7;
      why = [restWhy, `Your usual week averages ${fmt(tdee)} kcal a day to maintain: ${fmt(range.low)} on your lightest day and ${fmt(range.high)} on your hardest. Each day's target follows that day's training and steps.`];
    }
  }
  why.push('Any equation can be out by a few hundred kcal for one person (SACN: daily activity alone varies by about ±15% between people). Your weight trend over 2–3 weeks is the real test; use Adjust calories to correct it.');
  const adjust = Math.round(p.calorieAdjust ?? 0);
  if (adjust) {
    tdee += adjust;
    if (range) range = { low: range.low + adjust, high: range.high + adjust };
    why.push(`${adjust > 0 ? '+' : '−'}${fmt(Math.abs(adjust))} kcal: your own adjustment, from how your weight has actually responded.`);
  }
  let target = tdee;
  const pregnantOrFeeding = p.lifeStage !== 'none';
  if (!pregnantOrFeeding) {
    if (p.goal === 'lose') {
      target = tdee - 600;
      why.push('−600 kcal to lose weight, the deficit the NHS weight-loss plan uses (about 0.5 kg a week).');
      if (target < rest) why.push(`This is below your resting needs (${fmt(rest)} kcal). Losing more slowly, or eating at your resting needs and moving more, is easier to keep up and holds on to more muscle.`);
    } else if (p.goal === 'gain') {
      const surplus = tdee * 0.1;
      target = tdee + surplus;
      why.push(`+10% (${fmt(surplus)} kcal) to build muscle: the low end of the 10–20% surplus in Iraki et al. 2019, aiming for 0.25–0.5% of body weight a week. A larger surplus mostly adds fat (Helms et al. 2023). If you gain faster than that, lower it.`);
    }
  }
  if (p.lifeStage === 'pregnant3') {
    target += 191;
    why.push('+191 kcal (0.8 MJ) for the third trimester of pregnancy (SACN 2011). No extra is advised earlier in pregnancy.');
  } else if (p.lifeStage === 'breastfeeding') {
    target += 330;
    why.push('+330 kcal while breastfeeding (SACN 2011).');
  }
  if (pregnantOrFeeding && p.goal !== 'maintain') {
    why.push('Weight-change goals are paused during pregnancy and breastfeeding: SACN advises against trying to lose weight then.');
  }
  return { target: Math.round(target), tdee: Math.round(tdee), bmr: Math.round(rest), why, day, range, avgSweatMl };
}

export function proteinPerKg(p: Profile): { target: number; why: string } {
  const trains = p.training !== 'none' && p.trainingHoursPerWeek >= 2;
  if (p.goal === 'lose' && trains) return { target: 2.0, why: 'Higher protein while in a calorie deficit protects muscle.' };
  if (p.training === 'strength' || p.training === 'mixed') {
    if (!trains) return { target: 1.2, why: 'Light resistance training.' };
    return p.goal === 'gain'
      ? { target: 1.8, why: 'Building muscle with resistance training (1.6–2.2 g/kg is the evidence-based range).' }
      : { target: 1.6, why: 'Maintaining and building muscle with resistance training.' };
  }
  if (p.training === 'endurance' && trains) return { target: 1.4, why: 'Recovery from endurance training.' };
  if (p.goal === 'lose') return { target: 1.2, why: 'Extra protein helps keep muscle and control hunger while losing weight.' };
  if (p.age >= 65) return { target: 1.1, why: 'Older adults need more protein to hold on to muscle.' };
  return { target: 0.9, why: 'A comfortable margin above the UK minimum of 0.75 g/kg.' };
}

const r1 = (x: number) => Math.round(x * 10) / 10;

type Band = 'teen' | 'adult' | 'older';
function band(age: number): Band {
  if (age < 19) return 'teen';
  if (age <= 50) return 'adult';
  return 'older';
}

/** UK RNI / LRNI lookup: [male, female] for each age band. */
function bySex<T>(p: Profile, male: T, female: T): T {
  return p.sex === 'male' ? male : female;
}

/** Things outside the profile that change targets. */
export interface TargetExtras {
  /** Grams of creatine a day from supplements that are switched on. */
  creatinePerDay?: number;
  /** Training week (and optionally one day). Without it, the single activity level is used. */
  activity?: ActivityContext;
}

export function computeTargets(p0: Profile, extras: TargetExtras = {}): Record<string, Target> {
  const t: Record<string, Target> = {};
  const act = extras.activity;
  const p = withWeek(p0, act?.week);
  const e = energyTarget(p, act);
  const kcal = e.target;
  const kg = referenceWeight(p);
  const fat = bodyFat(p);
  const b = band(p.age);
  const pregnant = p.lifeStage.startsWith('pregnant');
  const feeding = p.lifeStage === 'breastfeeding';
  const plantBased = p.diet === 'vegan' || p.diet === 'vegetarian';

  // ── Energy & macros ──
  // The on-target band follows the goal's own evidence:
  //  gain: 5% (Helms 2023, smallest surplus tested) to 20% (Iraki 2019, top of range) above maintenance
  //  lose: NHS safe rate of 0.5–1 kg a week × energy per kg of weight change by sex (Pietrobelli 2002)
  //  maintain: between the two, i.e. less of a deficit than 0.5 kg a week and less of a surplus than 5%
  const m = e.tdee;
  const goalActive = p.lifeStage === 'none';
  const perKgWeek = ENERGY_PER_KG[p.sex] / 7;
  const [bandLo, bandHi] = goalActive && p.goal === 'gain' ? [m * 1.05, m * 1.2]
    : goalActive && p.goal === 'lose' ? [m - perKgWeek, m - 0.5 * perKgWeek]
    : [kcal - 0.5 * perKgWeek, kcal * 1.05];
  e.why.push(goalActive && p.goal === 'gain'
    ? `On target between ${fmt(bandLo)} and ${fmt(bandHi)} kcal: 5% (the smallest surplus tested, Helms et al. 2023) to 20% (top of the range, Iraki et al. 2019) above maintenance.`
    : goalActive && p.goal === 'lose'
      ? `On target between ${fmt(bandLo)} and ${fmt(bandHi)} kcal: the NHS safe rate of losing 0.5–1 kg a week, at about ${fmt(ENERGY_PER_KG[p.sex])} kcal per kg of weight change for ${p.sex === 'male' ? 'men' : 'women'} (Pietrobelli et al. 2002).`
      : `On target between ${fmt(bandLo)} and ${fmt(bandHi)} kcal. Below that is a deficit big enough to lose 0.5 kg a week (the NHS's lower rate, at about ${fmt(ENERGY_PER_KG[p.sex])} kcal per kg for ${p.sex === 'male' ? 'men' : 'women'}, Pietrobelli et al. 2002); above it is a 5% surplus, the smallest shown to change body composition (Helms et al. 2023). Food labels can legally be about 20% out (UK/EU tolerance guidance), so judge by your weekly average.`);
  t.energy = { kind: 'range', target: kcal, min: Math.round(bandLo), max: Math.round(bandHi), source: act ? 'Henry equations (SACN 2011); activities from the 2024 Adult Compendium of Physical Activities' : 'Henry equations × measured activity levels (SACN 2011)', why: e.why };

  const ppk = proteinPerKg(p);
  let protein = ppk.target * kg;
  const proteinWhy = [`${ppk.target} g per kg${kg !== p.weightKg ? ` of an adjusted weight (${Math.round(kg)} kg), because your ${fat.basis} suggests much of your weight is fat, which doesn’t need protein` : ''}. ${ppk.why}`];
  if (fat.level === 'unknown') proteinWhy.push(`Based on your full weight, because a ${fat.basis} could be muscle, which needs protein. Add your waist size in your profile for a more accurate target.`);
  if (pregnant) { protein += 6; proteinWhy.push('+6 g in pregnancy (UK RNI).'); }
  if (feeding) { protein += 11; proteinWhy.push('+11 g while breastfeeding (UK RNI).'); }
  t.protein = { kind: 'reach', target: Math.round(protein), min: Math.round(0.75 * kg + (pregnant ? 6 : feeding ? 11 : 0)), source: 'UK RNI 0.75 g/kg minimum; ISSN for training', why: proteinWhy };

  // Carbs: SACN 2015 population average of about 50% of energy, within EFSA's 45–60%.
  // Fat: what's left, kept within EFSA's 20–35% (the UK also caps total fat at 35%).
  // Protein comes first because it's set per kg (above).
  const pct = (x: number) => Math.round((x / kcal) * 100);
  let carbKcal = kcal * 0.5;
  let fatKcal = kcal - protein * 4 - carbKcal;
  const carbWhy = ['About 50% of your calories: the UK reference value (SACN 2015). Fat takes what is left after protein and carbs.'];
  if (fatKcal < kcal * 0.2) {
    fatKcal = kcal * 0.2;
    carbKcal = kcal - protein * 4 - fatKcal;
    carbWhy.push(`Lowered to ${pct(carbKcal)}% so fat stays at the 20% minimum (EFSA), because your protein is high.`);
  } else if (fatKcal > kcal * 0.35) {
    fatKcal = kcal * 0.35;
    carbKcal = kcal - protein * 4 - fatKcal;
    carbWhy.push(`Raised to ${pct(carbKcal)}% so fat stays under the 35% maximum (UK and EFSA).`);
  }
  // ACSM/Thomas et al. 2016: 5–7 g/kg on days of about an hour of exercise, 6–10 g/kg for 1–3 h of endurance work.
  const dayEndurance = e.day?.enduranceMinutes ?? 0;
  const perKgFloor = e.day ? (dayEndurance >= 150 ? 6 : dayEndurance >= 60 ? 5 : 0) : (p.training === 'endurance' && p.trainingHoursPerWeek >= 5 ? 5 : 0);
  const enduranceFloor = perKgFloor * p.weightKg;
  if (enduranceFloor * 4 > carbKcal) {
    carbKcal = enduranceFloor * 4;
    fatKcal = Math.max(kcal - protein * 4 - carbKcal, kcal * 0.2);
    carbWhy.push(`Raised to ${perKgFloor} g per kg to fuel ${e.day ? 'this day’s' : 'your'} endurance training (ACSM 2016).`);
  }
  if (e.day && e.day.training > 0) carbWhy.push('Higher on training days because your calories are higher.');
  const carbTarget = Math.max(carbKcal / 4, 130);
  const fatTarget = fatKcal / 9;
  t.fat = { kind: 'range', target: Math.round(fatTarget), min: Math.round((kcal * 0.2) / 9), max: Math.round((kcal * 0.35) / 9), source: 'EFSA 2010: 20–35% of energy; UK: no more than 35%',
    why: [`${pct(fatKcal)}% of your calories: what's left after protein and carbs, kept between EFSA's 20% minimum (for fat-soluble vitamins and essential fats) and the 35% maximum.`] };
  t.carbs = { kind: 'range', target: Math.round(carbTarget), min: Math.round(Math.max((kcal * 0.45) / 4, 130)), max: Math.round(Math.max((kcal * 0.6) / 4, carbTarget)),
    source: 'SACN 2015 (~50% of energy); EFSA 45–60%; 130 g minimum for the brain (IOM 2005)', why: carbWhy };

  t.fibre = { kind: 'reach', target: 30, min: 20, source: 'SACN 2015: 30 g/day for adults', why: p.age < 17 ? ['Teens aged 16 are advised 25 g; 30 g is a fine target too.'] : undefined };
  t.sugars = { kind: 'info', source: 'No UK limit on total sugars (naturally present sugars are fine)' };
  t.freeSugars = { kind: 'limit', max: Math.round((kcal * 0.05) / 4), source: 'SACN 2015: under 5% of energy' };

  // ── Fats ──
  t.satFat = { kind: 'limit', max: Math.round((kcal * 0.1) / 9), source: 'SACN 2019: no more than 10% of energy' };
  t.transFat = { kind: 'limit', max: r1((kcal * 0.02) / 9), source: 'UK: no more than 2% of energy' };
  t.monoFat = { kind: 'info', target: Math.round((kcal * 0.12) / 9), source: 'COMA: about 12% of energy' };
  t.polyFat = { kind: 'info', target: Math.round((kcal * 0.065) / 9), source: 'COMA: about 6.5% of energy' };
  t.omega3ALA = { kind: 'reach', target: bySex(p, 1.6, 1.1), min: r1((kcal * 0.002) / 9), source: 'COMA minimum 0.2% of energy; target from IOM AI' };
  t.omega3EPADHA = { kind: 'reach', target: 0.45, min: 0.2, source: 'SACN 2004: 0.45 g/day (two portions of fish a week, one oily)', why: plantBased ? ['Plant diets contain almost no EPA/DHA. An algae-oil supplement is the reliable source.'] : undefined };
  t.omega6LA = { kind: 'reach', target: Math.round((kcal * 0.04) / 9), min: r1((kcal * 0.01) / 9), source: 'COMA minimum 1% of energy; EFSA AI 4%' };
  t.cholesterol = { kind: 'info', source: 'No UK limit: saturated fat affects blood cholesterol far more' };

  // ── Vitamins ──
  t.vitA = {
    kind: 'reach',
    target: bySex(p, 700, 600) + (pregnant ? 100 : 0) + (feeding ? 350 : 0),
    min: bySex(p, 300, 250),
    supplementMax: 1500,
    source: 'UK RNI/LRNI; NHS: no more than 1.5 mg retinol a day from food and supplements',
    why: pregnant ? ['Avoid liver, liver products and vitamin A (retinol) supplements during pregnancy.'] : undefined,
  };
  // Retinol carries the real upper limit (beta-carotene does not).
  t.retinol = { kind: 'limit', max: 1500, source: 'NHS: 1.5 mg/day retinol, food + supplements' };

  const vitDWhy = [
    'From October to March the UK sun is too weak to make vitamin D in your skin, so food and a 10 µg supplement are what count.',
  ];
  if (p.sun === 'low') vitDWhy.push('With little time outdoors, a 10 µg supplement all year round is advised.');
  if (p.sun === 'lots') vitDWhy.push('With plenty of sun from April to September, your skin likely covers much of your needs in summer.');
  let vitD = 10;
  if (fat.level === 'high') {
    vitD = 20;
    vitDWhy.push(`Raised to 20 µg because of your ${fat.basis}: body fat stores vitamin D away from the blood, so the same dose raises blood levels less. This is based on research, not an official UK figure (NHS advice is 10 µg for everyone).`);
  } else if (fat.level === 'unknown') {
    vitDWhy.push(`A ${fat.basis} could be muscle or fat. If it’s mostly fat you may need more vitamin D: add your waist size in your profile and the app will tell.`);
  }
  t.vitD = { kind: 'reach', target: vitD, max: 100, source: 'SACN 2016 RNI; NHS upper level 100 µg', why: vitDWhy };

  t.vitE = { kind: 'reach', target: bySex(p, 13, 11), min: bySex(p, 4, 3), max: 300, supplementMax: 540, source: 'EFSA AI; UK safe intake as minimum; EFSA UL 300 mg' };
  t.vitK = { kind: 'reach', target: Math.round(1 * p.weightKg), supplementMax: 1000, source: 'UK safe intake: 1 µg per kg body weight', why: ['No upper limit: no harm has been seen from vitamin K in food.'] };

  const vitCWhy: string[] = [];
  let vitC = 40;
  if (pregnant && p.lifeStage === 'pregnant3') vitC += 10;
  if (feeding) vitC += 30;
  if (p.smoker) { vitC += 35; vitCWhy.push('+35 mg because smoking uses up vitamin C faster (IOM).'); }
  t.vitC = { kind: 'reach', target: vitC, min: 10, supplementMax: 1000, source: 'UK RNI 40 mg; NHS supplement limit 1,000 mg', why: vitCWhy.length ? vitCWhy : undefined };

  t.thiamin = { kind: 'reach', target: r1(Math.max(0.4 * kcal / 1000, bySex(p, 0.9, 0.8)) + (p.lifeStage === 'pregnant3' ? 0.1 : 0) + (feeding ? 0.2 : 0)), min: r1(0.23 * kcal / 1000), supplementMax: 100, source: 'UK RNI 0.4 mg per 1,000 kcal', why: ['Scales with how much energy you eat.'] };
  t.riboflavin = { kind: 'reach', target: r1(bySex(p, 1.3, 1.1) + (pregnant ? 0.3 : 0) + (feeding ? 0.5 : 0)), min: 0.8, supplementMax: 40, source: 'UK RNI / LRNI' };
  t.niacin = { kind: 'reach', target: Math.round(Math.max(6.6 * kcal / 1000, bySex(p, 17, 13) * 0.85) + (feeding ? 2 : 0)), min: Math.round(4.4 * kcal / 1000), supplementMax: 17, source: 'UK RNI 6.6 mg per 1,000 kcal; NHS limit 17 mg nicotinic acid supplements', why: ['Scales with how much energy you eat.'] };
  t.pantothenic = { kind: 'reach', target: 5, min: 3, supplementMax: 200, source: 'EFSA AI 5 mg; UK safe intake 3–7 mg' };
  t.vitB6 = { kind: 'reach', target: r1(Math.max(0.015 * protein, bySex(p, 1.4, 1.2))), min: r1(Math.max(0.011 * 0.75 * kg, 0.6)), supplementMax: 10, source: 'UK RNI 15 µg per g protein; NHS limit 10 mg supplements', why: ['Scales with your protein intake because B6 is used to process amino acids.'] };
  t.biotin = { kind: 'reach', target: 40 + (feeding ? 5 : 0), min: 10, supplementMax: 900, source: 'EFSA AI 40 µg; UK safe intake 10–200 µg' };
  const folateWhy = pregnant || p.sex === 'female'
    ? ['If you could become pregnant, the NHS advises a 400 µg folic acid supplement daily on top of food.']
    : undefined;
  t.folate = { kind: 'reach', target: 200 + (pregnant ? 100 : 0) + (feeding ? 60 : 0), min: 100, supplementMax: 1000, source: 'UK RNI / LRNI; NHS limit 1 mg folic acid supplements', why: folateWhy };
  t.vitB12 = { kind: 'reach', target: r1(1.5 + (feeding ? 0.5 : 0)), min: 1.0, source: 'UK RNI / LRNI', why: [
    'No upper limit: large doses are poorly absorbed and no harm has been found.',
    ...(p.age >= 50 ? ['Over 50, stomach changes make B12 from food harder to absorb; fortified foods or a supplement are absorbed well (IOM).'] : []),
    ...(p.diet === 'vegan' ? ['As a vegan you need fortified foods or a B12 supplement; plants don’t provide it.'] : []),
  ] };
  t.choline = { kind: 'reach', target: 400 + (pregnant ? 80 : 0) + (feeding ? 120 : 0), max: 3500, source: 'EFSA AI 400 mg; US UL 3.5 g' };

  // ── Minerals ──
  t.calcium = { kind: 'reach', target: (b === 'teen' ? bySex(p, 1000, 800) : 700) + (feeding ? 550 : 0), min: b === 'teen' ? bySex(p, 480, 450) : 400, max: 2500, supplementMax: 1500, source: 'UK RNI / LRNI; EFSA UL 2,500 mg; NHS supplement limit 1,500 mg' };
  t.phosphorus = { kind: 'reach', target: (b === 'teen' ? bySex(p, 775, 625) : 550) + (feeding ? 440 : 0), max: 4000, supplementMax: 250, source: 'UK RNI; US UL 4 g total; NHS supplement limit 250 mg' };
  t.magnesium = { kind: 'reach', target: (b === 'teen' ? 300 : bySex(p, 300, 270)) + (feeding ? 50 : 0), min: b === 'teen' ? bySex(p, 190, 180) : bySex(p, 190, 150), supplementMax: 400, source: 'UK RNI / LRNI; NHS: 400 mg supplement limit', why: ['No limit from food: only supplements cause problems.'] };
  // Whole-body sweat averages 35.9 mmol/L sodium (Baker et al. 2015) ≈ 826 mg per litre.
  const sweatL = (e.day?.sweatMl ?? 0) / 1000;
  const sodiumExtra = Math.round((sweatL * SWEAT_SODIUM_MG_PER_L) / 50) * 50;
  t.sodium = { kind: 'limit', max: 2400 + sodiumExtra, min: 575, target: 1600, source: 'SACN: max 6 g salt (2.4 g sodium); UK RNI 1.6 g, LRNI 575 mg',
    why: sodiumExtra > 0
      ? [`Raised by ${fmt(sodiumExtra)} mg on this day to replace the sodium in about ${sweatL.toFixed(1)} L of sweat (on average ${SWEAT_SODIUM_MG_PER_L} mg per litre, Baker et al. 2015; individuals range roughly from half to double that). The usual 2,400 mg limit is about long-term blood pressure; sweat losses are extra.`]
      : p.training !== 'none' && p.trainingHoursPerWeek >= 7 ? ['You train a lot; on long, sweaty sessions you lose extra sodium, so slightly going over is fine on those days.'] : undefined };
  t.potassium = { kind: 'reach', target: 3500, min: 2000, supplementMax: 3700, source: 'UK RNI / LRNI; NHS: 3.7 g supplement limit' };
  t.chloride = { kind: 'info', target: 2500, source: 'UK RNI 2.5 g (tracks with sodium)' };

  let iron = b === 'teen' ? bySex(p, 11.3, 14.8) : p.sex === 'female' && p.age <= 50 ? 14.8 : 8.7;
  let ironMin = b === 'teen' ? bySex(p, 6.1, 8.0) : p.sex === 'female' && p.age <= 50 ? 8.0 : 4.7;
  const ironWhy: string[] = [];
  if (p.sex === 'female' && p.age <= 50) ironWhy.push('Higher for women who have periods to replace monthly losses.');
  if (plantBased) {
    iron *= 1.8; ironMin *= 1.8;
    ironWhy.push('× 1.8 because iron from plants is absorbed far less well than from meat (IOM).');
  }
  if ((p.training === 'endurance' || p.training === 'mixed') && p.trainingHoursPerWeek >= 5) {
    iron *= 1.3;
    ironWhy.push('× 1.3 because regular hard endurance training loses iron through sweat and impact (IOM).');
  }
  t.iron = { kind: 'reach', target: r1(iron), min: r1(ironMin), supplementMax: 17, source: 'UK RNI / LRNI; NHS: 17 mg supplement limit', why: ironWhy.length ? ironWhy : undefined };

  let zinc = bySex(p, 9.5, 7.0) + (feeding ? 6 : 0);
  let zincMin = bySex(p, 5.5, 4.0);
  const zincWhy: string[] = [];
  if (plantBased) {
    zinc *= 1.3; zincMin *= 1.3;
    zincWhy.push('× 1.3 because phytates in grains and legumes reduce zinc absorption (EFSA).');
  }
  t.zinc = { kind: 'reach', target: r1(zinc), min: r1(zincMin), max: 25, supplementMax: 25, source: 'UK RNI / LRNI; EFSA UL 25 mg', why: zincWhy.length ? zincWhy : undefined };
  t.copper = { kind: 'reach', target: r1((b === 'teen' ? 1.0 : 1.2) + (feeding ? 0.3 : 0)), max: 5, supplementMax: 10, source: 'UK RNI; EFSA UL 5 mg (2022)' };
  t.selenium = { kind: 'reach', target: (b === 'teen' ? bySex(p, 70, 60) : bySex(p, 75, 60)) + (feeding ? 15 : 0), min: 40, max: 255, supplementMax: 350, source: 'UK RNI / LRNI; EFSA UL 255 µg (2023)' };
  t.iodine = { kind: 'reach', target: pregnant || feeding ? 200 : 140, min: 70, max: 600, supplementMax: 500, source: 'UK RNI / LRNI; EFSA 200 µg in pregnancy/breastfeeding; EFSA UL 600 µg',
    why: p.diet === 'vegan' ? ['UK salt isn’t iodised, so vegans should choose iodine-fortified plant milk or a supplement.'] : undefined };
  t.manganese = { kind: 'reach', target: 3, min: 1.4, supplementMax: 4, source: 'EFSA AI 3 mg; UK safe intake above 1.4 mg' };
  t.chromium = { kind: 'info', target: 25, supplementMax: 10000, source: 'UK safe intake: above 25 µg' };
  t.molybdenum = { kind: 'info', target: 65, min: 50, supplementMax: 230, source: 'EFSA AI 65 µg; UK safe intake 50–400 µg' };
  t.fluoride = { kind: 'info', target: bySex(p, 3.4, 2.9), max: 7, source: 'EFSA AI; EFSA UL 7 mg' };

  // ── Amino acids (WHO/FAO/UNU 2007, mg per kg per day) ──
  const aa = (mgPerKg: number) => Math.round(mgPerKg * kg);
  const aaSrc = 'WHO/FAO/UNU 2007 requirement';
  t.histidine = { kind: 'reach', target: aa(10), source: aaSrc };
  t.isoleucine = { kind: 'reach', target: aa(20), source: aaSrc };
  t.leucine = { kind: 'reach', target: aa(39), source: aaSrc, why: p.training === 'strength' || p.training === 'mixed' || p.goal === 'gain' ? ['For muscle growth, aim for about 2.5–3 g in each main meal.'] : undefined };
  t.lysine = { kind: 'reach', target: aa(30), source: aaSrc };
  t.methionine = { kind: 'reach', target: aa(15), combinedWith: ['cysteine'], source: `${aaSrc} (methionine + cysteine together)` };
  t.cysteine = { kind: 'info', source: 'Counted together with methionine' };
  t.phenylalanine = { kind: 'reach', target: aa(25), combinedWith: ['tyrosine'], source: `${aaSrc} (phenylalanine + tyrosine together)` };
  t.tyrosine = { kind: 'info', source: 'Counted together with phenylalanine' };
  t.threonine = { kind: 'reach', target: aa(15), source: aaSrc };
  t.tryptophan = { kind: 'reach', target: aa(4), source: aaSrc };
  t.valine = { kind: 'reach', target: aa(26), source: aaSrc };
  for (const id of ['arginine', 'glycine', 'proline', 'alanine', 'asparticAcid', 'glutamicAcid', 'serine']) {
    t[id] = { kind: 'info', source: 'Non-essential: your body makes it' };
  }

  // ── Other ──
  let water = bySex(p, 2500, 2000) + (pregnant ? 300 : 0) + (feeding ? 700 : 0);
  const waterWhy = ['Includes water in food (about 20%) as well as drinks.'];
  if (act) {
    const sweat = e.day ? e.day.sweatMl : (e.avgSweatMl ?? 0);
    const extra = Math.round(sweat / 50) * 50;
    water += extra;
    if (extra > 0) waterWhy.push(e.day ? `+${fmt(extra)} ml to replace sweat from this day’s training. Drink it during and after.` : `+${fmt(extra)} ml, your usual week’s training sweat spread over 7 days. Training days need more, rest days less.`);
    if (extra > 0) waterWhy.push('Sweat is estimated from effort: 0.71 L an hour at an average of 5.9 METs in temperate conditions (Chen et al. 2026), scaled by each activity’s METs, since energy used is the main predictor of sweat (Baker 2022). Heat, kit and your own body can double or halve it.');
  } else if (p.trainingHoursPerWeek > 0) {
    // Without a week: 0.71 L per hour of training (Chen et al. 2026, temperate conditions), spread over 7 days.
    const extra = Math.round((p.trainingHoursPerWeek * 710) / 7 / 50) * 50;
    water += extra;
    if (extra > 0) waterWhy.push(`+${extra} ml a day to replace sweat from about ${p.trainingHoursPerWeek} h of training a week, at about 0.71 L an hour (Chen et al. 2026).`);
  }
  const creatine = extras.creatinePerDay ?? 0;
  if (creatine >= 2) {
    waterWhy.push('Creatine: no extra added. It moves water into your muscles (often 1–2 kg on the scale in the first weeks), but studies have not found that it dehydrates people or raises fluid needs, and no guideline sets an amount. Thirst and pale urine are a fine guide.');
  }
  t.water = { kind: 'reach', target: water, source: 'EFSA adequate intake (total water)', why: waterWhy };
  if (creatine > 0) {
    // ISSN: 3–5 g a day maintains full stores; bigger, more muscular people may use up to ~0.1 g/kg.
    const upper = Math.max(5, Math.round(kg * 0.1 * 2) / 2);
    const creatineWhy = [`Counts creatine from your supplements. 3–5 g a day keeps muscle stores full; at your weight, up to about ${upper} g (0.1 g per kg) is also used by people who train hard.`];
    if (creatine > upper * 1.3) creatineWhy.push(`You take ${+creatine.toFixed(1)} g, more than your muscles can store. The extra is simply passed in urine, so it costs money without adding benefit.`);
    else if (creatine > 5) creatineWhy.push(`You take ${+creatine.toFixed(1)} g: above the standard dose but within the range used for your weight. Studies have found no harm at these doses in healthy people.`);
    t.creatine = { kind: 'reach', target: 3, source: 'ISSN position stand on creatine', why: creatineWhy };
  } else {
    t.creatine = { kind: 'info', source: 'Not essential: your body makes about 1 g a day' };
  }
  const noRef = 'No UK reference value: counted from supplements only';
  t.betaCarotene = {
    kind: 'info', supplementMax: 7000, source: 'UK EVM 2003: safe level 7 mg a day from supplements (not for smokers)',
    why: p.smoker ? ['You smoke: high-dose beta-carotene supplements raised lung cancer risk in smokers in trials, and the UK safe level doesn’t apply to smokers. Get vitamin A from food or a supplement without beta-carotene.'] : undefined,
  };
  t.carnitine = { kind: 'info', source: noRef };
  t.coq10 = { kind: 'info', source: noRef };
  t.silicon = { kind: 'info', supplementMax: 700, source: 'UK EVM 2003: safe upper level 700 mg a day from supplements' };
  t.eleuthero = { kind: 'info', source: 'EMA monograph: 0.5–4 g dried root a day, up to 2 months, over-12s only' };
  t.bioflavonoids = { kind: 'info', source: noRef };
  // EFSA: about 5.7 mg/kg a day for adults (400 mg for a 70 kg adult), 3 mg/kg for under-18s.
  const caffeineMax = pregnant || feeding ? 200 : p.age < 18 ? Math.round(3 * p.weightKg) : Math.min(400, Math.round((5.7 * p.weightKg) / 10) * 10);
  const caffeineWhy = pregnant || feeding ? undefined : [
    p.age < 18 ? `3 mg per kg of body weight for under-18s (${caffeineMax} mg for you).` : `About 5.7 mg per kg of body weight, capped at 400 mg (${caffeineMax} mg for you).`,
    `Keep any single dose, like a pre-workout, under about ${Math.round(3 * p.weightKg)} mg (3 mg per kg).`,
  ];
  t.caffeine = { kind: 'limit', max: caffeineMax, source: pregnant || feeding ? 'NHS: 200 mg in pregnancy' : 'EFSA 2015 scientific opinion on caffeine safety', why: caffeineWhy };
  t.alcohol = { kind: 'limit', max: pregnant ? 0 : 16, source: pregnant ? 'UK CMO: no alcohol in pregnancy is safest' : 'UK CMO: max 14 units (112 g) a week ≈ 16 g a day', why: pregnant ? undefined : ['Judged over the week, not each day; see Trends.'] };

  return t;
}

export type Status = 'none' | 'low' | 'below' | 'good' | 'high' | 'over';

/**
 * Where an amount sits against its target.
 *  low   – under the deficiency line (min)
 *  below – above min but short of target
 *  good  – at or past target (or comfortably within a range/limit)
 *  high  – approaching a limit (≥ 90% of max)
 *  over  – past the upper limit
 */
export function statusFor(amount: number, t: Target | undefined): Status {
  if (!t || t.kind === 'info') return 'none';
  if (t.max !== undefined && amount > t.max) return 'over';
  if (t.kind === 'limit') {
    if (t.max !== undefined && amount >= t.max * 0.9) return 'high';
    return 'good';
  }
  if (t.target !== undefined && amount >= (t.kind === 'range' ? (t.min ?? t.target) : t.target)) return 'good';
  // Without an official minimum, treat under half the target as low.
  const lowLine = t.min ?? (t.target !== undefined ? t.target * 0.5 : 0);
  if (amount < lowLine) return 'low';
  return 'below';
}

/** Fraction of the bar to fill, 0..1+ (can exceed 1 when over target). */
export function fillFraction(amount: number, t: Target | undefined): number {
  if (!t) return 0;
  const ref = t.kind === 'limit' ? t.max : t.target ?? t.max;
  if (!ref) return 0;
  return amount / ref;
}
