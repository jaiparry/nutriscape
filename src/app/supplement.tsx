/**
 * Add or edit a supplement: scan its barcode, read its label from a photo, start
 * from a preset or from scratch, then set the amount of each nutrient in one dose
 * (in whatever unit the label uses) and how many doses a day.
 */
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { describeError } from '../ai/gemini.ts';
import { photoForAi } from '../ai/photo.ts';
import { readSupplementLabel } from '../ai/supplementLabel.ts';
import { lookupSupplement } from '../food/offSupplement.ts';
import { NUTRIENT_BY_ID, NUTRIENTS, NutrientAmounts } from '../nutrition/nutrients.ts';
import { SUPPLEMENT_PRESETS } from '../nutrition/supplements.ts';
import { adviseSupplement } from '../nutrition/supplementAdvice.ts';
import type { Verdict } from '../nutrition/supplementAdvice.ts';
import { dateKey } from '../nutrition/totals.ts';
import type { NutrientAmounts as Amounts } from '../nutrition/nutrients.ts';
import { fromStored, toStored, unitOption, unitOptions } from '../nutrition/units.ts';
import { useRange, useTargets } from '../state/useDay.ts';
import { uid, useApp } from '../state/store.ts';
import { C, F, R, S } from '../theme/theme.ts';
import { BarcodeScanner } from '../ui/BarcodeScanner'; // .web.tsx on web
import { Icon } from '../ui/icons.tsx';
import { Button, Chip, CLOSE_SPACE, Field, Glass, Screen, SectionTitle, Segmented, tap } from '../ui/kit.tsx';

const NATIVE = Platform.OS !== 'web';
const show = (n: number) => String(+n.toPrecision(6));

/** Where the amounts came from, shown above them until the person saves. */
type Source = { title: string; body: string; check?: string[]; untracked?: string[] };

