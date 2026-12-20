/**
 * Training week and day-by-day activity.
 *
 * Calories, carbs and water change with what you do each day. Protein,
 * vitamins and minerals don't: muscles repair on rest days too, and
 * micronutrient needs are set over weeks, not hours.
 *
 * Energy for a day = daily life (resting needs × 1.35, plus steps above about
 * 3,000) + each session's calories above what daily life already counts for
 * that time (MET − 1.35 × kg × hours, so the session isn't counted twice;
 * Compendium of Physical Activities 2024). Sports use a whole-session
 * average (warm-up, drilling and breaks included), not the all-out figure.
 */
import type { Profile, Training } from './targets.ts';

export type SessionKind = 'gym' | 'run' | 'cycle' | 'swim' | 'team' | 'martial' | 'hiit' | 'walk' | 'other';
export type Intensity = 'easy' | 'moderate' | 'hard';
export type DailyLife = 'desk' | 'mixed' | 'feet' | 'physical';

export interface Session {
  kind: SessionKind;
  minutes: number;
  intensity: Intensity;
}

export interface TrainingWeek {
  /** Monday first. An empty list is a rest day. */
  days: Session[][];
  dailyLife: DailyLife;
}

/** Changes for one date. `sessions` replaces the usual week's plan for that day. */
export interface DayActivity {
  sessions?: Session[];
  steps?: number;
}

type Category = 'strength' | 'endurance' | 'mixed' | 'walk';

export const SESSION_INFO: Record<SessionKind, { title: string; met: Record<Intensity, number>; category: Category; stepsPerMin: number; sweat: number }> = {
  gym: { title: 'Gym / weights', met: { easy: 3, moderate: 4, hard: 5.5 }, category: 'strength', stepsPerMin: 0, sweat: 0.8 },
  run: { title: 'Running', met: { easy: 7, moderate: 9.8, hard: 11.5 }, category: 'endurance', stepsPerMin: 160, sweat: 1.2 },
  cycle: { title: 'Cycling', met: { easy: 5.5, moderate: 7.5, hard: 10 }, category: 'endurance', stepsPerMin: 0, sweat: 1 },
  swim: { title: 'Swimming', met: { easy: 5.8, moderate: 8.3, hard: 10 }, category: 'endurance', stepsPerMin: 0, sweat: 0.5 },
  team: { title: 'Football / team sport', met: { easy: 4.5, moderate: 6, hard: 7.5 }, category: 'mixed', stepsPerMin: 90, sweat: 1.1 },
  martial: { title: 'Martial arts / boxing', met: { easy: 4, moderate: 5.5, hard: 7 }, category: 'mixed', stepsPerMin: 30, sweat: 1.1 },
  hiit: { title: 'HIIT / classes', met: { easy: 4.5, moderate: 6, hard: 7.5 }, category: 'mixed', stepsPerMin: 40, sweat: 1 },
  walk: { title: 'Walk / hike', met: { easy: 3, moderate: 4.3, hard: 6 }, category: 'walk', stepsPerMin: 110, sweat: 0.6 },
  other: { title: 'Other', met: { easy: 3.5, moderate: 5, hard: 7 }, category: 'mixed', stepsPerMin: 0, sweat: 0.9 },
};

export const INTENSITY_INFO: Record<Intensity, { title: string; detail: string; sweatMlPerHour: number }> = {
  easy: { title: 'Easy', detail: 'Could chat the whole time', sweatMlPerHour: 400 },
  moderate: { title: 'Moderate', detail: 'Breathing harder, short sentences', sweatMlPerHour: 700 },
  hard: { title: 'Hard', detail: 'Pushing, sparring, racing', sweatMlPerHour: 1000 },
};

export const DAILY_LIFE_INFO: Record<DailyLife, { title: string; detail: string; steps: number; bonus: number }> = {
  desk: { title: 'Mostly sitting', detail: 'Desk, studying, driving · about 5,000 steps', steps: 5000, bonus: 0 },
  mixed: { title: 'Some walking', detail: 'Walk to lectures or work, errands · about 8,000 steps', steps: 8000, bonus: 0 },
  feet: { title: 'On your feet', detail: 'Retail, hospitality, teaching · about 11,000 steps', steps: 11000, bonus: 0 },
  physical: { title: 'Physical job', detail: 'Building, warehouse, lifting · about 12,000 steps', steps: 12000, bonus: 0.15 },
};

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function emptyWeek(dailyLife: DailyLife = 'mixed'): TrainingWeek {
  return { days: [[], [], [], [], [], [], []], dailyLife };
}

