/**
 * The living backdrop: a night sky over Icelandic mountains with a slowly
 * drifting aurora, twinkling stars and a still lake reflecting it all.
 *
 * Drawn entirely in SVG from code: crisp at any size, tiny to ship, and ours.
 * Layers move at different speeds as content scrolls (parallax) via ScrollContext.
 */
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, Platform, StyleSheet, View } from 'react-native';

const NATIVE = Platform.OS !== 'web';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { C } from './theme.ts';

export const ScrollContext = createContext<Animated.Value>(new Animated.Value(0));
export const useScrollY = () => useContext(ScrollContext);

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function useLoop(duration: number, delay = 0) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
        Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [v, duration, delay]);
  return v;
}

// ── Shapes ────────────────────────────────────────────────────────────

/** A wavy aurora band across the sky, plus its vertical "curtain" rays. */
function ribbon(w: number, h: number, seed: number, baseY: number, amp: number, thickness: number) {
  const rnd = mulberry32(seed);
  const phase = rnd() * Math.PI * 2;
  const freq = 1.2 + rnd() * 0.8;
  const steps = 36;
  const lower: [number, number][] = [];
  const upper: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const x = -w * 0.15 + (w * 1.3 * i) / steps;
    const t = i / steps;
    const y = baseY + Math.sin(t * Math.PI * freq + phase) * amp + Math.sin(t * Math.PI * 5 + phase * 2) * amp * 0.25;
    const th = thickness * (0.55 + 0.45 * Math.sin(t * Math.PI * 2.3 + phase));
    lower.push([x, y]);
    upper.push([x, y - th]);
  }
  const toD = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const d = `${toD(lower)} ${toD(upper.reverse()).replace(/^M/, 'L')} Z`;
  const rays = lower.flatMap(([x, y], i) => {
    const n = 3;
    return Array.from({ length: n }, (_, k) => {
      const rx = x + (k * w * 1.3) / steps / n;
      const len = thickness * (0.6 + rnd() * 0.9);
      return { x: rx, y1: y + 4, y2: y - len, o: 0.25 + rnd() * 0.5, key: `${i}-${k}` };
    });
  });
  return { d, rays };
}

/** A jagged ridge line. `peaks` are [x fraction, height fraction] control points. */
function ridge(w: number, h: number, peaks: [number, number][], seed: number, jag: number) {
  const rnd = mulberry32(seed);
  const pts: [number, number][] = [];
  for (let i = 0; i < peaks.length - 1; i++) {
    const [x0, y0] = peaks[i];
    const [x1, y1] = peaks[i + 1];
    const segs = 6;
    for (let s = 0; s < segs; s++) {
      const t = s / segs;
      const x = (x0 + (x1 - x0) * t) * w;
      const y = h - (y0 + (y1 - y0) * t) * h + (s === 0 ? 0 : (rnd() - 0.5) * jag);
      pts.push([x, y]);
    }
  }
  const [lx, ly] = peaks[peaks.length - 1];
  pts.push([lx * w, h - ly * h]);
  const d = `M0,${h} ` + pts.map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join(' ') + ` L${w},${h} Z`;
  return { d, pts };
}

/** Snow caps: short strokes hugging the ridge near each summit. */
function snowCaps(pts: [number, number][], h: number, threshold: number) {
  const paths: string[] = [];
  let cur: string[] = [];
  for (const [x, y] of pts) {
    if (y < h * (1 - threshold)) cur.push(`${cur.length ? 'L' : 'M'}${x.toFixed(1)},${(y + 1).toFixed(1)}`);
    else if (cur.length) { if (cur.length > 1) paths.push(cur.join(' ')); cur = []; }
  }
  if (cur.length > 1) paths.push(cur.join(' '));
  return paths;
}

// ── Component ─────────────────────────────────────────────────────────