export default function SupplementEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useApp((s) => s.supplements.find((x) => x.id === id));
  const upsert = useApp((s) => s.upsertSupplement);
  const remove = useApp((s) => s.removeSupplement);
  const geminiKey = useApp((s) => s.geminiKey);

  const [step, setStep] = useState<'pick' | 'scan' | 'edit'>(existing ? 'edit' : 'pick');
  const [name, setName] = useState(existing?.name ?? '');
  const [doses, setDoses] = useState(String(existing?.dosesPerDay ?? 1));
  const [when, setWhen] = useState<'daily' | 'training'>(existing?.when ?? 'daily');
  const hasWeek = useApp((s) => !!s.week);
  // Amounts as typed, in the unit chosen for each nutrient (the label's unit).
  const [units, setUnits] = useState<Record<string, string>>(() => ({ ...(existing?.units ?? {}) }));
  const [amounts, setAmounts] = useState<Record<string, string>>(
    () => Object.fromEntries(Object.entries(existing?.perDose ?? {}).map(([k, v]) => [k, show(fromStored(k, v ?? 0, existing?.units?.[k]))])),
  );
  const [unitOpen, setUnitOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [source, setSource] = useState<Source | null>(null);
  const [busy, setBusy] = useState<null | 'barcode' | 'label'>(null);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [labelErr, setLabelErr] = useState<string | null>(null);

  const fill = (vals: Record<string, { value: number; unit?: string }>) => {
    setAmounts(Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, show(v.value)])));
    setUnits(Object.fromEntries(Object.entries(vals).filter(([, v]) => v.unit).map(([k, v]) => [k, v.unit!])));
    setUnitOpen(null);
  };

  const usePreset = (i: number) => {
    const p = SUPPLEMENT_PRESETS[i];
    setName(p.name);
    setWhen(p.when ?? 'daily');
    fill(Object.fromEntries(Object.entries(p.perDose).map(([k, v]) => [k, { value: v ?? 0 }])));
    setSource(null);
    setStep('edit');
  };

  const onCode = async (code: string) => {
    setBusy('barcode');
    setScanMsg(null);
    const r = await lookupSupplement(code);
    setBusy(null);
    if (r.status === 'found') {
      tap('success');
      if (r.name) setName(r.name);
      fill(Object.fromEntries(Object.entries(r.amounts).map(([k, v]) => [k, { value: v }])));
      setSource({
        title: 'Filled from the barcode',
        body: `From Open Food Facts${r.basis === 'serving' && r.serving ? ` (per ${r.serving})` : ''}. It’s a volunteer database and supplement entries are often incomplete or put in the wrong column, so check every amount against your label${r.name ? '' : ' and add the name'}.`,
      });
      setStep('edit');
    } else if (r.status === 'name-only') {
      setName(r.name);
      setSource({ title: `Found “${r.name}”`, body: 'Open Food Facts has no amounts for it. Take a photo of the label to read them, or add them from the label yourself.' });
      setStep('edit');
    } else if (r.status === 'not-found') {
      setScanMsg(`Barcode ${code} isn’t in Open Food Facts. Take a photo of the label instead, or add it yourself.`);
    } else {
      setScanMsg(r.message);
    }
  };

  /** camera false: pick an existing photo or screenshot (e.g. of a shop's product page). */
  const readLabel = async (camera = true) => {
    setLabelErr(null);
    if (!geminiKey) return router.push('/gemini');
    if (camera && NATIVE) {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) return setLabelErr('Camera access is off for Nutriscape. Turn it on in Settings, or choose a photo instead.');
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
    const shot = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (shot.canceled || !shot.assets[0]) return;
    setBusy('label');
    try {
      // Wider than food photos: label text is small.
      const r = await readSupplementLabel(geminiKey, await photoForAi(shot.assets[0].uri, 1600));
      tap('success');
      if (r.name) setName(r.name);
      setDoses(String(r.servingsPerDay));
      fill(r.amounts);
      setSource({
        title: 'Read from your label photo',
        body: `Gemini copied the table${r.serving ? ` (column: “${r.serving}”)` : ''}${r.servingsPerDay > 1 ? ` and the directions say ${r.servingsPerDay} a day` : ''}. It can misread small print, so check every amount against the pack before saving.`,
        check: r.check,
        untracked: r.untracked,
      });
      setStep('edit');
    } catch (e) {
      setLabelErr(describeError(e));
    } finally {
      setBusy(null);
    }
  };

  const candidates = useMemo(() => {
    const s = q.trim().toLowerCase();
    return NUTRIENTS.filter((n) => !(n.id in amounts) && (!s || n.name.toLowerCase().includes(s))).slice(0, 12);
  }, [q, amounts]);

  const parsed: NutrientAmounts = {};
  for (const [k, v] of Object.entries(amounts)) {
    const n = parseFloat(v.replace(',', '.'));
    if (Number.isFinite(n) && n > 0) parsed[k] = toStored(k, n, units[k]);
  }
  const dosesN = Math.max(1, Math.round(parseFloat(doses) || 1));
  const valid = name.trim().length > 0 && Object.keys(parsed).length > 0;

  const save = () => {
    // Remember label units that differ from the stored unit, so the editor shows what was typed.
    const keep = Object.fromEntries(Object.entries(units).filter(([k, u]) => k in parsed && u !== unitOptions(k)[0]?.id));
    upsert({
      id: existing?.id ?? uid(), name: name.trim(), perDose: parsed, dosesPerDay: dosesN, active: existing?.active ?? true,
      ...(when === 'training' ? { when } : {}), ...(Object.keys(keep).length ? { units: keep } : {}),
    });
    router.back();
  };

  const fromPack = (
    <View style={{ flexDirection: 'row', gap: S.md }}>
      <Pressable style={styles.packBtn} onPress={() => { setScanMsg(null); setStep('scan'); }} disabled={!!busy}>
        <Icon name="barcode" size={26} color={C.aurora} />
        <Text style={[F.heading, { marginTop: S.xs, fontSize: 15 }]}>Scan barcode</Text>
      </Pressable>
      <Pressable style={styles.packBtn} onPress={() => readLabel()} disabled={!!busy}>
        {busy === 'label' ? <ActivityIndicator color={C.auroraTeal} /> : <Icon name="camera" size={26} color={C.auroraTeal} />}
        <Text style={[F.heading, { marginTop: S.xs, fontSize: 15 }]}>{busy === 'label' ? 'Reading…' : 'Photo of label'}</Text>
      </Pressable>
    </View>
  );
  const labelHelp = (
    <>
      {labelErr && <Text style={[F.small, { color: C.below, marginTop: S.sm }]}>{labelErr}</Text>}
      <Text style={[F.small, { marginTop: S.sm }]}>
        {geminiKey
          ? 'A photo of the nutrition table is the most reliable: barcode data for supplements is patchy.'
          : 'Reading a label photo uses your free Gemini key (the same one as photo logging). Tap it to set one up.'}
      </Text>
      {geminiKey ? (
        <Pressable onPress={() => readLabel(false)} disabled={!!busy} hitSlop={6} style={{ marginTop: S.sm, alignSelf: 'flex-start' }}>
          <Text style={[F.small, { color: C.aurora }]}>Or read it from a photo or screenshot you already have →</Text>
        </Pressable>
      ) : null}
    </>
  );

  if (step === 'scan') {
    return (
      <Screen bottomPad={40} onClose={() => setStep(existing || name || Object.keys(amounts).length ? 'edit' : 'pick')}>
        <Header title="Scan a supplement" />
        <BarcodeScanner onCode={onCode} busy={!!busy} intro="Scan the barcode on the pack. You’ll check the amounts before anything is saved." />
        {busy === 'barcode' && <ActivityIndicator color={C.aurora} style={{ marginTop: S.md }} />}
        {scanMsg && (
          <Glass style={{ marginTop: S.md }}>
            <Text style={F.body}>{scanMsg}</Text>
            <View style={{ flexDirection: 'row', gap: S.sm, marginTop: S.md, flexWrap: 'wrap' }}>
              <Button title="Photo of label" small onPress={() => readLabel()} icon={<Icon name="camera" size={16} color="#04231A" />} />
              <Button title="Add it myself" small kind="ghost" onPress={() => setStep('edit')} />
            </View>
            {labelErr && <Text style={[F.small, { color: C.below, marginTop: S.sm }]}>{labelErr}</Text>}
          </Glass>
        )}
      </Screen>
    );
  }

  if (step === 'pick') {
    return (
      <Screen bottomPad={40} onClose={() => router.back()}>
        <Header title="Add a supplement" />
        {fromPack}
        {labelHelp}
        <SectionTitle>Or start from a common one</SectionTitle>
        <Text style={[F.small, { marginBottom: S.md }]}>You can edit every amount next.</Text>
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
        <Button title="Start from scratch" kind="ghost" onPress={() => { setSource(null); setStep('edit'); }} style={{ marginTop: S.lg }} />
      </Screen>
    );
  }

  return (
    <Screen bottomPad={40} onClose={() => router.back()}>
      <Header title={existing ? 'Edit supplement' : 'Your supplement'} />
      {source ? (
        <Glass style={{ marginBottom: S.lg, borderColor: 'rgba(255,197,110,0.35)' }}>
          <Text style={F.heading}>{source.title}</Text>
          <Text style={[F.small, { marginTop: 4, color: C.text }]}>{source.body}</Text>
          {source.check?.length ? (
            <Text style={[F.small, { marginTop: S.sm, color: C.below }]}>Couldn’t convert safely, add these yourself: {source.check.join(' · ')}{source.check.some((c) => /vitamin e/i.test(c)) ? '. For vitamin E in IU, pick natural or synthetic from the ingredients list.' : ''}</Text>
          ) : null}
          {source.untracked?.length ? <Text style={[F.small, { marginTop: S.sm }]}>Not tracked by Nutriscape: {source.untracked.join(' · ')}</Text> : null}
        </Glass>
      ) : null}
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
        {Object.keys(amounts).length === 0 && <Text style={[F.small, { marginBottom: S.sm }]}>Add the nutrients listed on the label, or fill them from the pack:</Text>}
        {Object.keys(amounts).length === 0 && <View style={{ marginBottom: S.md }}>{fromPack}{labelHelp}</View>}
        {Object.keys(amounts).map((k) => {
          const def = NUTRIENT_BY_ID[k];
          if (!def) return null;
          const opts = unitOptions(k);
          const u = unitOption(k, units[k]);
          const typed = parseFloat((amounts[k] ?? '').replace(',', '.'));
          const converted = u && u.id !== opts[0]?.id && Number.isFinite(typed) && typed > 0 ? toStored(k, typed, u.id) : null;
          return (
            <View key={k}>
              <View style={styles.amountRow}>
                <Text style={[F.body, { flex: 1 }]} numberOfLines={2}>{def.name}</Text>
                <View style={{ width: 96 }}>
                  <Field value={amounts[k]} onChangeText={(v) => setAmounts((a) => ({ ...a, [k]: v }))} keyboardType="decimal-pad" placeholder="0" style={{ paddingVertical: 8, fontSize: 15 }} />
                </View>
                {opts.length > 1 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Unit for ${def.name}: ${u?.label}. Change unit`}
                    onPress={() => setUnitOpen((o) => (o === k ? null : k))}
                    style={({ pressed }) => [styles.unitBtn, unitOpen === k && styles.unitBtnOn, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={styles.unitText} numberOfLines={1}>{u?.short}</Text>
                    <Icon name={unitOpen === k ? 'up' : 'down'} size={12} color={C.textDim} />
                  </Pressable>
                ) : (
                  <Text style={[styles.unitText, { width: 70, marginLeft: S.sm, marginBottom: S.md, textAlign: 'center' }]}>{u?.short}</Text>
                )}
                <Pressable hitSlop={8} accessibilityLabel={`Remove ${def.name}`} onPress={() => { setAmounts(({ [k]: _, ...rest }) => rest); setUnits(({ [k]: _u, ...rest }) => rest); }} style={{ marginLeft: S.sm, marginBottom: S.md }}>
                  <Icon name="close" size={18} color={C.textFaint} />
                </Pressable>
              </View>
              {unitOpen === k && (
                <View style={[styles.chips, { marginTop: -S.xs, marginBottom: S.md }]}>
                  {opts.map((o) => (
                    <Chip key={o.id} label={o.label} selected={o.id === u?.id} onPress={() => { setUnits((m) => ({ ...m, [k]: o.id })); setUnitOpen(null); }} />
                  ))}
                </View>
              )}
              {converted !== null && unitOpen !== k && (
                <Text style={[F.small, { fontSize: 12, marginTop: -S.sm, marginBottom: S.md, textAlign: 'right', paddingRight: 34 }]}>= {show(converted)} {def.unit}</Text>
              )}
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
      {Object.keys(amounts).length > 0 && (
        <Text style={[F.small, { marginTop: S.sm }]}>Tap the unit next to an amount to match your label: mg, µg (mcg), g, or IU for vitamins A, D and E.</Text>
      )}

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
  packBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: S.lg, borderRadius: R.lg, borderWidth: 1, borderColor: C.glassBorder, backgroundColor: C.glass, minHeight: 92 },
  unitBtn: { width: 70, height: 40, marginLeft: S.sm, marginBottom: S.md, borderRadius: R.sm, borderWidth: 1, borderColor: C.glassBorder, backgroundColor: 'rgba(18,30,56,0.82)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4 },
  unitBtnOn: { borderColor: 'rgba(92,255,176,0.55)' },
  unitText: { color: C.text, fontSize: 14, fontWeight: '600' },
});
