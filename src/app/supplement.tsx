/**
 * Add or edit a supplement: start from a preset or from scratch, then set the
 * amount of each nutrient in one dose and how many doses a day.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { NUTRIENT_BY_ID, NUTRIENTS, NutrientAmounts } from '../nutrition/nutrients.ts';
import { SUPPLEMENT_PRESETS } from '../nutrition/supplements.ts';
import { uid, useApp } from '../state/store.ts';
import { C, F, S } from '../theme/theme.ts';
import { Icon } from '../ui/icons.tsx';
import { Button, Chip, Field, Glass, Screen, SectionTitle } from '../ui/kit.tsx';

export default function SupplementEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useApp((s) => s.supplements.find((x) => x.id === id));
  const upsert = useApp((s) => s.upsertSupplement);
  const remove = useApp((s) => s.removeSupplement);

  const [picked, setPicked] = useState(!!existing);
  const [name, setName] = useState(existing?.name ?? '');
  const [doses, setDoses] = useState(String(existing?.dosesPerDay ?? 1));
  const [amounts, setAmounts] = useState<Record<string, string>>(
    () => Object.fromEntries(Object.entries(existing?.perDose ?? {}).map(([k, v]) => [k, String(v)])),
  );
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');

  const usePreset = (i: number) => {
    const p = SUPPLEMENT_PRESETS[i];
    setName(p.name);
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
    upsert({ id: existing?.id ?? uid(), name: name.trim(), perDose: parsed, dosesPerDay: dosesN, active: existing?.active ?? true });
    router.back();
  };

  if (!picked) {
    return (
      <Screen bottomPad={40}>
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
    <Screen bottomPad={40}>
      <Header title={existing ? 'Edit supplement' : 'Your supplement'} />
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Vitamin D3" />
      <Field label="Doses per day" value={doses} onChangeText={setDoses} keyboardType="number-pad" suffix={dosesN === 1 ? 'dose' : 'doses'} />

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

      <Text style={[F.small, { marginTop: S.md }]}>Supplements count automatically every day. Untick one on the Today screen if you skip it.</Text>
      <Button title="Save" onPress={save} disabled={!valid} style={{ marginTop: S.xl }} />
      {existing && <Button title="Delete supplement" kind="danger" onPress={() => { remove(existing.id); router.back(); }} style={{ marginTop: S.md }} />}
    </Screen>
  );
}

function Header({ title }: { title: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: S.md }}>
      <Text style={F.title}>{title}</Text>
      <Pressable accessibilityLabel="Close" onPress={() => router.back()} hitSlop={12} style={styles.close}><Icon name="close" size={20} color={C.textDim} /></Pressable>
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
