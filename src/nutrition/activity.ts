/**
 * Training week and day-by-day activity. Every number here comes from a
 * published source, cited next to it.
 *
 * Calories, carbs and water change with what you do each day. Protein,
 * vitamins and minerals don't: muscles repair on rest days too, and
 * micronutrient needs are set over weeks, not hours.
 *
 * Energy for a day (the factorial method used by SACN 2011 and FAO/WHO/UNU):
 *   resting needs (Henry equations) × 1.40
 *   + each session: (MET × kg − 1.40 × resting needs per hour) × hours
 *   + steps above 5,000: walked at 100 steps/min = 3 METs, minus the same baseline.
 *
 * Sources:
 *  - SACN (2011) Dietary Reference Values for Energy, Table 10: measured
 *    (doubly labelled water) PAL in adults: 10th centile 1.40, median 1.63,
 *    90th centile 1.96. 1.40 is used as the baseline for a day with no
 *    exercise and little walking.
 *  - Herrmann et al. (2024) Adult Compendium of Physical Activities: MET
 *    values and activity codes below. kcal = MET × kg × hours. Values are for
 *    time spent doing the activity.
 *  - Tudor-Locke et al. (2011) How many steps/day are enough? (adults):
 *    healthy adults take 4,000–18,000 steps a day; a background of about
 *    5,000 steps is taken in normal daily living.
 *  - Tudor-Locke et al. (2019) CADENCE-Adults: 100 steps/min ≈ 3 METs,
 *    130 steps/min ≈ 6 METs.
 *  - Chen et al. (2026, Nutrients): in temperate conditions, mean sweat rate
 *    0.71 L/h across walking, running and cycling at a mean 5.9 METs, i.e.
 *    about 0.12 L per hour per MET. Baker et al. (2022, J Appl Physiol):
 *    energy expenditure is the main predictor of sweating.
 *  - Baker et al. (2015, J Sports Sci; 506 athletes): whole-body sweat sodium
 *    35.9 mmol/L ≈ 826 mg sodium per litre.
 */
import type { Profile, Training } from './targets.ts';

export type Category = 'strength' | 'endurance' | 'mixed' | 'walk';

export interface ActivityDef {
  group: string;
  title: string;
  met: number;
  /** 2024 Adult Compendium activity code. */
  code: string;
  category: Category;
  /** Steps per minute that a step counter would also record (lower bound), to avoid counting them twice. */
  stepsPerMin?: number;
}

