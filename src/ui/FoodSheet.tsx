/**
 * Choosing how much of a food, and seeing what it does for today before logging.
 * Used for new entries (Add screen) and for editing logged ones.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { categoryEmoji } from '../food/db.ts';
import { defaultServing } from '../food/resolve.ts';
import { formatAmount, NUTRIENTS } from '../nutrition/nutrients.ts';
import type { Target } from '../nutrition/targets.ts';
import { combinedAmount, MEALS } from '../nutrition/totals.ts';
import type { FoodSnapshot, Meal } from '../nutrition/totals.ts';
import { C, F, GROUP_GRADIENT, R, S } from '../theme/theme.ts';
import { Icon } from './icons.tsx';
import { Button, Chip, Pill, tap } from './kit.tsx';

interface Props {
  food: FoodSnapshot;
  grams?: number;
  meal: Meal;
  onMealChange?: (m: Meal) => void;
  /** Today's totals before this food (for the "what it adds" preview). */
  dayTotals: Record<string, number>;
  targets: Record<string, Target> | null;
  confirmLabel: string;
  onConfirm: (grams: number, meal: Meal) => void;
  /** Called on every change of amount, for screens that edit in place. */
  onGramsChange?: (grams: number) => void;
  favourite?: boolean;
  onToggleFavourite?: () => void;
  secondary?: React.ReactNode;
}

const MACROS: { id: string; label: string; color: string }[] = [
  { id: 'protein', label: 'Protein', color: '#2FE3D2' },
  { id: 'carbs', label: 'Carbs', color: '#5CC8FF' },
  { id: 'fat', label: 'Fat', color: '#FFD27A' },
  { id: 'fibre', label: 'Fibre', color: '#B7FF6B' },
];

const round = (n: number) => (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10);

export function FoodVisual({ food, size = 56 }: { food: FoodSnapshot; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (food.image && !failed) {
    return <Image source={{ uri: food.image }} onError={() => setFailed(true)} style={{ width: size, height: size, borderRadius: size * 0.28, backgroundColor: '#fff' }} resizeMode="contain" />;
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.28, backgroundColor: 'rgba(160,200,255,0.10)', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.5 }}>{categoryEmoji(food.category, food.name)}</Text>
    </View>
  );
}

