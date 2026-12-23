/**
 * App state, persisted on-device with AsyncStorage (localStorage on web).
 * Nothing leaves the device.
 */
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Profile } from '../nutrition/targets.ts';
import { type DayActivity, normaliseSession, normaliseWeek, type TrainingWeek } from '../nutrition/activity.ts';
import type { FoodSnapshot, LogEntry, Meal, Supplement } from '../nutrition/totals.ts';
import type { NutrientAmounts } from '../nutrition/nutrients.ts';
import { kv } from './storage';
import { compact, expand } from './compact.ts';
import type { Compact } from './compact.ts';

export interface AppState {
  profile: Profile | null;
  entries: LogEntry[];
  supplements: Supplement[];
  /** date → supplement ids skipped that day */
  skipped: Record<string, string[]>;
  favourites: string[]; // food ids
  /** Most recently logged foods, newest first, for one-tap re-logging. */
  recents: { food: FoodSnapshot; grams: number; meal: Meal }[];
  customFoods: FoodSnapshot[];
  /** Google Gemini API key for photo recognition. Stays on this device; never in backups. */
  geminiKey: string;
  /** Usual training week. Null: targets use the single activity level. */
  week: TrainingWeek | null;
  /** date → changes to that day's sessions, and steps. */
  dayActivity: Record<string, DayActivity>;
  weekPromptHidden: boolean;
  /** date → body weight in kg. */
  weights: Record<string, number>;
  /** Water you drank, in ml per day (on top of water in food and drinks you log as food). */
  drinks: Record<string, number>;
  /** barcode → supplement as read from its label, so a second scan fills it instantly. */
  supplementLibrary: Record<string, LibrarySupplement>;

  setProfile: (p: Profile) => void;
  addEntry: (e: Omit<LogEntry, 'id' | 'createdAt'>) => LogEntry;
  addEntries: (list: Omit<LogEntry, 'id' | 'createdAt'>[]) => LogEntry[];
  updateEntry: (id: string, patch: Partial<Pick<LogEntry, 'grams' | 'meal' | 'date' | 'photo'>>) => void;
  removeEntry: (id: string) => void;
  removeEntries: (ids: string[]) => void;
  upsertSupplement: (s: Supplement) => void;
  removeSupplement: (id: string) => void;
  toggleSkipped: (date: string, supplementId: string) => void;
  toggleFavourite: (foodId: string) => void;
  saveCustomFood: (f: FoodSnapshot) => void;
  importBackup: (data: BackupFile) => void;
  resetAll: () => void;
  setGeminiKey: (k: string) => void;
  setWeek: (w: TrainingWeek | null) => void;
  /** Merge changes into a day; pass null to go back to the usual week. */
  setDayActivity: (date: string, patch: DayActivity | null) => void;
  hideWeekPrompt: () => void;
  setWeight: (date: string, kg: number | null) => void;
  /** Add (or with a negative number, take off) ml of water for a day. Never below 0. */
  addWater: (date: string, ml: number) => void;
  saveToLibrary: (barcode: string, s: LibrarySupplement) => void;
}

export interface LibrarySupplement { name: string; perDose: NutrientAmounts; dosesPerDay: number; servingText?: string; units?: Record<string, string> }

