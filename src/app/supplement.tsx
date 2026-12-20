/**
 * Add or edit a supplement: start from a preset or from scratch, then set the
 * amount of each nutrient in one dose and how many doses a day.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { NUTRIENT_BY_ID, NUTRIENTS, NutrientAmounts } from '../nutrition/nutrients.ts';
import { SUPPLEMENT_PRESETS } from '../nutrition/supplements.ts';
import { adviseSupplement } from '../nutrition/supplementAdvice.ts';
import type { Verdict } from '../nutrition/supplementAdvice.ts';
import { dateKey } from '../nutrition/totals.ts';
import type { NutrientAmounts as Amounts } from '../nutrition/nutrients.ts';
import { useRange, useTargets } from '../state/useDay.ts';
import { uid, useApp } from '../state/store.ts';
import { C, F, S } from '../theme/theme.ts';
import { Icon } from '../ui/icons.tsx';
import { Button, Chip, CLOSE_SPACE, Field, Glass, Screen, SectionTitle, Segmented } from '../ui/kit.tsx';

export default function SupplementEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useApp((s) => s.supplements.find((x) => x.id === id));
  const upsert = useApp((s) => s.upsertSupplement);
  const remove = useApp((s) => s.removeSupplement);

  const [picked, setPicked] = useState(!!existing);
  const [name, setName] = useState(existing?.name ?? '');
  const [doses, setDoses] = useState(String(existing?.dosesPerDay ?? 1));
  const [when, setWhen] = useState<'daily' | 'training'>(existing?.when ?? 'daily');
  const hasWeek = useApp((s) => !!s.week);
  const [amounts, setAmounts] = useState<Record<string, string>>(
    () => Object.fromEntries(Object.entries(existing?.perDose ?? {}).map(([k, v]) => [k, String(v)])),
  );
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');

  const usePreset = (i: number) => {
    const p = SUPPLEMENT_PRESETS[i];
    setName(p.name);
    setWhen(p.when ?? 'daily');
    setAmounts(Object.fromEntries(Object.entries(p.perDose).map(([k, v]) => [k, String(v)])));
    setPicked(true);
  };

  const candidates = useMemo(() => {
    const s = q.trim().toLowerCase();
    return NUTRIENTS.filter((n) => !(n.id in amounts) && (!s || n.name.toLowerCase().includes(s))).slice(0, 12);
  }, [q, amounts]);

  const parsed: NutrientAmounts = {};
  for (const [k, v] of Object.entries(amounts)) {
    const n = parseFloat(v.replace(',', '.'));
    if (Number.isFinite(n) && n > 0) parsed[k] = n;
  }
  const dosesN = Math.max(1, Math.round(parseFloat(doses) || 1));
  const valid = name.trim().length > 0 && Object.keys(parsed).length > 0;

  const save = () => {
    upsert({ id: existing?.id ?? uid(), name: name.trim(), perDose: parsed, dosesPerDay: dosesN, active: existing?.active ?? true, ...(when === 'training' ? { when } : {}) });
    router.back();
  };

  if (!picked) {
    return (
      <Screen bottomPad={40} onClose={() => router.back()}>
        <Header title="Add a supplement" />
        <Text style={[F.small, { marginBottom: S.lg }]}>Pick a common one to start from. You can edit every amount next.</Text>
        <Glass padded={false}>
          {SUPPLEMENT_PRESETS.map((p, i) => (
            <Pressable key={p.name} onPress={() => usePreset(i)} style={({ pressed }) => [styles.row, i > 0 && styles.border, pressed && { opacity: 0.6 }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{p.name}</Text>
                {p.note ? <Text style={F.small}>{p.note}</Text> : null}
              </View>
              <Icon name="right" size={18} color={C.textFaint} />
            </Pressable>
          ))}
        </Glass>
        <Button title="Start from scratch" kind="ghost" onPress={() => setPicked(true)} style={{ marginTop: S.lg }} />
      </Screen>
    );
  }

  return (
    <Screen bottomPad={40} onClose={() => router.back()}>
      <Header title={existing ? 'Edit supplement' : 'Your supplement'} />
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Vitamin D3" />
      <Field label="Doses per day" value={doses} onChangeText={setDoses} keyboardType="number-pad" suffix={dosesN === 1 ? 'dose' : 'doses'} />
      <Text style={[F.tiny, { marginBottom: S.sm }]}>When you take it</Text>
      <Segmented<'daily' | 'training'> value={when} onChange={setWhen} options={[{ value: 'daily', label: 'Every day' }, { value: 'training', label: 'Training days only' }]} />
      {when === 'training' && (
        <Text style={[F.small, { marginTop: S.xs }]}>
          {hasWeek
            ? 'Counted automatically on days with a session in your training week. On a rest day you can still tick it on the Today screen.'
            : 'Set up your training week (You tab) so the app knows which days these are. Until then it counts every day.'}
        </Text>
      )}
      <View style={{ height: S.md }} />

      <ForYou perDose={parsed} dosesPerDay={dosesN} selfId={existing?.id} trainingOnly={when === 'training'} />

      <SectionTitle>Per dose</SectionTitle>
      <Glass>
        {Object.keys(amounts).length === 0 && <Text style={F.small}>Add the nutrients listed on the label.</Text>}
        {Object.keys(amounts).map((k) => {
          const def = NUTRIENT_BY_ID[k];
          if (!def) return null;
          return (
            <View key={k} style={styles.amountRow}>
              <Text style={[F.body, { flex: 1 }]} numberOfLines={1}>{def.name}</Text>
              <View style={{ width: 130 }}>
                <Field value={amounts[k]} onChangeText={(v) => setAmounts((a) => ({ ...a, [k]: v }))} keyboardType="decimal-pad" suffix={def.unit} style={{ paddingVertical: 8, fontSize: 15 }} />
              </View>
              <Pressable hitSlop={8} onPress={() => setAmounts(({ [k]: _, ...rest }) => rest)} style={{ marginLeft: S.sm, marginBottom: S.md }}>
                <Icon name="close" size={18} color={C.textFaint} />
              </Pressable>
            </View>
          );
        })}
        {adding ? (
          <View style={{ marginTop: S.sm }}>
            <Field value={q} onChangeText={setQ} placeholder="Find a nutrient…" autoFocus />
            <View style={styles.chips}>
              {candidates.map((n) => (
                <Chip key={n.id} label={n.name} onPress={() => { setAmounts((a) => ({ ...a, [n.id]: '' })); setQ(''); setAdding(false); }} />
              ))}
            </View>
          </View>
        ) : (
          <Button title="Add nutrient" kind="ghost" small onPress={() => setAdding(true)} style={{ marginTop: S.sm, alignSelf: 'flex-start' }} icon={<Icon name="plus" size={16} />} />
        )}
      </Glass>

      <Text style={[F.small, { marginTop: S.md }]}>{when === 'training' ? 'Counted on training days. Tick or untick it on the Today screen for any day that’s different.' : 'Supplements count automatically every day. Untick one on the Today screen if you skip it.'}</Text>
      <Button title="Save" onPress={save} disabled={!valid} style={{ marginTop: S.xl }} />
      {existing && <Button title="Delete supplement" kind="danger" onPress={() => { remove(existing.id); router.back(); }} style={{ marginTop: S.md }} />}
    </Screen>
  );
}

const VERDICT: Record<Verdict, { label: string; color: string }> = {
  'over-limit': { label: 'Too much', color: C.over },
  'near-limit': { label: 'Close to limit', color: C.high },
  'not-needed': { label: 'Probably not needed', color: C.textDim },
  partial: { label: 'Helps', color: C.auroraTeal },
  'fills-gap': { label: 'Fills your gap', color: C.good },
  tracking: { label: '', color: C.info },
  unknown: { label: '', color: C.textDim },
};

/** The last 7 full days (not today, which is usually only partly logged). */
function lastWeek(): string[] {
  const out: string[] = [];
  for (let i = 1; i <= 7; i++) { const d = new Date(); d.setDate(d.getDate() - i); out.push(dateKey(d)); }
  return out;
}

