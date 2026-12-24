/**
 * Your usual training week. Calories, carbs and water then follow each day;
 * protein, vitamins and minerals stay the same every day.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { emptyWeek, normaliseWeek, STEP_OPTIONS, stepsFromActivity, type TrainingWeek, WEEKDAYS, weekSummary } from '../nutrition/activity.ts';
import { computeTargets } from '../nutrition/targets.ts';
import { useApp } from '../state/store.ts';
import { C, F, S } from '../theme/theme.ts';
import { Icon } from '../ui/icons.tsx';
import { Button, CLOSE_SPACE, Glass, Option, Screen, SectionTitle, tap } from '../ui/kit.tsx';
import { SessionEditor, SessionList } from '../ui/SessionEditor.tsx';
import { confirmAction } from './(tabs)/you.tsx';

const TYPE = { none: 'no regular training', strength: 'mostly strength', endurance: 'mostly endurance', mixed: 'mixed training and sport' };
const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');

export default function WeekEditor() {
  const profile = useApp((s) => s.profile);
  const saved = useApp((s) => s.week);
  const setWeek = useApp((s) => s.setWeek);
  const [draft, setDraft] = useState<TrainingWeek>(() => normaliseWeek(saved) ?? emptyWeek(profile ? stepsFromActivity(profile.activity) : 7500));
  const [adding, setAdding] = useState<number | null>(null);

  const summary = useMemo(() => {
    if (!profile) return null;
    const s = weekSummary(draft);
    const kcal = draft.days.map((ss) => computeTargets(profile, { activity: { week: draft, day: { sessions: ss } } }).energy.target!);
    return { ...s, kcal, low: Math.min(...kcal), high: Math.max(...kcal), avg: kcal.reduce((a, b) => a + b, 0) / 7 };
  }, [draft, profile]);

  if (!profile || !summary) return null;
  const update = (i: number, fn: (ss: TrainingWeek['days'][number]) => TrainingWeek['days'][number]) =>
    setDraft((d) => ({ ...d, days: d.days.map((ss, j) => (j === i ? fn(ss) : ss)) }));

  const save = () => { tap('success'); setWeek(draft); router.back(); };

  return (
    <Screen bottomPad={40} onClose={() => router.back()}>
      <View style={styles.header}><Text style={F.title}>Your training week</Text></View>
      <Text style={F.small}>
        Set your usual week. Calories, carbs and water then change day by day. Protein, vitamins and minerals stay the same every day, because your body rebuilds on rest days too.
      </Text>

      <Glass style={{ marginTop: S.lg }}>
        <Text style={F.tiny}>Your week</Text>
        <Text style={[F.heading, { marginTop: 4 }]}>
          {summary.training === 'none' ? 'No training yet' : `${summary.hours} h over ${summary.trainingDays} ${summary.trainingDays === 1 ? 'day' : 'days'} · ${TYPE[summary.training]}`}
        </Text>
        <Text style={[F.small, { marginTop: 4 }]}>
          {summary.low === summary.high
            ? `${fmt(summary.low)} kcal every day.`
            : `${fmt(summary.low)} kcal on rest days, up to ${fmt(summary.high)} on your hardest day. Average ${fmt(summary.avg)}.`}
        </Text>
      </Glass>

      <SectionTitle>Usual steps outside training</SectionTitle>
      {STEP_OPTIONS.map((o) => (
        <Option key={o.steps} title={o.title} detail={o.detail} selected={draft.usualSteps === o.steps} onPress={() => setDraft((d) => ({ ...d, usualSteps: o.steps }))} />
      ))}
      <Text style={[F.small, { marginTop: S.xs }]}>Your iPhone's Health app shows your daily average under Steps. The first 5,000 are already part of your base; only steps beyond that add calories. You can type in your real steps for any day on the Today screen.</Text>

      <SectionTitle>Each day</SectionTitle>
      {WEEKDAYS.map((name, i) => (
        <Glass key={name} style={{ marginBottom: S.sm }}>
          <View style={styles.dayHead}>
            <Text style={F.heading}>{name}</Text>
            <Text style={[F.small, F.num]}>{fmt(summary.kcal[i])} kcal</Text>
          </View>
          <SessionList sessions={draft.days[i]} onRemove={(j) => update(i, (ss) => ss.filter((_, k) => k !== j))} />
          {adding === i ? (
            <SessionEditor onCancel={() => setAdding(null)} onAdd={(list) => { update(i, (ss) => [...ss, ...list]); setAdding(null); }} />
          ) : (
            <Pressable onPress={() => setAdding(i)} hitSlop={6} style={styles.add}>
              <Icon name="plus" size={16} color={C.aurora} />
              <Text style={{ color: C.aurora, fontWeight: '600' }}>{draft.days[i].length ? 'Add another' : 'Add a session'}</Text>
            </Pressable>
          )}
        </Glass>
      ))}

      <Text style={[F.small, { marginTop: S.md }]}>
        Session calories use MET values from the 2024 Adult Compendium of Physical Activities, on top of resting needs from the Henry equations (SACN 2011). They're averages measured in groups of people: yours can differ by a few hundred kcal a day. Watch your weight over 2–3 weeks and use Adjust calories on the You tab if it moves faster or slower than your goal.
      </Text>
      <Button title="Save week" onPress={save} style={{ marginTop: S.xl }} />
      {saved && (
        <Button
          title="Stop using a training week"
          kind="danger"
          style={{ marginTop: S.md }}
          onPress={() => confirmAction('Stop using your training week?', 'Your targets go back to the same every day, based on the activity level in your profile.', 'Stop', () => { setWeek(null); router.back(); })}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { minHeight: 40, justifyContent: 'center', paddingLeft: CLOSE_SPACE, marginBottom: S.md },
  dayHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: S.xs },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: S.sm, alignSelf: 'flex-start' },
});