export function FoodSheet({
  food, grams: initialGrams, meal, onMealChange, dayTotals, targets, confirmLabel, onConfirm, onGramsChange,
  favourite, onToggleFavourite, secondary,
}: Props) {
  const servings = food.servings ?? [];
  const unit = food.liquid ? 'ml' : 'g';
  const start = useMemo(() => {
    if (initialGrams) {
      const s = servings.find((x) => Math.abs(initialGrams / x.grams - Math.round(initialGrams / x.grams * 2) / 2) < 0.01 && initialGrams / x.grams <= 10);
      return s ? { serving: s, count: Math.round((initialGrams / s.grams) * 2) / 2 } : { serving: undefined, count: 1, grams: initialGrams };
    }
    const s = defaultServing(servings);
    return { serving: s, count: 1, grams: s ? undefined : 100 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [food.id]);

  const [serving, setServing] = useState(start.serving);
  const [count, setCount] = useState(start.count);
  const [gramsText, setGramsText] = useState(String(Math.round(start.grams ?? (start.serving ? start.serving.grams * start.count : 100))));
  const grams = Math.max(0, parseFloat(gramsText.replace(',', '.')) || 0);

  useEffect(() => { onGramsChange?.(grams); }, [grams]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickServing = (s: typeof serving) => {
    setServing(s);
    setCount(1);
    if (s) setGramsText(String(Math.round(s.grams)));
  };
  const step = (dir: 1 | -1) => {
    tap('select');
    if (serving && !(dir < 0 && count <= 0.5)) {
      const next = Math.max(0.5, count + dir * 0.5);
      setCount(next);
      setGramsText(String(Math.round(serving.grams * next)));
    } else {
      // Below half a serving, carry on in grams rather than stopping.
      if (serving) setServing(undefined);
      const inc = grams > 200 || (grams === 200 && dir > 0) ? 25 : grams > 20 || (grams === 20 && dir > 0) ? 10 : 5;
      const snapped = dir > 0 ? Math.floor(grams / inc) * inc + inc : Math.ceil(grams / inc) * inc - inc;
      setGramsText(String(Math.max(5, snapped)));
    }
  };

  const amount = (id: string) => ((food.per100[id] ?? 0) * grams) / 100;
  const kcal = amount('energy');

  // The nutrients this portion helps most with, and any limits it would push past.
  const impact = useMemo(() => {
    if (!targets) return { helps: [], warns: [] };
    const helps: { id: string; name: string; before: number; add: number; target: number; group: keyof typeof GROUP_GRADIENT; unit: string }[] = [];
    const warns: string[] = [];
    for (const n of NUTRIENTS) {
      const t = targets[n.id];
      if (!t || n.hidden || n.group === 'energy') continue;
      const add = combinedAmount(food.per100 as Record<string, number>, n.id, t.combinedWith) * grams / 100;
      if (!(add > 0)) continue;
      const before = combinedAmount(dayTotals, n.id, t.combinedWith);
      if (t.max !== undefined && before + add > t.max && before <= t.max) warns.push(`Takes you over your ${n.name.toLowerCase()} limit (${formatAmount(t.max, n.unit)})`);
      if ((t.kind === 'reach' || t.kind === 'range') && t.target && n.group !== 'macros' && n.group !== 'other' && n.id !== 'fat') {
        helps.push({ id: n.id, name: n.short ?? n.name, before, add, target: t.target, group: n.group, unit: n.unit });
      }
    }
    // Rank by how much of what's still missing today this portion covers.
    const gapFilled = (h: (typeof helps)[number]) => Math.min(h.add, Math.max(0, h.target - h.before)) / h.target;
    helps.sort((a, b) => gapFilled(b) - gapFilled(a) || b.add / b.target - a.add / a.target);
    return { helps: helps.filter((h) => gapFilled(h) > 0.01).slice(0, 6), warns };
  }, [targets, food, grams, dayTotals]);

  const estCount = food.estimated?.length ?? 0;

  return (
    <View>
      <View style={{ flexDirection: 'row', gap: S.md, alignItems: 'center' }}>
        <FoodVisual food={food} />
        <View style={{ flex: 1 }}>
          <Text style={F.title} numberOfLines={3}>{food.name}</Text>
          {food.brand ? <Text style={F.small}>{food.brand}</Text> : null}
        </View>
        {onToggleFavourite ? (
          <Pressable hitSlop={12} onPress={() => { tap('select'); onToggleFavourite(); }} accessibilityLabel={favourite ? 'Remove from favourites' : 'Add to favourites'}>
            <Icon name={favourite ? 'starFill' : 'star'} color={favourite ? '#FFD27A' : C.textDim} size={24} />
          </Pressable>
        ) : null}
      </View>

      {servings.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: S.lg, marginHorizontal: -S.lg }} contentContainerStyle={{ gap: S.sm, paddingHorizontal: S.lg }}>
          {servings.map((s) => <Chip key={s.label} label={s.label} selected={serving?.label === s.label} onPress={() => pickServing(s)} />)}
          <Chip label={`Custom (${unit})`} selected={!serving} onPress={() => pickServing(undefined)} />
        </ScrollView>
      )}

      <View style={styles.amountRow}>
        <Pressable onPress={() => step(-1)} hitSlop={8} style={styles.stepBtn} accessibilityLabel="Less"><Icon name="minus" /></Pressable>
        <View style={{ flex: 1, minWidth: 0, alignItems: 'center', overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, maxWidth: '100%' }}>
            <TextInput
              value={gramsText}
              onChangeText={(t) => { setGramsText(t.replace(/[^\d.,]/g, '')); setServing(undefined); }}
              keyboardType="decimal-pad"
              selectTextOnFocus
              style={styles.gramsInput}
              accessibilityLabel={`Amount in ${unit}`}
            />
            <Text style={{ color: C.textDim, fontSize: 18 }}>{unit}</Text>
          </View>
          <Text style={F.small}>{serving ? `${count === 1 ? '' : `${count} × `}${serving.label}` : 'Type an amount or use − / +'}</Text>
        </View>
        <Pressable onPress={() => step(1)} hitSlop={8} style={styles.stepBtn} accessibilityLabel="More"><Icon name="plus" /></Pressable>
      </View>

      {onMealChange && (
        <View style={{ flexDirection: 'row', gap: S.sm, flexWrap: 'wrap', marginTop: S.md }}>
          {MEALS.map((m) => <Chip key={m.id} label={m.title} selected={meal === m.id} onPress={() => onMealChange(m.id)} />)}
        </View>
      )}

      <View style={styles.summary}>
        <View style={{ alignItems: 'center', minWidth: 76 }}>
          <Text style={[F.hero, F.num, { color: C.aurora, fontSize: 30 }]}>{Math.round(kcal)}</Text>
          <Text style={F.tiny}>kcal</Text>
        </View>
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}>
          {MACROS.map((m) => (
            <View key={m.id} style={{ alignItems: 'center' }}>
              <Text style={[F.heading, F.num, { color: m.color }]}>{round(amount(m.id))}g</Text>
              <Text style={F.tiny}>{m.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {impact.warns.map((w) => (
        <View key={w} style={styles.warn}><Icon name="info" size={16} color={C.over} /><Text style={[F.small, { color: C.text, flex: 1 }]}>{w}</Text></View>
      ))}

      {impact.helps.length > 0 && (
        <View style={{ marginTop: S.lg }}>
          <Text style={[F.tiny, { marginBottom: S.sm }]}>Fills today’s gaps</Text>
          {impact.helps.map((h) => {
            const before = Math.min(1, h.before / h.target);
            const after = Math.min(1, (h.before + h.add) / h.target);
            const [c1] = GROUP_GRADIENT[h.group];
            return (
              <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, marginBottom: 8 }}>
                <Text style={[F.small, { width: 96, color: C.text }]} numberOfLines={1}>{h.name}</Text>
                <View style={styles.miniTrack}>
                  <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${before * 100}%`, backgroundColor: c1, opacity: 0.35, borderRadius: 99 }} />
                  <View style={{ position: 'absolute', left: `${before * 100}%`, top: 0, bottom: 0, width: `${Math.max(0.01, after - before) * 100}%`, backgroundColor: c1, borderRadius: 99 }} />
                </View>
                <Text style={[F.small, F.num, { width: 48, textAlign: 'right', color: c1 }]}>+{Math.round((h.add / h.target) * 100)}%</Text>
              </View>
            );
          })}
        </View>
      )}

      {estCount > 0 && (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: S.md, alignItems: 'flex-start' }}>
          <Pill text="EST." />
          <Text style={[F.small, { flex: 1 }]}>
            {food.estimatedFrom
              ? `The label lists the basics; ${estCount} other values are estimated from “${food.estimatedFrom}”.`
              : `${estCount} values for this food are estimated from similar foods.`}
          </Text>
        </View>
      )}

      <Button title={confirmLabel} onPress={() => grams > 0 && onConfirm(grams, meal)} disabled={grams <= 0} style={{ marginTop: S.xl }} />
      {secondary}
    </View>
  );
}

const styles = StyleSheet.create({
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, marginTop: S.lg, padding: S.sm, borderRadius: R.md, backgroundColor: 'rgba(160,200,255,0.06)', borderWidth: 1, borderColor: C.glassBorder },
  stepBtn: { width: 48, height: 48, zIndex: 2, borderRadius: 24, backgroundColor: 'rgba(160,200,255,0.10)', alignItems: 'center', justifyContent: 'center' },
  gramsInput: { color: C.text, fontSize: 34, fontWeight: '700', width: 120, maxWidth: '100%', textAlign: 'center', padding: 0, fontVariant: ['tabular-nums'] },
  summary: { flexDirection: 'row', alignItems: 'center', gap: S.lg, marginTop: S.lg, padding: S.lg, borderRadius: R.md, backgroundColor: 'rgba(92,255,176,0.06)', borderWidth: 1, borderColor: 'rgba(92,255,176,0.18)' },
  warn: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: S.md, padding: S.md, borderRadius: R.sm, backgroundColor: 'rgba(255,84,112,0.10)' },
  miniTrack: { flex: 1, height: 8, borderRadius: 99, backgroundColor: C.track, overflow: 'hidden' },
});