export const ACTIVITIES: Record<string, ActivityDef> = {
  weights: { group: 'Gym', title: 'Weights, multiple exercises, 8–15 reps', met: 3.5, code: '02054', category: 'strength' },
  weightsHeavy: { group: 'Gym', title: 'Weights, squats or deadlifts, slow or explosive', met: 5.0, code: '02052', category: 'strength' },
  weightsVigorous: { group: 'Gym', title: 'Powerlifting or bodybuilding, vigorous effort', met: 6.0, code: '02050', category: 'strength' },
  circuitModerate: { group: 'Gym', title: 'Circuit training, moderate effort', met: 5.0, code: '02035', category: 'mixed' },
  circuitVigorous: { group: 'Gym', title: 'Circuit training, kettlebells, minimal rest, vigorous', met: 7.5, code: '02040', category: 'mixed' },
  hiitModerate: { group: 'Gym', title: 'High intensity interval exercise, moderate effort', met: 7.0, code: '02210', category: 'mixed' },
  hiitVigorous: { group: 'Gym', title: 'HIIT: burpees, squat jumps, Tabata, vigorous', met: 11.0, code: '02214', category: 'mixed' },
  calisthenics: { group: 'Gym', title: 'Calisthenics (push-ups, pull-ups, lunges), moderate', met: 3.8, code: '02022', category: 'strength' },
  martialPractice: { group: 'Martial arts & boxing', title: 'Martial arts, slower pace, practice / drilling', met: 5.3, code: '15425', category: 'mixed' },
  martialModerate: { group: 'Martial arts & boxing', title: 'Martial arts, moderate pace (judo, jiu-jitsu, karate, Muay Thai…)', met: 10.3, code: '15430', category: 'mixed' },
  judo: { group: 'Martial arts & boxing', title: 'Judo', met: 11.3, code: '15433', category: 'mixed' },
  kickboxing: { group: 'Martial arts & boxing', title: 'Kickboxing', met: 7.3, code: '15450', category: 'mixed' },
  boxingBag: { group: 'Martial arts & boxing', title: 'Boxing, punching bag', met: 5.8, code: '15110', category: 'mixed' },
  boxingSparring: { group: 'Martial arts & boxing', title: 'Boxing, sparring', met: 7.8, code: '15120', category: 'mixed' },
  boxingRing: { group: 'Martial arts & boxing', title: 'Boxing, in ring, general', met: 12.3, code: '15100', category: 'mixed' },
  footballCasual: { group: 'Team sport', title: 'Football, casual', met: 7.0, code: '15610', category: 'mixed' },
  footballMatch: { group: 'Team sport', title: 'Football, competitive', met: 9.5, code: '15605', category: 'mixed' },
  basketball: { group: 'Team sport', title: 'Basketball, general', met: 7.5, code: '15055', category: 'mixed' },
  rugbyTouch: { group: 'Team sport', title: 'Rugby, touch, non-competitive', met: 6.3, code: '15562', category: 'mixed' },
  rugbyUnion: { group: 'Team sport', title: 'Rugby union, competitive', met: 8.3, code: '15560', category: 'mixed' },
  jog: { group: 'Running', title: 'Jogging, own pace', met: 7.5, code: '12020', category: 'endurance', stepsPerMin: 130 },
  run8: { group: 'Running', title: 'Running, 8 km/h (12 min/mile)', met: 8.5, code: '12030', category: 'endurance', stepsPerMin: 130 },
  run10: { group: 'Running', title: 'Running, 10 km/h (10 min/mile)', met: 9.3, code: '12050', category: 'endurance', stepsPerMin: 130 },
  run11: { group: 'Running', title: 'Running, 11.3 km/h (8.5 min/mile)', met: 11.0, code: '12070', category: 'endurance', stepsPerMin: 130 },
  run13: { group: 'Running', title: 'Running, 12.9 km/h (7.5 min/mile)', met: 12.0, code: '12090', category: 'endurance', stepsPerMin: 130 },
  cycleEasy: { group: 'Cycling', title: 'Cycling, easy pace', met: 4.3, code: '01015', category: 'endurance' },
  cycleModerate: { group: 'Cycling', title: 'Cycling, moderate pace', met: 7.0, code: '01016', category: 'endurance' },
  cycleVigorous: { group: 'Cycling', title: 'Cycling, vigorous pace', met: 9.0, code: '01017', category: 'endurance' },
  cycleStationary: { group: 'Cycling', title: 'Exercise bike, general', met: 6.8, code: '01200', category: 'endurance' },
  swimEasy: { group: 'Swimming', title: 'Swimming laps, freestyle, slow', met: 5.8, code: '18240', category: 'endurance' },
  swimFast: { group: 'Swimming', title: 'Swimming laps, freestyle, fast', met: 9.8, code: '18230', category: 'endurance' },
  swimBreast: { group: 'Swimming', title: 'Swimming, breaststroke, recreational', met: 5.3, code: '18265', category: 'endurance' },
  walk: { group: 'Walking', title: 'Walking, 4.5–5.5 km/h, moderate pace', met: 3.8, code: '17190', category: 'walk', stepsPerMin: 100 },
  walkBrisk: { group: 'Walking', title: 'Walking, 5.6–6.3 km/h, brisk', met: 4.8, code: '17200', category: 'walk', stepsPerMin: 100 },
  hike: { group: 'Walking', title: 'Hiking, normal pace, no load', met: 5.3, code: '17082', category: 'walk', stepsPerMin: 100 },
  elliptical: { group: 'Other', title: 'Cross-trainer, moderate effort', met: 5.0, code: '02048', category: 'endurance' },
  yogaPower: { group: 'Other', title: 'Power yoga', met: 4.0, code: '02160', category: 'mixed' },
};

export const ACTIVITY_GROUPS = [...new Set(Object.values(ACTIVITIES).map((a) => a.group))];

export interface Session {
  activity: string;
  minutes: number;
  /** What this part was, when it came from a described workout (e.g. "5 × 5 min sparring rounds"). */
  note?: string;
  /** The workout it was part of (e.g. "BJJ class"), so the parts show together. */
  from?: string;
}

export interface TrainingWeek {
  /** Monday first. An empty list is a rest day. */
  days: Session[][];
  /** Usual steps on a normal day. */
  usualSteps: number;
}