export interface BackupFile {
  app: 'nutriscape';
  version: 1;
  exportedAt: string;
  data: Pick<AppState, 'profile' | 'entries' | 'supplements' | 'skipped' | 'favourites' | 'recents' | 'customFoods'> & Partial<Pick<AppState, 'week' | 'dayActivity' | 'weekPromptHidden' | 'weights' | 'supplementLibrary' | 'drinks'>>;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const initial = {
  profile: null,
  entries: [],
  supplements: [],
  skipped: {},
  favourites: [],
  recents: [],
  customFoods: [],
  geminiKey: '',
  week: null as TrainingWeek | null,
  dayActivity: {} as Record<string, DayActivity>,
  weekPromptHidden: false,
  weights: {} as Record<string, number>,
  drinks: {} as Record<string, number>,
  supplementLibrary: {} as Record<string, LibrarySupplement>,
};

/** Saved weeks from before activities were Compendium entries ({kind, intensity}, dailyLife) are converted on load. */
function upgradeActivity<T extends { week?: TrainingWeek | null; dayActivity?: Record<string, DayActivity> }>(st: T): T {
  const dayActivity: Record<string, DayActivity> = {};
  for (const [d, a] of Object.entries(st.dayActivity ?? {})) {
    dayActivity[d] = a.sessions ? { ...a, sessions: a.sessions.map(normaliseSession) } : a;
  }
  return { ...st, week: normaliseWeek(st.week), dayActivity };
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      ...initial,
      setProfile: (profile) => set({ profile }),
      addEntry: (e) => {
        const entry: LogEntry = { ...e, id: uid(), createdAt: Date.now() };
        set({ entries: [...get().entries, entry], recents: pushRecents(get().recents, [e]) });
        return entry;
      },
      addEntries: (list) => {
        const now = Date.now();
        const made = list.map((e, i) => ({ ...e, id: uid() + i, createdAt: now + i }));
        set({ entries: [...get().entries, ...made], recents: pushRecents(get().recents, list) });
        return made;
      },
      updateEntry: (id, patch) =>
        set({ entries: get().entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) }),
      removeEntry: (id) => set({ entries: get().entries.filter((e) => e.id !== id) }),
      removeEntries: (ids) => set({ entries: get().entries.filter((e) => !ids.includes(e.id)) }),
      upsertSupplement: (s) => {
        const list = get().supplements;
        set({ supplements: list.some((x) => x.id === s.id) ? list.map((x) => (x.id === s.id ? s : x)) : [...list, s] });
      },
      removeSupplement: (id) => set({ supplements: get().supplements.filter((s) => s.id !== id) }),
      toggleSkipped: (date, sid) => {
        const day = get().skipped[date] ?? [];
        const next = day.includes(sid) ? day.filter((x) => x !== sid) : [...day, sid];
        set({ skipped: { ...get().skipped, [date]: next } });
      },
      toggleFavourite: (foodId) => {
        const f = get().favourites;
        set({ favourites: f.includes(foodId) ? f.filter((x) => x !== foodId) : [foodId, ...f] });
      },
      saveCustomFood: (food) =>
        set({ customFoods: [food, ...get().customFoods.filter((f) => f.id !== food.id)] }),
      importBackup: (b) => set(upgradeActivity({ ...initial, ...b.data, geminiKey: get().geminiKey })),
      resetAll: () => set({ ...initial }),
      setGeminiKey: (geminiKey) => set({ geminiKey: geminiKey.trim() }),
      setWeek: (week) => set({ week }),
      setDayActivity: (date, patch) => {
        const all = { ...get().dayActivity };
        if (patch === null) delete all[date];
        else {
          const next: DayActivity = { ...all[date], ...patch };
          if (next.steps === undefined) delete next.steps;
          if (next.sessions === undefined) delete next.sessions;
          if (Object.keys(next).length) all[date] = next; else delete all[date];
        }
        set({ dayActivity: all });
      },
      hideWeekPrompt: () => set({ weekPromptHidden: true }),
      setWeight: (date, kg) => {
        const all = { ...get().weights };
        if (kg === null) delete all[date]; else all[date] = Math.round(kg * 10) / 10;
        set({ weights: all });
      },
      addWater: (date, ml) => {
        const all = { ...get().drinks };
        const v = Math.min(20000, Math.max(0, Math.round((all[date] ?? 0) + ml)));
        if (v === 0) delete all[date]; else all[date] = v;
        set({ drinks: all });
      },
      saveToLibrary: (barcode, s) => set({ supplementLibrary: { ...get().supplementLibrary, [barcode]: s } }),
    }),
    {
      name: 'nutriscape-v1',
      version: 2,
      storage: createJSONStorage(() => kv),
      // Each food's ~70 nutrient values are stored once, not once per log entry:
      // years of logging then stay well under a megabyte.
      partialize: (s) => ({ ...compact(s), geminiKey: s.geminiKey }) as unknown as AppState,
      merge: (persisted, current) => upgradeActivity({ ...current, ...expand(persisted as Compact) }),
      migrate: (old, version) => (version < 2 ? compact(old as AppState) : old) as unknown as AppState,
    },
  ),
);

function pushRecents(recents: AppState['recents'], added: Omit<LogEntry, 'id' | 'createdAt'>[]): AppState['recents'] {
  let next = recents;
  for (const e of added) next = [{ food: e.food, grams: e.grams, meal: e.meal }, ...next.filter((r) => r.food.id !== e.food.id)];
  return next.slice(0, 40);
}

export function makeBackup(): BackupFile {
  const s = useApp.getState();
  return {
    app: 'nutriscape',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      profile: s.profile,
      entries: s.entries,
      supplements: s.supplements,
      skipped: s.skipped,
      favourites: s.favourites,
      recents: s.recents,
      customFoods: s.customFoods,
      week: s.week,
      dayActivity: s.dayActivity,
      weights: s.weights,
      drinks: s.drinks,
      supplementLibrary: s.supplementLibrary,
      weekPromptHidden: s.weekPromptHidden,
    },
  };
}

export function isBackupFile(x: unknown): x is BackupFile {
  const b = x as BackupFile;
  return !!b && b.app === 'nutriscape' && b.version === 1 && typeof b.data === 'object' && Array.isArray(b.data.entries);
}

/** True once AsyncStorage has been read, so we don't flash onboarding. */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(useApp.persist.hasHydrated());
  useEffect(() => {
    const unsub = useApp.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useApp.persist.hasHydrated());
    return unsub;
  }, []);
  return hydrated;
}
