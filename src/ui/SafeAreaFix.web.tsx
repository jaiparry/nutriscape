/**
 * Some iPhones report a safe area of 0 to home-screen web apps even though the
 * page is drawn under the clock and Dynamic Island. When that happens, fall back
 * to the known size of those areas for the phone's screen, so headers and
 * buttons are never hidden. A real (non-zero) value from the phone always wins.
 */
import React, { ReactNode, useEffect, useMemo, useState } from 'react';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

type Fallback = { top: number; bottom: number };

export function iosFallbackInsets(): Fallback {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return { top: 0, bottom: 0 };
  const ua = navigator.userAgent;
  const ios = /iPhone|iPod/.test(ua);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches === true;
  if (!ios || !standalone) return { top: 0, bottom: 0 };
  const portrait = window.innerHeight >= window.innerWidth;
  if (!portrait) return { top: 0, bottom: 0 };
  const h = Math.max(screen.width, screen.height);
  // Height of the status bar area by screen height (points).
  const top = h >= 874 && h !== 932 ? 62   // 16 Pro / Pro Max / Air
    : h >= 852 ? 59                         // Dynamic Island: 14 Pro–16, 15, Plus / Pro Max
    : h >= 812 ? 47                         // notch phones
    : 20;                                   // home-button phones
  // Home indicator: only matters if the app actually reaches the bottom edge.
  const reachesBottom = window.innerHeight >= h - 2;
  const bottom = h >= 812 && reachesBottom ? 34 : 0;
  return { top, bottom };
}

export function SafeAreaFix({ children }: { children: ReactNode }) {
  const measured = useSafeAreaInsets();
  const [fb, setFb] = useState(iosFallbackInsets);
  useEffect(() => {
    const update = () => setFb(iosFallbackInsets());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => { window.removeEventListener('resize', update); window.removeEventListener('orientationchange', update); };
  }, []);
  const insets = useMemo(() => ({
    top: measured.top > 0 ? measured.top : fb.top,
    bottom: measured.bottom > 0 ? measured.bottom : fb.bottom,
    left: measured.left,
    right: measured.right,
  }), [measured.top, measured.bottom, measured.left, measured.right, fb.top, fb.bottom]);
  return <SafeAreaInsetsContext.Provider value={insets}>{children}</SafeAreaInsetsContext.Provider>;
}
