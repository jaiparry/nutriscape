/** Weight log and real maintenance from your own weigh-ins and food log. Changes only apply when you accept them. */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { calibrate, ENERGY_PER_KG, MIN_SPAN_DAYS } from '../nutrition/calibration.ts';
import { withWeek } from '../nutrition/activity.ts';
import { energyTarget } from '../nutrition/targets.ts';
import { dateKey, parseDateKey } from '../nutrition/totals.ts';
import { useApp } from '../state/store.ts';
import { C, F, S } from '../theme/theme.ts';
import { Icon } from './icons.tsx';
import { Button, Field, Glass, tap } from './kit.tsx';

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');
const round50 = (n: number) => Math.round(n / 50) * 50;
const short = (d: string) => parseDateKey(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export function WeightCard() {
  const profile = useApp((s) => s.profile)!;
  const week = useApp((s) => s.week);
  const weights = useApp((s) => s.weights);
  const entries = useApp((s) => s.entries);
  const setWeight = useApp((s) => s.setWeight);
  const setProfile = useApp((s) => s.setProfile);
  const today = dateKey();
  const [input, setInput] = useState(weights[today] ? String(weights[today]) : '');
  const kg = parseFloat(input.replace(',', '.'));
  const valid = kg >= 25 && kg <= 350;

  const intake = useMemo(() => {
    const out: Record<string, number> = {};
    for (const e of entries) out[e.date] = (out[e.date] ?? 0) + ((e.food.per100.energy ?? 0) * e.grams) / 100;
    return out;
  }, [entries]);
  const cal = useMemo(() => calibrate(weights, intake, profile.sex, today), [weights, intake, profile.sex, today]);
  const equation = energyTarget({ ...withWeek(profile, week), calorieAdjust: 0 }, week ? { week } : undefined).tdee;
  const recent = Object.keys(weights).sort().reverse().slice(0, 5);
  const suggested = cal.ok ? round50(cal.maintenance - equation) : 0;
  const current = profile.calorieAdjust ?? 0;
  const trendKg = cal.ok ? Math.round(cal.trendKg * 10) / 10 : undefined;

  return (
    <Glass>
      <Text style={[F.body, { fontWeight: '600', fontSize: 15 }]}>Weight</Text>
      <Text style={F.small}>Weigh yourself in the morning, after the toilet and before eating or drinking, so days compare fairly.</Text>
      <View style={{ flexDirection: 'row', gap: S.sm, alignItems: 'flex-end', marginTop: S.sm }}>
        <View style={{ flex: 1 }}>
          <Field value={input} onChangeText={setInput} keyboardType="decimal-pad" suffix="kg" placeholder="Today" style={{ paddingVertical: 8, fontSize: 15 }} />
        </View>
        <Button title={weights[today] ? 'Update' : 'Save'} small disabled={!valid} onPress={() => { tap('success'); setWeight(today, kg); }} style={{ marginBottom: S.md }} />
      </View>
      {recent.map((d) => (
        <View key={d} style={styles.row}>
          <Text style={[F.small, { flex: 1 }]}>{d === today ? 'Today' : short(d)}</Text>
          <Text style={[F.body, F.num, { fontSize: 14 }]}>{weights[d]} kg</Text>
          <Pressable hitSlop={10} accessibilityLabel={`Delete weight for ${short(d)}`} onPress={() => { tap('select'); setWeight(d, null); if (d === today) setInput(''); }}>
            <Icon name="close" size={16} color={C.textFaint} />
          </Pressable>
        </View>
      ))}

      <View style={styles.result}>
        <Text style={[F.body, { fontWeight: '600', fontSize: 15 }]}>Your real maintenance</Text>
        {cal.ok ? (
          <>
            <Text style={[F.body, F.num, { marginTop: 4 }]}>{fmt(cal.maintenance)} kcal a day</Text>
            <Text style={[F.small, { marginTop: 4 }]}>
              {`${short(cal.from)}–${short(cal.to)}: you logged an average of ${fmt(cal.avgIntake)} kcal on ${cal.loggedDays} days, and your weight trend moved ${cal.slopeKgPerWeek >= 0 ? '+' : '−'}${Math.abs(cal.slopeKgPerWeek).toFixed(2)} kg a week (from ${cal.weighIns} weigh-ins). Each kg of change is about ${fmt(ENERGY_PER_KG[profile.sex])} kcal for ${profile.sex === 'male' ? 'men' : 'women'} (Pietrobelli et al. 2002). The equation says ${fmt(equation)}.`}
            </Text>
            <Text style={[F.small, { marginTop: 4 }]}>It's measured against what you log, so it stays right for you even if your logging tends to run a little low or high, as long as you log the same way.</Text>
            {suggested !== current ? (
              <Button
                title={`Set adjustment to ${suggested > 0 ? '+' : suggested < 0 ? '−' : ''}${fmt(Math.abs(suggested))} kcal`}
                small
                onPress={() => { tap('success'); setProfile({ ...profile, calorieAdjust: suggested || undefined }); }}
                style={{ marginTop: S.sm }}
              />
            ) : (
              <Text style={[F.small, { marginTop: S.sm, color: C.aurora }]}>Your adjustment already matches.</Text>
            )}
            {trendKg !== undefined && Math.abs(trendKg - profile.weightKg) >= 0.5 && (
              <Button title={`Update profile weight to ${trendKg} kg (your trend)`} kind="ghost" small onPress={() => { tap('success'); setProfile({ ...profile, weightKg: trendKg }); }} style={{ marginTop: S.sm }} />
            )}
          </>
        ) : (
          <Text style={[F.small, { marginTop: 4 }]}>{cal.reason} Until then your targets use the equation{current ? ' and your manual adjustment' : ''}. It needs at least {MIN_SPAN_DAYS} days because shorter weight changes are mostly water (Bhutani et al. 2017).</Text>
        )}
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: 5 },
  result: { marginTop: S.md, paddingTop: S.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.glassBorder },
});
