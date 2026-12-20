/** Pick a session (type, length, intensity), and list sessions with a remove button. */
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { INTENSITY_INFO, Intensity, Session, SESSION_INFO, SessionKind, sessionLabel } from '../nutrition/activity.ts';
import { C, F, S } from '../theme/theme.ts';
import { Icon } from './icons.tsx';
import { Button, Chip, Field, Segmented, tap } from './kit.tsx';

const KINDS = Object.keys(SESSION_INFO) as SessionKind[];
const MINUTES = [30, 45, 60, 75, 90, 120];

export function SessionList({ sessions, onRemove, empty = 'Rest day' }: { sessions: Session[]; onRemove: (i: number) => void; empty?: string }) {
  if (!sessions.length) return <Text style={[F.small, { paddingVertical: 4 }]}>{empty}</Text>;
  return (
    <View>
      {sessions.map((s, i) => (
        <View key={i} style={styles.row}>
          <View style={styles.dot} />
          <Text style={[F.body, { flex: 1, fontSize: 15 }]}>{sessionLabel(s)}</Text>
          <Pressable hitSlop={10} accessibilityLabel="Remove session" onPress={() => { tap('select'); onRemove(i); }}>
            <Icon name="close" size={18} color={C.textFaint} />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

export function SessionEditor({ onAdd, onCancel }: { onAdd: (s: Session) => void; onCancel: () => void }) {
  const [kind, setKind] = useState<SessionKind>('gym');
  const [minutes, setMinutes] = useState('60');
  const [intensity, setIntensity] = useState<Intensity>('moderate');
  const mins = Math.round(parseFloat(minutes) || 0);
  const valid = mins >= 5 && mins <= 600;
  return (
    <View style={styles.box}>
      <Text style={[F.tiny, { marginBottom: S.sm }]}>What</Text>
      <View style={styles.chips}>
        {KINDS.map((k) => <Chip key={k} label={SESSION_INFO[k].title} selected={kind === k} onPress={() => setKind(k)} />)}
      </View>
      <Text style={[F.tiny, { marginTop: S.md, marginBottom: S.sm }]}>How long</Text>
      <View style={styles.chips}>
        {MINUTES.map((m) => <Chip key={m} label={`${m} min`} selected={mins === m} onPress={() => setMinutes(String(m))} />)}
      </View>
      <Field value={minutes} onChangeText={setMinutes} keyboardType="number-pad" suffix="min" style={{ paddingVertical: 8, fontSize: 15 }} />
      <Text style={[F.tiny, { marginBottom: S.sm }]}>How hard</Text>
      <Segmented<Intensity> value={intensity} onChange={setIntensity} options={(Object.keys(INTENSITY_INFO) as Intensity[]).map((v) => ({ value: v, label: INTENSITY_INFO[v].title }))} />
      <Text style={[F.small, { marginTop: S.xs }]}>{INTENSITY_INFO[intensity].detail}. Count the whole session, breaks included.</Text>
      <View style={{ flexDirection: 'row', gap: S.sm, marginTop: S.md }}>
        <Button title="Cancel" kind="ghost" small onPress={onCancel} style={{ flex: 1 }} />
        <Button title="Add session" small disabled={!valid} onPress={() => { tap('success'); onAdd({ kind, minutes: mins, intensity }); }} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.aurora },
  box: { marginTop: S.sm, padding: S.md, borderRadius: 16, backgroundColor: 'rgba(160,200,255,0.06)', borderWidth: StyleSheet.hairlineWidth, borderColor: C.glassBorder },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginBottom: S.sm },
});
