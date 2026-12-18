/**
 * One nutrient's progress bar.
 *
 * How the bar is scaled depends on the kind of target:
 *  reach – 100% width = your target. A tick marks the minimum. Overshooting fills it and glows.
 *  limit – 100% width = the upper limit. Turns amber near it, red past it.
 *  range – the target sits at ~80% width with min/max ticks either side.
 */
import React, { memo, useId } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { formatAmount, NutrientDef } from '../nutrition/nutrients.ts';
import { Status, statusFor, Target } from '../nutrition/targets.ts';
import { C, F, GROUP_GRADIENT, S, STATUS_COLOR } from '../theme/theme.ts';
import { Pill } from './kit.tsx';

export interface BarProps {
  def: NutrientDef;
  amount: number;
  target?: Target;
  supplementAmount?: number;
  estimated?: boolean;
  onPress?: () => void;
  compact?: boolean;
}

function geometry(amount: number, t?: Target) {
  if (!t || t.kind === 'info') return { fill: 0, ticks: [] as { at: number; color: string }[] };
  if (t.kind === 'limit') {
    const max = t.max ?? 1;
    return { fill: amount / max, ticks: [] };
  }
  if (t.kind === 'range') {
    const domain = (t.max ?? (t.target ?? 1) * 1.25) * 1.0;
    const ticks = [];
    if (t.min) ticks.push({ at: t.min / domain, color: 'rgba(255,255,255,0.35)' });
    if (t.max) ticks.push({ at: 0.999, color: C.over });
    return { fill: amount / domain, ticks };
  }
  const target = t.target ?? 1;
  const ticks = t.min ? [{ at: t.min / target, color: 'rgba(255,255,255,0.35)' }] : [];
  return { fill: amount / target, ticks };
}

export function supplementOver(t: Target | undefined, supp = 0) {
  return !!t?.supplementMax && supp > t.supplementMax;
}

export function barStatus(amount: number, t: Target | undefined, supp = 0): Status {
  if (supplementOver(t, supp)) return 'over';
  return statusFor(amount, t);
}

function rightLabel(def: NutrientDef, amount: number, t?: Target) {
  const a = formatAmount(amount, def.unit);
  if (!t || t.kind === 'info') return t?.target ? `${a} · ~${formatAmount(t.target, def.unit)}` : a;
  if (t.kind === 'limit') return `${a} / max ${formatAmount(t.max ?? 0, def.unit)}`;
  return `${a} / ${formatAmount(t.target ?? 0, def.unit)}`;
}

export const NutrientBar = memo(function NutrientBar({ def, amount, target, supplementAmount = 0, estimated, onPress, compact }: BarProps) {
  const status = barStatus(amount, target, supplementAmount);
  const { fill, ticks } = geometry(amount, target);
  const [g0, g1] = GROUP_GRADIENT[def.group];
  const useStatusColor = status === 'over' || status === 'high' || target?.kind === 'limit';
  const c0 = useStatusColor ? STATUS_COLOR[status] : g0;
  const c1 = useStatusColor ? STATUS_COLOR[status] : g1;
  const width = Math.max(0, Math.min(fill, 1));
  const overTarget = target?.kind === 'reach' && fill > 1;
  const gid = `g-${def.id}-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${def.name}: ${rightLabel(def, amount, target)}`}
      style={({ pressed }) => [styles.row, compact && { paddingVertical: 7 }, pressed && { opacity: 0.6 }]}
    >
      <View style={styles.top}>
        <View style={styles.nameWrap}>
          <View style={[styles.dot, { backgroundColor: STATUS_COLOR[status] }]} />
          <Text style={styles.name} numberOfLines={1}>{def.short && compact ? def.short : def.name}</Text>
          {estimated ? <Pill text="EST." /> : null}
          {supplementOver(target, supplementAmount) ? <Pill text="SUPPLEMENTS HIGH" color={C.over} bg="rgba(255,84,112,0.14)" /> : null}
        </View>
        <Text style={[styles.value, F.num]} numberOfLines={1}>{rightLabel(def, amount, target)}</Text>
      </View>
      {target && target.kind !== 'info' ? (
        <View style={styles.track}>
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={c0} stopOpacity="0.85" />
                <Stop offset="1" stopColor={c1} stopOpacity="1" />
              </LinearGradient>
            </Defs>
            {width > 0 && <Rect x="0" y="0" width={`${width * 100}%`} height="100%" rx="4" fill={`url(#${gid})`} />}
          </Svg>
          {ticks.map((tk, i) => (
            <View key={i} style={[styles.tick, { left: `${Math.min(tk.at, 0.995) * 100}%`, backgroundColor: tk.color }]} />
          ))}
          {overTarget && <View style={[styles.glow, { shadowColor: c1, backgroundColor: c1 }]} />}
        </View>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { paddingVertical: 10 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7, gap: S.sm },
  nameWrap: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  name: { color: C.text, fontSize: 15, fontWeight: '500', flexShrink: 1 },
  value: { color: C.textDim, fontSize: 13 },
  track: { height: 8, borderRadius: 4, backgroundColor: C.track, overflow: 'visible' },
  tick: { position: 'absolute', top: -2, width: 2, height: 12, borderRadius: 1 },
  glow: { position: 'absolute', right: -1, top: -1, width: 10, height: 10, borderRadius: 5, opacity: 0.9, shadowOpacity: 0.9, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
});
