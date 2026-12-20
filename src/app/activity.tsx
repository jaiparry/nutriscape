/**
 * One day's training and steps. Changes here affect only this date; the usual
 * week stays as it is.
 */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { DAILY_LIFE_INFO, weekdayIndex, WEEKDAYS } from '../nutrition/activity.ts';
import { dateKey, parseDateKey } from '../nutrition/totals.ts';
import { useApp } from '../state/store.ts';
import { useDay } from '../state/useDay.ts';
import { C, F, S } from '../theme/theme.ts';
import { Icon } from '../ui/icons.tsx';
import { Button, CLOSE_SPACE, Field, Glass, Screen, SectionTitle, tap } from '../ui/kit.tsx';
import { SessionEditor, SessionList } from '../ui/SessionEditor.tsx';

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');

export default function DayActivityScreen() {
  const { date: dateParam } = useLocalSearchParams<{ date?: string }>();
  const date = dateParam ?? dateKey();
  const week = useApp((s) => s.week);
  const setDay = useApp((s) => s.setDayActivity);
  const { targets, plan } = useDay(date);
  const [adding, setAdding] = useState(false);
  const [steps, setSteps] = useState(plan.steps ? String(plan.steps) : '');

  // Save steps as they're typed (blank goes back to the usual estimate).
  useEffect(() => {
    const n = Math.round(parseFloat(steps.replace(/[,\s]/g, '')) || 0);
    const next = n > 0 && n < 100000 ? n : undefined;
    if (next !== plan.steps) setDay(date, { steps: next });
  }, [steps]);

  if (!targets) return null;
  const title = date === dateKey() ? 'Today' : parseDateKey(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });

  if (!week) {
    return (
      <Screen bottomPad={40} onClose={() => router.back()}>
        <View style={styles.header}><Text style={F.title}>Training & steps</Text></View>
        <Glass>
          <Text style={F.heading}>Set up your training week first</Text>
          <Text style={[F.small, { marginTop: S.sm }]}>
            Tell the app which days you train and what you do. Calories, carbs and water then follow each day, and you can change any single day here.
          </Text>
          <Button title="Set up my week" onPress={() => router.replace('/week')} style={{ marginTop: S.lg }} />
        </Glass>
      </Screen>
    );
  }

  const usual = DAILY_LIFE_INFO[week.dailyLife].steps;
  const setSessions = (sessions: typeof plan.sessions) => { setDay(date, { sessions }); };

  return (
    <Screen bottomPad={40} onClose={() => router.back()}>
      <View style={styles.header}><Text style={F.title}>{title}</Text></View>

      <SectionTitle right={plan.changed ? (
        <Pressable hitSlop={8} onPress={() => { tap('select'); setDay(date, { sessions: undefined }); }}>
          <Text style={{ color: C.aurora, fontWeight: '600' }}>Reset to usual</Text>
        </Pressable>
      ) : undefined}>Training</SectionTitle>
      <Glass>
        <Text style={[F.small, { marginBottom: S.sm }]}>
          {plan.changed ? `Changed for this day only. Your usual ${WEEKDAYS[weekdayIndex(date)]} stays the same.` : `From your usual ${WEEKDAYS[weekdayIndex(date)]}. Changes here affect this day only.`}
        </Text>
        <SessionList sessions={plan.sessions} onRemove={(i) => setSessions(plan.sessions.filter((_, j) => j !== i))} />
        {adding ? (
          <SessionEditor onCancel={() => setAdding(false)} onAdd={(s) => { setSessions([...plan.sessions, s]); setAdding(false); }} />
        ) : (
          <Pressable onPress={() => setAdding(true)} hitSlop={6} style={styles.add}>
            <Icon name="plus" size={16} color={C.aurora} />
            <Text style={{ color: C.aurora, fontWeight: '600' }}>Add a session</Text>
          </Pressable>
        )}
      </Glass>

      <SectionTitle>Steps</SectionTitle>
      <Glass>
        <Field value={steps} onChangeText={setSteps} keyboardType="number-pad" placeholder={`Usual: about ${fmt(usual)}`} suffix="steps" />
        <Text style={F.small}>
          Optional. Your iPhone already counts them: open the Health app → Browse → Activity → Steps, and copy the number here. Best done in the evening. Leave it blank to use your usual estimate.
        </Text>
      </Glass>

      <SectionTitle>This day’s targets</SectionTitle>
      <Glass>
        <Row label="Calories" value={`${fmt(targets.energy.target!)} kcal`} />
        <Row label="Carbs" value={`${fmt(targets.carbs.target!)} g`} />
        <Row label="Water" value={`${(targets.water.target! / 1000).toFixed(1)} L`} />
        <Row label="Protein" value={`${fmt(targets.protein.target!)} g · same every day`} />
        {targets.sodium.max! > 2400 && <Row label="Sodium limit" value={`${fmt(targets.sodium.max!)} mg · raised for sweat`} />}
        <Text style={[F.small, { marginTop: S.sm }]}>{targets.energy.why?.join(' ')}</Text>
      </Glass>
      <Button title="Done" onPress={() => router.back()} style={{ marginTop: S.xl }} />
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={F.small}>{label}</Text>
      <Text style={[F.body, F.num, { fontSize: 15 }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { minHeight: 40, justifyContent: 'center', paddingLeft: CLOSE_SPACE, marginBottom: S.md },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: S.sm, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
});
