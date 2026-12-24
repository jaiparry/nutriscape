/**
 * Water on the Today screen: − / + 500 ml, or type any amount to add.
 * Drinks count together with the water in food and in drinks you log as food.
 */
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { formatAmount } from '../nutrition/nutrients.ts';
import { type LogEntry } from '../nutrition/totals.ts';
import { useApp } from '../state/store.ts';
import { C, F, R, S } from '../theme/theme.ts';
import { Icon } from './icons.tsx';
import { Button, Field, Glass, tap } from './kit.tsx';

const STEP = 500;

export function WaterCard({ date, total, drinks, target, entries = [] }: { date: string; total: number; drinks: number; target?: number; entries?: LogEntry[] }) {
  const addWater = useApp((s) => s.addWater);
  const [typed, setTyped] = useState('');
  const [showAll, setShowAll] = useState(false);
  // Water from each logged food or drink, biggest first (foods with no water figure are left out).
  const perFood = entries
    .map((e) => ({ id: e.id, name: e.food.name, grams: e.grams, unit: e.food.liquid ? 'ml' : 'g', ml: ((e.food.per100.water ?? 0) * e.grams) / 100 }))
    .filter((x) => x.ml >= 1)
    .sort((a, b) => b.ml - a.ml);
  const noFigure = entries.filter((e) => e.food.per100.water === undefined).length;
  const shownFoods = showAll ? perFood : perFood.slice(0, 5);
  const ml = (v: number) => `${formatAmount(v, 'ml')}`;
  const fromFood = Math.max(0, total - drinks);
  const frac = target ? Math.min(total / target, 1) : 0;
  const typedN = Math.round(parseFloat(typed.replace(',', '.')));
  const canAdd = Number.isFinite(typedN) && typedN > 0;

  const step = (sign: 1 | -1) => { tap('select'); addWater(date, sign * STEP); };
  const addTyped = () => { if (!canAdd) return; tap('success'); addWater(date, typedN); setTyped(''); };

  return (
    <Glass>
      <Pressable onPress={() => router.push(`/nutrient/water?date=${date}`)} style={styles.head} accessibilityRole="button" accessibilityLabel="Water details">
        <Icon name="drop" size={18} color={C.auroraTeal} />
        <Text style={[F.heading, { flex: 1, marginLeft: S.sm }]}>Water</Text>
        <Text style={[F.small, F.num]}>{ml(total)}{target ? ` / ${ml(target)}` : ''}</Text>
      </Pressable>
      <View style={styles.track}><View style={[styles.fill, { width: `${frac * 100}%` }]} /></View>

      <View style={styles.stepRow}>
        <Pressable onPress={() => step(-1)} disabled={drinks <= 0} accessibilityLabel={`Take off ${STEP} ml`} hitSlop={6}
          style={[styles.stepBtn, drinks <= 0 && { opacity: 0.35 }]}>
          <Icon name="minus" size={20} color={C.text} strokeWidth={2.4} />
        </Pressable>
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={[F.title, F.num, { fontSize: 26 }]}>{ml(drinks)}</Text>
          <Text style={F.small}>drunk today · {STEP} ml a tap</Text>
        </View>
        <Pressable onPress={() => step(1)} accessibilityLabel={`Add ${STEP} ml`} hitSlop={6} style={[styles.stepBtn, styles.stepPlus]}>
          <Icon name="plus" size={20} color="#04231A" strokeWidth={2.6} />
        </Pressable>
      </View>

      <View style={styles.typeRow}>
        <View style={{ flex: 1 }}>
          <Field value={typed} onChangeText={(t) => setTyped(t.replace(/[^\d.,]/g, ''))} keyboardType="number-pad" placeholder="Other amount (ml)"
            returnKeyType="done" onSubmitEditing={addTyped} accessibilityLabel="Water amount in ml" style={{ paddingVertical: 8, fontSize: 15 }} />
        </View>
        <Button title="Add" small onPress={addTyped} disabled={!canAdd} style={{ marginLeft: S.md, marginBottom: S.md, height: 44 }} />
      </View>
      {(drinks > 0 || perFood.length > 0) && (
        <View style={styles.list}>
          <Text style={[F.tiny, { marginBottom: S.xs }]}>Where it came from</Text>
          {drinks > 0 && <Line name="Water you drank" detail="from the buttons above" ml={drinks} />}
          {shownFoods.map((x) => (
            <Pressable key={x.id} onPress={() => router.push(`/entry/${x.id}`)}>
              <Line name={x.name} detail={`${Math.round(x.grams)} ${x.unit}`} ml={x.ml} />
            </Pressable>
          ))}
          {perFood.length > 5 && (
            <Pressable onPress={() => setShowAll((v) => !v)} hitSlop={6}>
              <Text style={{ color: C.aurora, fontWeight: '600', marginTop: S.xs }}>{showAll ? 'Show fewer' : `Show all ${perFood.length} foods`}</Text>
            </Pressable>
          )}
        </View>
      )}
      <Text style={[F.small, { marginTop: S.sm }]}>
        {fromFood > 0 ? `Food and logged drinks give about ${ml(fromFood)}. ` : ''}Your target counts water from food (about 20%) as well as drinks.
        {noFigure > 0 ? ` ${noFigure} logged item${noFigure > 1 ? 's have' : ' has'} no water figure, so ${noFigure > 1 ? 'they' : 'it'} can’t be counted.` : ''}
      </Text>
    </Glass>
  );
}

function Line({ name, detail, ml }: { name: string; detail: string; ml: number }) {
  return (
    <View style={styles.line}>
      <View style={{ flex: 1 }}>
        <Text style={[F.body, { fontSize: 15 }]} numberOfLines={1}>{name}</Text>
        <Text style={F.small}>{detail}</Text>
      </View>
      <Text style={[F.body, F.num, { fontSize: 15, color: C.auroraTeal }]}>{formatAmount(ml, 'ml')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: S.xs, paddingTop: S.sm, borderTopWidth: 1, borderTopColor: C.hairline },
  line: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  head: { flexDirection: 'row', alignItems: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: C.track, overflow: 'hidden', marginTop: S.sm },
  fill: { height: '100%', borderRadius: 3, backgroundColor: C.auroraTeal },
  stepRow: { flexDirection: 'row', alignItems: 'center', marginTop: S.lg, marginBottom: S.md },
  stepBtn: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(160,200,255,0.12)', borderWidth: 1, borderColor: C.glassBorder },
  stepPlus: { backgroundColor: C.auroraTeal, borderColor: C.auroraTeal },
  typeRow: { flexDirection: 'row', alignItems: 'flex-end' },
});
