/**
 * Everything a screen needs about one day: entries, totals and personal targets.
 */
import { useMemo } from 'react';
import { isTrainingDay, type Session, sessionsFor } from '../nutrition/activity.ts';
import { NUTRIENTS } from '../nutrition/nutrients.ts';
import { computeTargets, Target } from '../nutrition/targets.ts';
import { computeDayTotals, DayTotals, LogEntry } from '../nutrition/totals.ts';
import { useApp } from './store.ts';

const TRACKED = NUTRIENTS.filter((n) => !n.hidden && !n.sparseData).map((n) => n.id);

export interface DayPlan {
  sessions: Session[];
  steps?: number;
  /** True when this day's sessions were changed from the usual week. */
  changed: boolean;
  trainingDay: boolean;
  hasWeek: boolean;
}

/** What a day's training looks like: the usual week's plan, unless changed for that day. */
export function useDayPlan(date: string): DayPlan {
  const week = useApp((s) => s.week);
  const day = useApp((s) => s.dayActivity[date]);
  return useMemo(() => {
    if (!week) return { sessions: day?.sessions ?? [], steps: day?.steps, changed: !!day?.sessions, trainingDay: true, hasWeek: false };
    const sessions = sessionsFor(date, week, day);
    return { sessions, steps: day?.steps, changed: !!day?.sessions, trainingDay: isTrainingDay(sessions), hasWeek: true };
  }, [week, day, date]);
}

/**
 * Personal targets. With a date, they follow that day's training (calories, carbs,
 * water, sodium); without one, they're for your average day (Trends, supplement advice).
 */
export function useTargets(date?: string): Record<string, Target> | null {
  const profile = useApp((s) => s.profile);
  const supplements = useApp((s) => s.supplements);
  const week = useApp((s) => s.week);
  const day = useApp((s) => (date ? s.dayActivity[date] : undefined));
  const creatinePerDay = supplements.reduce((a, x) => a + (x.active ? (x.perDose.creatine ?? 0) * x.dosesPerDay : 0), 0);
  return useMemo(() => {
    if (!profile) return null;
    const activity = week ? { week, day: date ? { sessions: sessionsFor(date, week, day), steps: day?.steps } : undefined } : undefined;
    return computeTargets(profile, { creatinePerDay, activity });
  }, [profile, creatinePerDay, week, day, date]);
}

export function useDay(date: string): { entries: LogEntry[]; totals: DayTotals; targets: Record<string, Target> | null; plan: DayPlan } {
  const all = useApp((s) => s.entries);
  const supplements = useApp((s) => s.supplements);
  const skipped = useApp((s) => s.skipped[date]);
  const drinks = useApp((s) => s.drinks?.[date] ?? 0);
  const targets = useTargets(date);
  const plan = useDayPlan(date);
  const entries = useMemo(() => all.filter((e) => e.date === date).sort((a, b) => a.createdAt - b.createdAt), [all, date]);
  const totals = useMemo(() => computeDayTotals(entries, supplements, skipped ?? [], TRACKED, plan.trainingDay, drinks), [entries, supplements, skipped, plan.trainingDay, drinks]);
  return { entries, totals, targets, plan };
}

/** Totals for many days at once (Trends). */
export function useRange(dates: string[]): DayTotals[] {
  const all = useApp((s) => s.entries);
  const supplements = useApp((s) => s.supplements);
  const skipped = useApp((s) => s.skipped);
  const week = useApp((s) => s.week);
  const dayActivity = useApp((s) => s.dayActivity);
  const drinks = useApp((s) => s.drinks);
  return useMemo(() => {
    const byDate = new Map<string, LogEntry[]>();
    for (const e of all) {
      const list = byDate.get(e.date);
      if (list) list.push(e); else byDate.set(e.date, [e]);
    }
    return dates.map((d) => {
      const trainingDay = week ? isTrainingDay(sessionsFor(d, week, dayActivity[d])) : true;
      return computeDayTotals(byDate.get(d) ?? [], supplements, skipped[d] ?? [], TRACKED, trainingDay, drinks?.[d] ?? 0);
    });
  }, [all, supplements, skipped, dates, week, dayActivity, drinks]);
}
