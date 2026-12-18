import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { C, F } from '../theme/theme.ts';

/** Tween a number towards `to` over `ms` using requestAnimationFrame (works on web and native). */
export function useTween(to: number, ms = 900) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = Date.now();
    const a = from.current;
    let raf = 0;
    const step = () => {
      const t = Math.min((Date.now() - start) / ms, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const cur = a + (to - a) * eased;
      from.current = cur;
      setV(cur);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return v;
}

/** The hero calorie ring. Fills with aurora colours; turns red past the upper bound. */
export function EnergyRing({ eaten, target, max, size = 188 }: { eaten: number; target: number; max: number; size?: number }) {
  const stroke = 14;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const frac = target > 0 ? eaten / target : 0;
  const over = eaten > max;
  const progress = useTween(Math.min(frac, 1));
  const dashOffset = circ * (1 - progress);
  const left = Math.round(target - eaten);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
        <Defs>
          <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={over ? C.over : C.aurora} />
            <Stop offset="0.6" stopColor={over ? C.high : C.auroraTeal} />
            <Stop offset="1" stopColor={over ? C.over : C.auroraViolet} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ring)"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={dashOffset}
        />
      </Svg>
      <Text style={[F.hero, F.num, { fontSize: 38 }]}>{Math.round(eaten).toLocaleString('en-GB')}</Text>
      <Text style={[F.small, { marginTop: -2 }]}>of {target.toLocaleString('en-GB')} kcal</Text>
      <Text style={{ marginTop: 6, color: over ? C.over : left >= 0 ? C.aurora : C.high, fontWeight: '600', fontSize: 13 }}>
        {left >= 0 ? `${left.toLocaleString('en-GB')} left` : `${(-left).toLocaleString('en-GB')} over`}
      </Text>
    </View>
  );
}