/** What this supplement means for this person, updated as the amounts are edited. */
function ForYou({ perDose, dosesPerDay, selfId, trainingOnly }: { perDose: Amounts; dosesPerDay: number; selfId?: string; trainingOnly?: boolean }) {
  const targets = useTargets();
  const supplements = useApp((s) => s.supplements);
  const dates = useMemo(lastWeek, []);
  const days = useRange(dates);
  const advice = useMemo(() => {
    if (!targets) return [];
    const logged = days.filter((d) => d.entryCount > 0);
    const foodAverage: Record<string, number> = {};
    for (const d of logged) for (const [k, v] of Object.entries(d.food)) foodAverage[k] = (foodAverage[k] ?? 0) + v / logged.length;
    const otherSupplements: Record<string, number> = {};
    for (const x of supplements) {
      if (!x.active || x.id === selfId) continue;
      for (const [k, v] of Object.entries(x.perDose)) otherSupplements[k] = (otherSupplements[k] ?? 0) + (v ?? 0) * x.dosesPerDay;
    }
    // A nutrient missing from foods on most logged days can't be judged from food.
    const foodUnknown = new Set<string>();
    for (const k of Object.keys(perDose)) if (NUTRIENT_BY_ID[k]?.sparseData || logged.filter((d) => d.missing.has(k)).length > logged.length / 2) foodUnknown.add(k);
    return adviseSupplement({ perDose, dosesPerDay, targets, foodAverage, daysLogged: logged.length, otherSupplements, foodUnknown, trainingOnly });
  }, [targets, days, supplements, selfId, JSON.stringify(perDose), dosesPerDay, trainingOnly]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!advice.length) return null;
  return (
    <>
      <SectionTitle>For you</SectionTitle>
      <Glass padded={false}>
        {advice.map((a, i) => {
          const v = VERDICT[a.verdict];
          return (
            <View key={a.id} style={[{ padding: S.lg }, i > 0 && styles.border]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
                <Text style={[styles.name, { flex: 1 }]}>{a.name}</Text>
                {v.label ? <Text style={{ color: v.color, fontWeight: '700', fontSize: 13 }}>{v.label}</Text> : null}
              </View>
              <Text style={[F.small, { marginTop: 4, color: C.text }]}>{a.message}</Text>
              {a.why?.slice(0, 2).map((w) => <Text key={w} style={[F.small, { marginTop: 4 }]}>• {w}</Text>)}
            </View>
          );
        })}
      </Glass>
      <Text style={[F.small, { marginTop: S.sm }]}>Your targets come from your sex, age, weight, activity, training, diet and life stage. Food is your average over the last 7 days you logged.</Text>
    </>
  );
}

function Header({ title }: { title: string }) {
  return (
    <View style={{ minHeight: 40, justifyContent: 'center', paddingLeft: CLOSE_SPACE, marginBottom: S.md }}>
      <Text style={F.title}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingVertical: 13 },
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.hairline },
  name: { color: C.text, fontSize: 16, fontWeight: '600', marginBottom: 2 },
  amountRow: { flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(160,200,255,0.08)' },
});
