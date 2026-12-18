/**
 * App state, persisted on-device with AsyncStorage (localStorage on web).
 * Nothing leaves the device.
 */
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Profile } from '../nutrition/targets.ts';
import type { FoodSnapshot, LogEntry, Meal, Supplement } from '../nutrition/totals.ts';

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

  setProfile: (p: Profile) => void;
  addEntry: (e: Omit<LogEntry, 'id' | 'createdAt'>) => LogEntry;
  updateEntry: (id: string, patch: Partial<Pick<LogEntry, 'grams' | 'meal' | 'date'>>) => void;
  removeEntry: (id: string) => void;
  upsertSupplement: (s: Supplement) => void;
  removeSupplement: (id: string) => void;
  toggleSkipped: (date: string, supplementId: string) => void;
  toggleFavourite: (foodId: string) => void;
  saveCustomFood: (f: FoodSnapshot) => void;
  importBackup: (data: BackupFile) => void;
  resetAll: () => void;
}

export interface BackupFile {
  app: 'nutriscape';
  version: 1;
  exportedAt: string;
  data: Pick<AppState, 'profile' | 'entries' | 'supplements' | 'skipped' | 'favourites' | 'recents' | 'customFoods'>;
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
};

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      ...initial,
      setProfile: (profile) => set({ profile }),
      addEntry: (e) => {
        const entry: LogEntry = { ...e, id: uid(), createdAt: Date.now() };
        const recents = [
          { food: e.food, grams: e.grams, meal: e.meal },
          ...get().recents.filter((r) => r.food.id !== e.food.id),
        ].slice(0, 40);
        set({ entries: [...get().entries, entry], recents });
        return entry;
      },
      updateEntry: (id, patch) =>
        set({ entries: get().entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) }),
      removeEntry: (id) => set({ entries: get().entries.filter((e) => e.id !== id) }),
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
      importBackup: (b) => set({ ...initial, ...b.data }),
      resetAll: () => set({ ...initial }),
    }),
    {
      name: 'nutriscape-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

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
