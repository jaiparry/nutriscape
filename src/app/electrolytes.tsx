/**
 * Electrolytes: what they are, today's levels, and whether a supplement is
 * worth it for this person.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { NUTRIENT_BY_ID } from '../nutrition/nutrients.ts';
import { dateKey } from '../nutrition/totals.ts';
import { useApp } from '../state/store.ts';
import { useDay } from '../state/useDay.ts';
import { C, F, S } from '../theme/theme.ts';
import { Button, CLOSE_SPACE, Glass, Screen, SectionTitle } from '../ui/kit.tsx';
import { NutrientBar } from '../ui/NutrientBar.tsx';

const ELECTROLYTES: { id: string; job: string }[] = [
  { id: 'sodium', job: 'Holds water in your blood and drives nerve signals. The main one lost in sweat (about 0.5–1.5 g per litre).' },
  { id: 'potassium', job: 'Works opposite sodium inside your cells: heartbeat, muscle contraction, and lowering blood pressure. Most UK diets are short of it.' },
  { id: 'chloride', job: 'Partners sodium (salt is sodium chloride) and makes stomach acid. You get it wherever you get salt.' },
  { id: 'magnesium', job: 'Muscle relaxation, energy production and sleep. Lost in small amounts in sweat.' },
  { id: 'calcium', job: 'Triggers every muscle contraction. Blood levels are tightly controlled, so food intake matters for bones rather than cramps.' },
];

function verdict(training: string, hours: number): { title: string; body: string[] } {
  const long = (training === 'endurance' || training === 'mixed') && hours >= 5;
  if (long) {
    return {
      title: 'Worth it on long or sweaty days',
      body: [
        'With your amount of training, sessions over 60–90 minutes, or any hot, very sweaty session, can lose enough sodium for an electrolyte drink to help your performance and how you feel afterwards.',
        'Aim for roughly 300–600 mg of sodium per hour of hard sweating, alongside fluid.',
        'On rest days and short sessions, skip it: your food already covers you.',
      ],
    };
  }
  if (hours > 0) {
    return {
      title: 'Usually not needed',
      body: [
        'Sessions of about an hour, like most gym training, don’t lose more sodium than a normal UK diet provides. Water is enough.',
        'Exceptions: very hot conditions, unusually long sessions, or if you sweat heavily and see white salt marks on your clothes or feel washed out after training.',
      ],
    };
  }
  return {
    title: 'Not needed day to day',
    body: ['Without regular sweaty exercise, food covers your electrolytes. Most people get too much sodium, not too little.'],
  };
}

export default function Electrolytes() {
  const profile = useApp((s) => s.profile);
  const { totals, targets } = useDay(dateKey());
  const v = verdict(profile?.training ?? 'none', profile?.trainingHoursPerWeek ?? 0);
  return (
    <Screen bottomPad={40} onClose={() => (router.canGoBack() ? router.back() : router.replace('/learn'))}>
      <View style={{ paddingLeft: CLOSE_SPACE, minHeight: 40, justifyContent: 'center' }}>
        <Text style={F.tiny}>Guide</Text>
      </View>
      <Text style={[F.title, { marginTop: S.sm }]}>Electrolytes</Text>
      <Text style={[F.small, { marginTop: 4 }]}>Minerals that carry an electrical charge in your body fluids. They control where water goes, and let your nerves fire and your muscles contract.</Text>

      <SectionTitle>Today</SectionTitle>
      <Glass>
        {ELECTROLYTES.map(({ id }) => {
          const def = NUTRIENT_BY_ID[id];
          return (
            <View key={id} style={{ marginBottom: S.md }}>
              <NutrientBar def={def} amount={totals.total[id] ?? 0} target={targets?.[id]} estimated={totals.estimated.has(id)} onPress={() => router.push(`/nutrient/${id}`)} />
            </View>
          );
        })}
      </Glass>

      <SectionTitle>Do you need a supplement?</SectionTitle>
      <Glass>
        <Text style={F.heading}>{v.title}</Text>
        {v.body.map((b) => <Text key={b} style={[F.body, { marginTop: S.sm }]}>{b}</Text>)}
        <Text style={[F.small, { marginTop: S.md }]}>Ill with diarrhoea or vomiting? An oral rehydration sachet (like Dioralyte) is the right choice, not a sports drink.</Text>
        <Button title="Add an electrolyte product" kind="ghost" small onPress={() => router.push('/supplement')} style={{ marginTop: S.md, alignSelf: 'flex-start' }} />
        <Text style={[F.small, { marginTop: S.sm }]}>Supplements count every day. On days you don’t take it, untick it on the Today screen.</Text>
      </Glass>

      <SectionTitle>What each one does</SectionTitle>
      <Glass padded={false}>
        {ELECTROLYTES.map(({ id, job }, i) => (
          <View key={id} style={[{ padding: S.lg }, i > 0 && styles.border]}>
            <Text style={styles.name}>{NUTRIENT_BY_ID[id].name}</Text>
            <Text style={[F.small, { marginTop: 2 }]}>{job}</Text>
          </View>
        ))}
      </Glass>

      <SectionTitle>Good to know</SectionTitle>
      <Glass>
        {[
          'Cramp is rarely caused by low electrolytes. Tired muscles are the usual cause, so more salt seldom fixes it.',
          'Drinking lots of plain water during very long events without any sodium can dangerously dilute your blood. That’s where electrolytes matter most.',
          'Potassium is best from food: potatoes, beans, lentils, bananas, yoghurt, spinach. UK supplements are kept low because high doses can affect the heart.',
          'A cheap homemade option: 500 ml water, 200 ml fruit juice and a quarter teaspoon of salt gives about 600 mg sodium.',
        ].map((t) => <Text key={t} style={[F.body, { marginBottom: S.sm }]}>• {t}</Text>)}
      </Glass>
    </Screen>
  );
}

const styles = StyleSheet.create({
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.hairline },
  name: { color: C.text, fontSize: 16, fontWeight: '600' },
});