/** Changes for one date. `sessions` replaces the usual week's plan for that day. */
export interface DayActivity {
  sessions?: Session[];
  steps?: number;
}

/** PAL of the least active 10% of UK adults (SACN 2011, Table 10): the baseline before exercise and extra walking. */
export const BASE_PAL = 1.4;
/** Steps covered by the baseline: normal daily living (Tudor-Locke 2011). */
export const BASE_STEPS = 5000;
/** 100 steps/min ≈ 3 METs (CADENCE-Adults, Tudor-Locke 2019). */
const WALK_CADENCE = 100;
const WALK_MET = 3.0;
/** Litres of sweat per hour per MET in temperate conditions (Chen 2026: 0.71 L/h at 5.9 METs). */
export const SWEAT_L_PER_MET_HOUR = 0.71 / 5.93;
/** mg sodium per litre of sweat (Baker 2015: 35.9 mmol/L × 23 mg/mmol). */
export const SWEAT_SODIUM_MG_PER_L = Math.round(35.9 * 23);

export const STEP_OPTIONS = [
  { steps: 5000, title: 'Under 5,000 steps', detail: 'Mostly sitting: desk, studying, driving' },
  { steps: 7500, title: 'About 7,500 steps', detail: 'Some walking: to lectures or work, errands' },
  { steps: 10000, title: 'About 10,000 steps', detail: 'On your feet a lot: retail, hospitality, teaching' },
  { steps: 12500, title: '12,500+ steps', detail: 'On your feet all day, or a physical job' },
];

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// ── Older saved data (before activities were Compendium entries) ──
const OLD_ACTIVITY: Record<string, Record<string, string>> = {
  gym: { easy: 'weights', moderate: 'weights', hard: 'weightsVigorous' },
  run: { easy: 'jog', moderate: 'run10', hard: 'run11' },
  cycle: { easy: 'cycleEasy', moderate: 'cycleModerate', hard: 'cycleVigorous' },
  swim: { easy: 'swimEasy', moderate: 'swimEasy', hard: 'swimFast' },
  team: { easy: 'footballCasual', moderate: 'footballCasual', hard: 'footballMatch' },
  martial: { easy: 'martialPractice', moderate: 'martialPractice', hard: 'martialModerate' },
  hiit: { easy: 'circuitModerate', moderate: 'hiitModerate', hard: 'hiitVigorous' },
  walk: { easy: 'walk', moderate: 'walk', hard: 'hike' },
  other: { easy: 'calisthenics', moderate: 'circuitModerate', hard: 'circuitVigorous' },
};
const OLD_STEPS: Record<string, number> = { desk: 5000, mixed: 7500, feet: 10000, physical: 12500 };

type AnySession = Session | { kind: string; intensity: string; minutes: number };
export function normaliseSession(s: AnySession): Session {
  if ('activity' in s && ACTIVITIES[s.activity]) return s;
  const old = s as { kind?: string; intensity?: string; minutes: number };
  return { activity: OLD_ACTIVITY[old.kind ?? '']?.[old.intensity ?? 'moderate'] ?? 'weights', minutes: old.minutes };
}
export function normaliseWeek(w: unknown): TrainingWeek | null {
  if (!w || typeof w !== 'object') return null;
  const x = w as { days?: AnySession[][]; usualSteps?: number; dailyLife?: string };
  return {
    days: (x.days ?? [[], [], [], [], [], [], []]).map((d) => (d ?? []).map(normaliseSession)),
    usualSteps: x.usualSteps ?? OLD_STEPS[x.dailyLife ?? ''] ?? 7500,
  };
}

export function emptyWeek(usualSteps = 7500): TrainingWeek {
  return { days: [[], [], [], [], [], [], []], usualSteps };
}

/** Monday = 0 … Sunday = 6, for a YYYY-MM-DD key. */
export function weekdayIndex(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return (new Date(y, m - 1, d).getDay() + 6) % 7;
}

export function sessionsFor(date: string, week: TrainingWeek, day?: DayActivity): Session[] {
  return (day?.sessions ?? week.days[weekdayIndex(date)] ?? []).map(normaliseSession);
}

export function activityOf(s: Session): ActivityDef {
  return ACTIVITIES[s.activity] ?? ACTIVITIES.weights;
}

