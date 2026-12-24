/** Describe a session in your own words; Gemini splits it into Compendium activities and the app works out calories. */
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { describeError } from '../ai/gemini.ts';
import { analyseWorkout, type WorkoutReading } from '../ai/workout.ts';
import { ACTIVITIES, type Session, sessionKcal } from '../nutrition/activity.ts';
import { bmr } from '../nutrition/targets.ts';
import { useApp } from '../state/store.ts';
import { C, F, S } from '../theme/theme.ts';
import { Button, Field, tap } from './kit.tsx';

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');

export function DescribeWorkout({ onUse, onCancel }: { onUse: (parts: Session[]) => void; onCancel: () => void }) {
  const key = useApp((s) => s.geminiKey);
  const profile = useApp((s) => s.profile);
  const [text, setText] = useState('');
  const [mins, setMins] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WorkoutReading | null>(null);
  const total = Math.round(parseFloat(mins) || 0);
  const rest = profile ? bmr(profile) : 0;
  const kg = profile?.weightKg ?? 0;

  const run = async () => {
    setError(null); setResult(null); setBusy(true);
    try { setResult(await analyseWorkout(key, text, total)); } catch (e) { setError(describeError(e)); } finally { setBusy(false); }
  };

  return (
    <View>
      <Text style={[F.small, { marginBottom: S.sm }]}>
        Write what you did: exercises, sets, reps, weights and rests, or how a class went. Gemini splits your time into the matching activities, then the app works out calories from their published values. Saying how intense each part was (drilling vs sparring, short vs long rests) matters most.
      </Text>
      <Field value={text} onChangeText={setText} multiline placeholder={'e.g. Bench 4×8 80 kg, incline DB 3×10, cable flys 3×12, 90 s rests\nor: BJJ 90 min: 15 min warm-up, 40 min drilling, 6 × 5 min rounds'}
        style={{ minHeight: 110, textAlignVertical: 'top', fontSize: 15 }} accessibilityLabel="What you did" />
      <Field value={mins} onChangeText={(t) => setMins(t.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="How long, start to finish" suffix="min" accessibilityLabel="Session length in minutes" />
      {key ? (
        <Button title={busy ? 'Working it out…' : 'Work it out with Gemini'} small onPress={run} disabled={busy || !text.trim() || total < 5} />
      ) : (
        <Button title="Set up Gemini to use this" small onPress={() => router.push('/gemini')} />
      )}
      {busy && <ActivityIndicator color={C.aurora} style={{ marginTop: S.md }} />}
      {error && <Text style={[F.small, { marginTop: S.md, color: C.below }]}>{error}</Text>}
      {result && (
        <View style={{ marginTop: S.lg }}>
          <Text style={F.heading}>{result.title}</Text>
          {result.parts.map((p, i) => {
            const a = ACTIVITIES[p.activity];
            return (
              <View key={i} style={styles.part}>
                <View style={{ flex: 1 }}>
                  <Text style={[F.body, { fontSize: 15 }]}>{a.title}</Text>
                  <Text style={F.small}>{p.note ? `${p.note} · ` : ''}{a.met} METs · Compendium {a.code}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[F.body, F.num, { fontSize: 15 }]}>{p.minutes} min</Text>
                  <Text style={[F.small, F.num]}>+{fmt(sessionKcal(p, kg, rest))} kcal</Text>
                </View>
              </View>
            );
          })}
          <Text style={[F.small, { marginTop: S.sm }]}>
            About +{fmt(result.parts.reduce((t, p) => t + sessionKcal(p, kg, rest), 0))} kcal above what you’d burn anyway in that time.
            {result.note ? ` Gemini’s guess: ${result.note}` : ''} Check each part matches what you did.
          </Text>
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: S.sm, marginTop: S.md }}>
        <Button title="Cancel" kind="ghost" small onPress={onCancel} style={{ flex: 1 }} />
        <Button title={result ? `Add ${result.parts.length} part${result.parts.length > 1 ? 's' : ''}` : 'Add session'} small disabled={!result}
          onPress={() => { if (result) { tap('success'); onUse(result.parts); } }} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  part: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.hairline, gap: S.sm },
});