/** Monday = 0 … Sunday = 6, for a YYYY-MM-DD key. */
export function weekdayIndex(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return (new Date(y, m - 1, d).getDay() + 6) % 7;
}

export function sessionsFor(date: string, week: TrainingWeek, day?: DayActivity): Session[] {
  return day?.sessions ?? week.days[weekdayIndex(date)] ?? [];
}

/** Daily life is resting needs × this. A session only adds what it burns above that rate. */
export const LIFE_FACTOR = 1.35;

/** Extra calories for one session, on top of what daily life already counts for that time. */
export function sessionKcal(s: Session, kg: number): number {
  return Math.max(SESSION_INFO[s.kind].met[s.intensity] - LIFE_FACTOR, 0) * kg * (s.minutes / 60);
}

export function sessionSweatMl(s: Session): number {
  return INTENSITY_INFO[s.intensity].sweatMlPerHour * SESSION_INFO[s.kind].sweat * (s.minutes / 60);
}

export function sessionLabel(s: Session): string {
  return `${SESSION_INFO[s.kind].title} · ${s.minutes} min · ${INTENSITY_INFO[s.intensity].title.toLowerCase()}`;
}

/** Calories above resting per step, about 0.0005 kcal per kg of body weight. */
const KCAL_PER_STEP_PER_KG = 0.0005;
/** Steps already covered by the ×1.35 for basic daily life. */
const BASE_STEPS = 3000;

export interface DayEnergy {
  /** Daily life, including resting needs and digestion. */
  life: number;
  /** All sessions together, above resting. */
  training: number;
  /** Steps counted for daily life (after removing steps taken during runs, walks and matches). */
  lifeSteps: number;
  /** True when the steps came from what was typed in, not the usual estimate. */
  measuredSteps: boolean;
  sweatMl: number;
  enduranceMinutes: number;
  sessions: Session[];
}

export function dayEnergy(bmr: number, kg: number, dailyLife: DailyLife, sessions: Session[], steps?: number): DayEnergy {
  const info = DAILY_LIFE_INFO[dailyLife];
  const sessionSteps = sessions.reduce((a, s) => a + SESSION_INFO[s.kind].stepsPerMin * s.minutes, 0);
  const measuredSteps = steps !== undefined && steps > 0;
  // Typed-in steps include those taken during runs, walks and matches, which
  // the sessions already count, so take them out.
  const lifeSteps = measuredSteps ? Math.max(steps! - sessionSteps, 2000) : info.steps;
  const life = bmr * (LIFE_FACTOR + info.bonus) + Math.max(lifeSteps - BASE_STEPS, 0) * KCAL_PER_STEP_PER_KG * kg;
  const training = sessions.reduce((a, s) => a + sessionKcal(s, kg), 0);
  const sweatMl = sessions.reduce((a, s) => a + sessionSweatMl(s), 0);
  const enduranceMinutes = sessions.filter((s) => SESSION_INFO[s.kind].category === 'endurance').reduce((a, s) => a + s.minutes, 0);
  return { life, training, lifeSteps, measuredSteps, sweatMl, enduranceMinutes, sessions };
}

/** Training hours and type for the week, used for protein, iron and other weekly needs. Walks don't count as training. */
export function weekSummary(week: TrainingWeek): { hours: number; training: Training; sessions: number; trainingDays: number } {
  const mins: Record<Category, number> = { strength: 0, endurance: 0, mixed: 0, walk: 0 };
  let sessions = 0;
  let trainingDays = 0;
  for (const day of week.days) {
    let trained = false;
    for (const s of day) {
      mins[SESSION_INFO[s.kind].category] += s.minutes;
      if (SESSION_INFO[s.kind].category !== 'walk') { sessions++; trained = true; }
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
  return sessions.some((s) => SESSION_INFO[s.kind].category !== 'walk');
}

/** A sensible starting point for daily life from the older single activity question. */
export function dailyLifeFromActivity(a: Profile['activity']): DailyLife {
  return a === 'sedentary' ? 'desk' : a === 'light' || a === 'moderate' ? 'mixed' : 'feet';
}
