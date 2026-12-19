/**
 * Safe areas for the web app, measured directly instead of trusting the
 * library (which reported 0 inside the app on iPhone).
 *
 * iPhone home-screen web apps currently (iOS 27) draw the page from the very
 * top of the screen, under the clock, but stop it 59pt short of the bottom.
 * iOS fills that strip itself. So:
 *  - top: the real status-bar height (from CSS env(), or a per-model fallback);
 *  - bottom: only the part of the home-indicator area that actually overlaps
 *    the page, which in that situation is none.
 */
import React, { ReactNode, useEffect, useState } from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

type Insets = { top: number; bottom: number; left: number; right: number };

let probe: HTMLDivElement | null = null;
function envInsets(): Insets {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(probe);
  }
  const cs = getComputedStyle(probe);
  const n = (v: string) => Math.round(parseFloat(v) || 0);
  return { top: n(cs.paddingTop), bottom: n(cs.paddingBottom), left: n(cs.paddingLeft), right: n(cs.paddingRight) };
}

export function computeInsets(): Insets {
  if (typeof window === 'undefined' || typeof document === 'undefined') return { top: 0, bottom: 0, left: 0, right: 0 };
  const env = envInsets();
  const ios = /iPhone|iPod/.test(navigator.userAgent);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches === true;
  if (!ios || !standalone) return env;

  const portrait = window.innerHeight >= window.innerWidth;
  const screenH = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  let top = env.top;
  if (!top && portrait) {
    const h = screenH;
    top = h >= 874 && h !== 932 ? 62 : h >= 852 ? 59 : h >= 812 ? 47 : 20;
  }
  // How far the page stops short of the bottom of the screen.
  const gap = Math.max(0, screenH - window.innerHeight);
  const homeIndicator = env.bottom || (portrait && screenH >= 812 ? 34 : 0);
  const bottom = Math.max(0, homeIndicator - gap);
  return { top, bottom, left: env.left, right: env.right };
}

export function SafeAreaFix({ children }: { children: ReactNode }) {
  const [insets, setInsets] = useState<Insets>(computeInsets);
  useEffect(() => {
    const update = () => setInsets((old) => {
      const n = computeInsets();
      return n.top === old.top && n.bottom === old.bottom && n.left === old.left && n.right === old.right ? old : n;
    });
    const t1 = setTimeout(update, 300);
    const t2 = setTimeout(update, 1500);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      clearTimeout(t1); clearTimeout(t2);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
  return <SafeAreaInsetsContext.Provider value={insets}>{children}</SafeAreaInsetsContext.Provider>;
}
