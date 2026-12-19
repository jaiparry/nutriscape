/**
 * Whether this copy of the web app can open with no signal: the service worker
 * is active and the app shell is saved in its cache. On iPhone the home-screen
 * icon and a Safari tab keep separate copies, so we also report which one this is.
 */
import { useEffect, useState } from 'react';

export type OfflineState = 'ready' | 'preparing' | 'unsupported' | 'dev';

const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '');

async function check(): Promise<OfflineState> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || typeof caches === 'undefined') return 'unsupported';
  if (location.hostname === 'localhost') return 'dev';
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg?.active) return 'preparing';
  const keys = (await caches.keys()).filter((k) => k.startsWith('nutriscape-'));
  for (const k of keys) {
    if (await (await caches.open(k)).match(`${base}/`)) return 'ready';
  }
  return 'preparing';
}

export function useOfflineStatus() {
  const [state, setState] = useState<OfflineState>('preparing');
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const run = async () => {
      const s = await check().catch(() => 'unsupported' as const);
      if (!alive) return;
      setState(s);
      if (s === 'preparing') timer = setTimeout(run, 2000);
    };
    run();
    navigator.serviceWorker?.addEventListener?.('controllerchange', run);
    return () => { alive = false; clearTimeout(timer); navigator.serviceWorker?.removeEventListener?.('controllerchange', run); };
  }, []);
  const homeScreen = typeof window !== 'undefined' && (
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches === true
  );
  return { state, homeScreen };
}
