/**
 * Pure functions that turn logged food and supplements into daily totals.
 * Kept free of React and storage so they can be unit-tested directly.
 */
import type { NutrientAmounts } from './nutrients.ts';

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export const MEALS: { id: Meal; title: string }[] = [
  { id: 'breakfast', title: 'Breakfast' },
  { id: 'lunch', title: 'Lunch' },
  { id: 'dinner', title: 'Dinner' },
  { id: 'snacks', title: 'Snacks' },
];

export interface Serving {
  label: string;
  grams: number;
}

/** A food as stored with a log entry. Snapshotted so old logs never change. */
export interface FoodSnapshot {
  /** Stable id from the database, barcode (`off:<code>`), or `custom:<uuid>`. */
  id: string;
  name: string;
  brand?: string;
  category?: string;
  /** Nutrients per 100 g (or 100 ml for drinks), canonical units. */
  per100: NutrientAmounts;
  /** Nutrient ids whose values were estimated rather than measured. */
  estimated?: string[];
  servings?: Serving[];
  /** Drinks are measured in ml; we treat 1 ml ≈ 1 g. */
  liquid?: boolean;
  /** Product photo (barcode foods). */
  image?: string;
  barcode?: string;
  /** Where estimated values came from, shown to the user. */
  estimatedFrom?: string;
}

export interface LogEntry {
  id: string;
  date: string; // YYYY-MM-DD, local
  meal: Meal;
  food: FoodSnapshot;
  grams: number;
  createdAt: number;
  /** Reference to a meal photo saved on this device (see state/photos.ts). */
  photo?: string;
}

export interface Supplement {
  id: string;
  name: string;
  /** Nutrient amounts in one dose. */
  perDose: NutrientAmounts;
  dosesPerDay: number;
  /** Counted automatically every day unless skipped. */
  active: boolean;
  /** 'training': counted only on training days (e.g. electrolytes). Default: every day. */
  when?: 'daily' | 'training';
  /** Barcode it was scanned from, if any. */
  barcode?: string;
  /** Unit each amount was typed in, when not the nutrient's own (e.g. omega-3 in mg). Amounts are stored in the nutrient's unit. */
  units?: Record<string, string>;
}

/**
 * Whether a supplement counts on a day. The day's toggle list flips the default:
 * ticking a training-only supplement on a rest day counts it, unticking a daily one skips it.
 */
export function supplementTaken(s: Supplement, toggled: string[], trainingDay: boolean): boolean {
  if (!s.active) return false;
  const byDefault = s.when === 'training' ? trainingDay : true;
  return toggled.includes(s.id) ? !byDefault : byDefault;
}

export interface DayTotals {
  /** Food + supplements. */
  total: Record<string, number>;
  /** Supplements only, for checking supplement-specific upper limits. */
  supplements: Record<string, number>;
  /** Food only. */
  food: Record<string, number>;
  /** Nutrients where part of today's amount is estimated. */
  estimated: Set<string>;
  /** Nutrients where at least one logged food has no value at all. */
  missing: Set<string>;
  entryCount: number;
  /** Plain water logged with the water buttons, in ml. */
  drinksMl: number;
}

function add(into: Record<string, number>, amounts: NutrientAmounts, factor: number) {
  for (const [id, v] of Object.entries(amounts)) {
    if (v === undefined || !Number.isFinite(v)) continue;
    into[id] = (into[id] ?? 0) + v * factor;
  }
}

export function scaleFood(food: FoodSnapshot, grams: number): Record<string, number> {
  const out: Record<string, number> = {};
  add(out, food.per100, grams / 100);
  return out;
}

export function computeDayTotals(
  entries: LogEntry[],
  supplements: Supplement[],
  skippedSupplementIds: string[] = [],
  trackedIds: string[] = [],
  trainingDay = true,
  /** Plain water drunk that day, in ml (logged with the water buttons). */
  drinksMl = 0,
): DayTotals {
  const food: Record<string, number> = {};
  const supp: Record<string, number> = {};
  const estimated = new Set<string>();
  const missing = new Set<string>();

  for (const e of entries) {
    add(food, e.food.per100, e.grams / 100);
    e.food.estimated?.forEach((id) => estimated.add(id));
    for (const id of trackedIds) {
      if (e.food.per100[id] === undefined) missing.add(id);
    }
  }
  for (const s of supplements) {
    if (!supplementTaken(s, skippedSupplementIds, trainingDay)) continue;
    add(supp, s.perDose, s.dosesPerDay);
  }
  const total: Record<string, number> = { ...food };
  for (const [id, v] of Object.entries(supp)) total[id] = (total[id] ?? 0) + v;
  // Supplement beta-carotene also counts towards vitamin A: 6 µg = 1 µg retinol equivalent (UK).
  // Added to the total only: the supplement vitamin A limit is for retinol, which carotene isn't.
  if (supp.betaCarotene) total.vitA = (total.vitA ?? 0) + supp.betaCarotene / 6;
  if (drinksMl > 0) total.water = (total.water ?? 0) + drinksMl;

  return { total, supplements: supp, food, estimated, missing, entryCount: entries.length, drinksMl };
}

/** Sum of a nutrient plus any nutrients it is assessed together with. */
export function combinedAmount(totals: Record<string, number>, id: string, combinedWith?: string[]): number {
  let v = totals[id] ?? 0;
  for (const other of combinedWith ?? []) v += totals[other] ?? 0;
  return v;
}

export function mealEnergy(entries: LogEntry[], meal: Meal): number {
  let kcal = 0;
  for (const e of entries) if (e.meal === meal) kcal += ((e.food.per100.energy ?? 0) * e.grams) / 100;
  return kcal;
}

// ── Dates (always local time; a "day" is what the person experiences) ──

export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // midday avoids DST edge cases
}

export function shiftDate(key: string, days: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + days);
  return dateKey(d);
}

export function datesBetween(startKey: string, endKey: string): string[] {
  const out: string[] = [];
  for (let k = startKey; k <= endKey; k = shiftDate(k, 1)) out.push(k);
  return out;
}

/** Suggest which meal a new entry belongs to from the time of day. */
export function mealForTime(d: Date = new Date()): Meal {
  const h = d.getHours();
  if (h < 11) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h >= 17 && h < 22) return 'dinner';
  return 'snacks';
}

/**
 * Averages over a set of days. Days with nothing logged are excluded, because
 * an unlogged day almost always means "forgot to log", not "ate nothing".
 */
export function averageTotals(days: DayTotals[]): { avg: Record<string, number>; loggedDays: number } {
  const logged = days.filter((d) => d.entryCount > 0);
  const avg: Record<string, number> = {};
  for (const d of logged) for (const [id, v] of Object.entries(d.total)) avg[id] = (avg[id] ?? 0) + v;
  for (const id of Object.keys(avg)) avg[id] /= logged.length || 1;
  return { avg, loggedDays: logged.length };
}