export function AuroraBackground({ dim = 0 }: { dim?: number }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const scrollY = useScrollY();
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (Math.abs(width - size.w) > 1 || Math.abs(height - size.h) > 1) setSize({ w: width, h: height });
  };

  const drift1 = useLoop(16000);
  const drift2 = useLoop(21000, 1500);
  const pulse1 = useLoop(7000);
  const pulse2 = useLoop(9000, 2000);
  const twinkle = useLoop(2600);

  const { w, h } = size;
  const scene = useMemo(() => {
    if (!w || !h) return null;
    const rnd = mulberry32(7);
    const stars = Array.from({ length: Math.round((w * h) / 4200) }, () => ({
      x: rnd() * w,
      y: rnd() * h * 0.7,
      r: rnd() < 0.08 ? 1.4 + rnd() * 0.6 : 0.4 + rnd() * 0.8,
      o: 0.25 + rnd() * 0.7,
      g: rnd() < 0.35 ? 1 : 0,
    }));
    const skyH = h * 0.62;
    const a1 = ribbon(w, skyH, 3, skyH * 0.62, skyH * 0.12, skyH * 0.3);
    const a2 = ribbon(w, skyH, 11, skyH * 0.45, skyH * 0.1, skyH * 0.22);
    const a3 = ribbon(w, skyH, 23, skyH * 0.78, skyH * 0.06, skyH * 0.18);

    // Mountains occupy the bottom of the screen; height scales with width but is capped.
    const mh = Math.min(h * 0.46, Math.max(w * 0.72, 300));
    const far = ridge(w, mh, [[0, 0.55], [0.08, 0.62], [0.18, 0.5], [0.3, 0.78], [0.42, 0.58], [0.55, 0.7], [0.68, 0.52], [0.8, 0.66], [0.92, 0.57], [1, 0.62]], 5, mh * 0.035);
    // Mid ridge with a steep, arrowhead peak on the left (the classic Icelandic silhouette).
    const mid = ridge(w, mh, [[0, 0.32], [0.06, 0.36], [0.14, 0.62], [0.2, 0.7], [0.26, 0.6], [0.34, 0.38], [0.5, 0.3], [0.64, 0.42], [0.74, 0.5], [0.86, 0.36], [1, 0.4]], 9, mh * 0.025);
    const near = ridge(w, mh, [[0, 0.2], [0.15, 0.26], [0.3, 0.18], [0.5, 0.14], [0.7, 0.2], [0.85, 0.27], [1, 0.22]], 13, mh * 0.015);
    return {
      stars, skyH, a1, a2, a3, mh, far, mid, near,
      farSnow: snowCaps(far.pts, mh, 0.6),
      midSnow: snowCaps(mid.pts, mh, 0.55),
    };
  }, [w, h]);

  const par = (k: number, max: number) =>
    scrollY.interpolate({ inputRange: [0, 1000], outputRange: [0, -max * k * 10], extrapolate: 'clamp' });
  const tx = (v: Animated.Value, dist: number) => v.interpolate({ inputRange: [0, 1], outputRange: [-dist, dist] });
  const op = (v: Animated.Value, a: number, b: number) => v.interpolate({ inputRange: [0, 1], outputRange: [a, b] });

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} onLayout={onLayout} pointerEvents="none">
      {scene && (
        <>
          {/* Sky */}
          <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={C.skyTop} />
                <Stop offset="0.45" stopColor={C.skyMid} />
                <Stop offset="0.75" stopColor={C.skyLow} />
                <Stop offset="1" stopColor={C.horizon} />
              </LinearGradient>
              <RadialGradient id="glow" cx="0.5" cy="0.55" rx="0.7" ry="0.45">
                <Stop offset="0" stopColor={C.aurora} stopOpacity="0.10" />
                <Stop offset="1" stopColor={C.aurora} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width={w} height={h} fill="url(#sky)" />
            <Rect x="0" y="0" width={w} height={h} fill="url(#glow)" />
            <G>
              {scene.stars.filter((s) => !s.g).map((s, i) => (
                <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={s.o} />
              ))}
            </G>
          </Svg>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: op(twinkle, 0.3, 1) }]}>
            <Svg width={w} height={h}>
              {scene.stars.filter((s) => s.g).map((s, i) => (
                <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#E8F6FF" opacity={s.o} />
              ))}
            </Svg>
          </Animated.View>

          {/* Aurora ribbons */}
          {[
            { a: scene.a2, colors: [C.auroraViolet, C.auroraPink], drift: drift2, pulse: pulse2, dist: 24, range: [0.35, 0.7], k: 0.3 },
            { a: scene.a1, colors: [C.aurora, C.auroraTeal], drift: drift1, pulse: pulse1, dist: 34, range: [0.55, 0.95], k: 0.4 },
            { a: scene.a3, colors: [C.auroraTeal, C.aurora], drift: drift2, pulse: pulse1, dist: 18, range: [0.3, 0.6], k: 0.5 },
          ].map(({ a, colors, drift, pulse, dist, range, k }, i) => (
            <Animated.View
              key={i}
              style={[
                StyleSheet.absoluteFill,
                { opacity: op(pulse, range[0], range[1]), transform: [{ translateX: tx(drift, dist) }, { translateY: par(k, 6) }] },
              ]}
            >
              <Svg width={w} height={scene.skyH}>
                <Defs>
                  <LinearGradient id={`rib${i}`} x1="0" y1="1" x2="0" y2="0">
                    <Stop offset="0" stopColor={colors[0]} stopOpacity="0" />
                    <Stop offset="0.12" stopColor={colors[0]} stopOpacity="0.55" />
                    <Stop offset="0.45" stopColor={colors[1]} stopOpacity="0.28" />
                    <Stop offset="1" stopColor={colors[1]} stopOpacity="0" />
                  </LinearGradient>
                  <LinearGradient id={`ray${i}`} x1="0" y1="1" x2="0" y2="0">
                    <Stop offset="0" stopColor={colors[0]} stopOpacity="0" />
                    <Stop offset="0.15" stopColor={colors[0]} stopOpacity="0.8" />
                    <Stop offset="1" stopColor={colors[1]} stopOpacity="0" />
                  </LinearGradient>
                </Defs>
                <Path d={a.d} fill={`url(#rib${i})`} />
                <G>
                  {a.rays.map((r) => (
                    <Rect key={r.key} x={r.x} y={r.y2} width={1.4} height={r.y1 - r.y2} fill={`url(#ray${i})`} opacity={r.o * 0.45} />
                  ))}
                </G>
              </Svg>
            </Animated.View>
          ))}

          {/* Mountains + lake, anchored to the bottom */}
          <Animated.View style={{ position: 'absolute', left: 0, right: 0, bottom: -60, height: scene.mh + 60, transform: [{ translateY: par(0.6, 6) }] }}>
            <Svg width={w} height={scene.mh}>
              <Defs>
                <LinearGradient id="farG" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#1E3B63" />
                  <Stop offset="1" stopColor="#0E2140" />
                </LinearGradient>
              </Defs>
              <Path d={scene.far.d} fill="url(#farG)" />
              {scene.farSnow.map((d, i) => (
                <Path key={i} d={d} stroke="#CFE6FF" strokeOpacity={0.35} strokeWidth={2} fill="none" strokeLinejoin="round" />
              ))}
            </Svg>
            <View style={{ height: 60, backgroundColor: '#0E2140' }} />
          </Animated.View>
          <Animated.View style={{ position: 'absolute', left: 0, right: 0, bottom: -60, height: scene.mh + 60, transform: [{ translateY: par(0.9, 6) }] }}>
            <Svg width={w} height={scene.mh}>
              <Defs>
                <LinearGradient id="midG" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#11264A" />
                  <Stop offset="1" stopColor="#081631" />
                </LinearGradient>
              </Defs>
              <Path d={scene.mid.d} fill="url(#midG)" />
              {scene.midSnow.map((d, i) => (
                <Path key={i} d={d} stroke="#E4F1FF" strokeOpacity={0.5} strokeWidth={2.2} fill="none" strokeLinejoin="round" />
              ))}
            </Svg>
            <View style={{ height: 60, backgroundColor: '#081631' }} />
          </Animated.View>
          <Animated.View style={{ position: 'absolute', left: 0, right: 0, bottom: -60, height: scene.mh + 60, transform: [{ translateY: par(1.2, 6) }] }}>
            <Svg width={w} height={scene.mh}>
              <Defs>
                <LinearGradient id="lake" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#0B2A3E" />
                  <Stop offset="0.3" stopColor="#061626" />
                  <Stop offset="1" stopColor="#030A14" />
                </LinearGradient>
                <LinearGradient id="refl" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={C.aurora} stopOpacity="0.22" />
                  <Stop offset="1" stopColor={C.aurora} stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Path d={scene.near.d} fill="#050E1E" />
              {/* Lake surface with a soft aurora reflection */}
              <Rect x="0" y={scene.mh * 0.84} width={w} height={scene.mh * 0.16} fill="url(#lake)" />
              <Rect x={w * 0.15} y={scene.mh * 0.84} width={w * 0.7} height={scene.mh * 0.1} fill="url(#refl)" />
              {Array.from({ length: 7 }, (_, i) => (
                <Line key={i} x1={w * (0.2 + i * 0.09)} x2={w * (0.26 + i * 0.09)} y1={scene.mh * (0.87 + (i % 3) * 0.03)} y2={scene.mh * (0.87 + (i % 3) * 0.03)} stroke="#BFFFE5" strokeOpacity={0.12} strokeWidth={1} />
              ))}
            </Svg>
            <View style={{ height: 60, backgroundColor: '#030A14' }} />
          </Animated.View>

          {dim > 0 && <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(3,6,15,${dim})` }]} />}
        </>
      )}
    </View>
  );
}
