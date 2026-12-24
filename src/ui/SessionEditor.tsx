/** Pick a session (Compendium activity and length), and list sessions with a remove button. */
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ACTIVITIES, ACTIVITY_GROUPS, type Session, sessionLabel } from '../nutrition/activity.ts';
import { C, F, S } from '../theme/theme.ts';
import { Icon } from './icons.tsx';
import { Button, Chip, Field, Segmented, tap } from './kit.tsx';
import { DescribeWorkout } from './DescribeWorkout.tsx';
import { useApp } from '../state/store.ts';

const MINUTES = [30, 45, 60, 75, 90, 120];

export function SessionList({ sessions, onRemove, empty = 'Rest day' }: { sessions: Session[]; onRemove: (i: number) => void; empty?: string }) {
  if (!sessions.length) return <Text style={[F.small, { paddingVertical: 4 }]}>{empty}</Text>;
  return (
    <View>
      {sessions.map((s, i) => (
        <View key={i} style={styles.row}>
          <View style={styles.dot} />
          <View style={{ flex: 1 }}>
            <Text style={[F.body, { fontSize: 15 }]}>{sessionLabel(s)}</Text>
            {(s.from || s.note) ? <Text style={F.small}>{[s.from, s.note].filter(Boolean).join(' · ')}</Text> : null}
          </View>
          <Pressable hitSlop={10} accessibilityLabel="Remove session" onPress={() => { tap('select'); onRemove(i); }}>
            <Icon name="close" size={18} color={C.textFaint} />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

export function SessionEditor({ onAdd, onCancel }: { onAdd: (s: Session[]) => void; onCancel: () => void }) {
  const hasKey = useApp((s) => !!s.geminiKey);
  const [mode, setMode] = useState<'describe' | 'pick'>(hasKey ? 'describe' : 'pick');
  const [group, setGroup] = useState(ACTIVITY_GROUPS[0]);
  const [activity, setActivity] = useState('weights');
  const [minutes, setMinutes] = useState('60');
  const mins = Math.round(parseFloat(minutes) || 0);
  const valid = mins >= 5 && mins <= 600 && !!ACTIVITIES[activity];
  const options = Object.entries(ACTIVITIES).filter(([, a]) => a.group === group);
  return (
    <View style={styles.box}>
      <Segmented<'describe' | 'pick'> value={mode} onChange={setMode} options={[{ value: 'describe', label: 'Describe it' }, { value: 'pick', label: 'Pick from list' }]} />
      <View style={{ height: S.md }} />
      {mode === 'describe' ? <DescribeWorkout onUse={onAdd} onCancel={onCancel} /> : <>
      <Text style={[F.tiny, { marginBottom: S.sm }]}>What</Text>
      <View style={styles.chips}>
        {ACTIVITY_GROUPS.map((g) => (
          <Chip key={g} label={g} selected={group === g} onPress={() => { setGroup(g); const first = Object.entries(ACTIVITIES).find(([, a]) => a.group === g); if (first) setActivity(first[0]); }} />
        ))}
      </View>
      {options.map(([id, a]) => (
        <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected: activity === id }} onPress={() => { tap('select'); setActivity(id); }}
          style={[styles.option, activity === id && styles.optionOn]}>
          <Text style={[F.body, { flex: 1, fontSize: 15 }]}>{a.title}</Text>
          <Text style={[F.small, { color: activity === id ? C.aurora : C.textFaint }]}>{a.met} MET</Text>
        </Pressable>
      ))}
      <Text style={[F.small, { marginTop: S.xs }]}>Names and MET values from the 2024 Adult Compendium of Physical Activities. Pick the closest match to how the session actually went.</Text>
      <Text style={[F.tiny, { marginTop: S.md, marginBottom: S.sm }]}>How long</Text>
      <View style={styles.chips}>
        {MINUTES.map((m) => <Chip key={m} label={`${m} min`} selected={mins === m} onPress={() => setMinutes(String(m))} />)}
      </View>
      <Field value={minutes} onChangeText={setMinutes} keyboardType="number-pad" suffix="min" style={{ paddingVertical: 8, fontSize: 15 }} />
      <Text style={F.small}>Count the time you were actually training: leave out changing and long chats between sets.</Text>
      <View style={{ flexDirection: 'row', gap: S.sm, marginTop: S.md }}>
        <Button title="Cancel" kind="ghost" small onPress={onCancel} style={{ flex: 1 }} />
        <Button title="Add session" small disabled={!valid} onPress={() => { tap('success'); onAdd([{ activity, minutes: mins }]); }} style={{ flex: 1 }} />
      </View>
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.aurora },
  box: { marginTop: S.sm, padding: S.md, borderRadius: 16, backgroundColor: 'rgba(160,200,255,0.06)', borderWidth: StyleSheet.hairlineWidth, borderColor: C.glassBorder },
  option: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: 10, paddingHorizontal: S.sm, borderRadius: 12, marginBottom: 4 },
  optionOn: { backgroundColor: 'rgba(120,255,200,0.10)' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginBottom: S.sm },
});
