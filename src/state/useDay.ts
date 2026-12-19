/**
 * Everything a screen needs about one day: entries, totals and personal targets.
 */
import { useMemo } from 'react';
import { NUTRIENTS } from '../nutrition/nutrients.ts';
import { computeTargets, Target } from '../nutrition/targets.ts';
import { computeDayTotals, DayTotals, LogEntry } from '../nutrition/totals.ts';
import { useApp } from './store.ts';

const TRACKED = NUTRIENTS.filter((n) => !n.hidden && !n.sparseData).map((n) => n.id);

export function useTargets(): Record<string, Target> | null {
  const profile = useApp((s) => s.profile);
  const supplements = useApp((s) => s.supplements);
  const creatinePerDay = supplements.reduce((a, x) => a + (x.active ? (x.perDose.creatine ?? 0) * x.dosesPerDay : 0), 0);
  return useMemo(() => (profile ? computeTargets(profile, { creatinePerDay }) : null), [profile, creatinePerDay]);
}

export function useDay(date: string): { entries: LogEntry[]; totals: DayTotals; targets: Record<string, Target> | null } {
  const all = useApp((s) => s.entries);
  const supplements = useApp((s) => s.supplements);
  const skipped = useApp((s) => s.skipped[date]);
  const targets = useTargets();
  const entries = useMemo(() => all.filter((e) => e.date === date).sort((a, b) => a.createdAt - b.createdAt), [all, date]);
  const totals = useMemo(() => computeDayTotals(entries, supplements, skipped ?? [], TRACKED), [entries, supplements, skipped]);
  return { entries, totals, targets };
}

/** Totals for many days at once (Trends). */
export function useRange(dates: string[]): DayTotals[] {
  const all = useApp((s) => s.entries);
  const supplements = useApp((s) => s.supplements);
  const skipped = useApp((s) => s.skipped);
  return useMemo(() => {
    const byDate = new Map<string, LogEntry[]>();
    for (const e of all) {
      const list = byDate.get(e.date);
      if (list) list.push(e); else byDate.set(e.date, [e]);
    }
    return dates.map((d) => computeDayTotals(byDate.get(d) ?? [], supplements, skipped[d] ?? [], TRACKED));
  }, [all, supplements, skipped, dates]);
}