/** Gross calories for a session: MET × kg × hours (Compendium). */
export function sessionGrossKcal(s: Session, kg: number): number {
  return activityOf(s).met * kg * (s.minutes / 60);
}

/** Extra calories for a session, on top of what the baseline already counts for that time. */
export function sessionKcal(s: Session, kg: number, bmr: number): number {
  return Math.max(sessionGrossKcal(s, kg) - BASE_PAL * (bmr / 24) * (s.minutes / 60), 0);
}

export function sessionSweatMl(s: Session): number {
  return activityOf(s).met * SWEAT_L_PER_MET_HOUR * (s.minutes / 60) * 1000;
}

export function sessionLabel(s: Session): string {
  return `${activityOf(s).title} · ${s.minutes} min`;
}

export function sessionShort(s: Session): string {
  const a = activityOf(s);
  return `${a.group === 'Gym' && a.category === 'strength' ? 'Gym' : a.group} ${s.minutes} min`;
}

export interface DayEnergy {
  /** Resting needs × 1.40. */
  base: number;
  /** Steps above 5,000 that weren't part of a session. */
  extraSteps: number;
  stepsKcal: number;
  /** All sessions together, above the baseline. */
  training: number;
  /** True when the steps came from what was typed in, not the usual figure. */
  measuredSteps: boolean;
  sweatMl: number;
  enduranceMinutes: number;
  sessions: Session[];
}

export function dayEnergy(bmr: number, kg: number, usualSteps: number, sessions: Session[], steps?: number): DayEnergy {
  const measuredSteps = steps !== undefined && steps > 0;
  const total = measuredSteps ? steps! : usualSteps;
  // Typed-in steps include those taken during runs and walks, which the session already counts.
  const sessionSteps = measuredSteps ? sessions.reduce((a, s) => a + (activityOf(s).stepsPerMin ?? 0) * s.minutes, 0) : 0;
  const extraSteps = Math.max(total - sessionSteps - BASE_STEPS, 0);
  const walkHours = extraSteps / WALK_CADENCE / 60;
  const stepsKcal = Math.max(WALK_MET * kg - BASE_PAL * (bmr / 24), 0) * walkHours;
  const base = bmr * BASE_PAL;
  const training = sessions.reduce((a, s) => a + sessionKcal(s, kg, bmr), 0);
  const sweatMl = sessions.reduce((a, s) => a + sessionSweatMl(s), 0);
  const enduranceMinutes = sessions.filter((s) => activityOf(s).category === 'endurance').reduce((a, s) => a + s.minutes, 0);
  return { base, extraSteps, stepsKcal, training, measuredSteps, sweatMl, enduranceMinutes, sessions };
}

/** Training hours and type for the week, used for protein, iron and other weekly needs. Walks don't count as training. */
export function weekSummary(week: TrainingWeek): { hours: number; training: Training; sessions: number; trainingDays: number } {
  const mins: Record<Category, number> = { strength: 0, endurance: 0, mixed: 0, walk: 0 };
  let sessions = 0;
  let trainingDays = 0;
  for (const day of week.days) {
    let trained = false;
    for (const s of day.map(normaliseSession)) {
      const c = activityOf(s).category;
      mins[c] += s.minutes;
      if (c !== 'walk') { sessions++; trained = true; }
    }
    if (trained) trainingDays++;
  }
  const total = mins.strength + mins.endurance + mins.mixed;
  const hours = Math.round((total / 60) * 2) / 2;
  let training: Training = 'none';
  if (total > 0) {
    if (mins.strength >= total * 0.6) training = 'strength';
    else if (mins.endurance >= total * 0.6) training = 'endurance';
    else training = 'mixed';
  }
  return { hours, training, sessions, trainingDays };
}

/** The profile with its training type and hours taken from the week, so the two can never disagree. */
export function withWeek(p: Profile, week: TrainingWeek | null | undefined): Profile {
  if (!week) return p;
  const s = weekSummary(week);
  return { ...p, training: s.training, trainingHoursPerWeek: s.hours };
}

/** A day counts as a training day for "training days only" supplements when it has a session other than a walk. */
export function isTrainingDay(sessions: Session[]): boolean {
  return sessions.some((s) => activityOf(s).category !== 'walk');
}

/** A sensible starting point for usual steps from the older single activity question. */
export function stepsFromActivity(a: Profile['activity']): number {
  return a === 'sedentary' ? 5000 : a === 'light' || a === 'moderate' ? 7500 : 10000;
}
