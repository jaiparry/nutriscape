/**
 * Add or edit a supplement: start from a preset or from scratch, then set the
 * amount of each nutrient in one dose and how many doses a day.
 */
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { describeError } from '../ai/gemini.ts';
import { fromNutrientUnit, toNutrientUnit, unitOptions, type InputUnit } from '../nutrition/units.ts';
import { amountsFrom, convertLine, readLabel } from '../ai/label.ts';
import { lookupProductInfo } from '../food/off.ts';
import { BarcodeScanner } from '../ui/BarcodeScanner'; // .web.tsx on web
import { photoForAi, takePhoto } from '../ui/photo.ts';
import { router, useLocalSearchParams } from 'expo-router';
import { NUTRIENT_BY_ID, NUTRIENTS, NutrientAmounts } from '../nutrition/nutrients.ts';
import { SUPPLEMENT_PRESETS } from '../nutrition/supplements.ts';
import { adviseSupplement } from '../nutrition/supplementAdvice.ts';
import type { Verdict } from '../nutrition/supplementAdvice.ts';
import { dateKey } from '../nutrition/totals.ts';
import type { NutrientAmounts as Amounts } from '../nutrition/nutrients.ts';
import { useRange, useTargets } from '../state/useDay.ts';
import { uid, useApp } from '../state/store.ts';
import { C, F, R, S } from '../theme/theme.ts';
import { Icon } from '../ui/icons.tsx';
import { Button, Chip, CLOSE_SPACE, Field, Glass, Screen, SectionTitle, Segmented, tap } from '../ui/kit.tsx';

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
  const [amounts, setAmounts] = useState<Record<string, string>>(() => shown(existing?.perDose ?? {}, existing?.units));
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  /** The unit each amount is typed in (defaults to the nutrient's own unit). */
  const [units, setUnits] = useState<Record<string, InputUnit>>(() => (existing?.units ?? {}) as Record<string, InputUnit>);
  const unitOf = (k: string): InputUnit => units[k] ?? (NUTRIENT_BY_ID[k]?.unit as InputUnit);
  const nextUnit = (k: string) => {
    const opts = unitOptions(k);
    if (opts.length < 2) return;
    tap('select');
    setUnits((u) => ({ ...u, [k]: opts[(opts.indexOf(unitOf(k)) + 1) % opts.length] }));
  };
  const { barcode: barcodeParam } = useLocalSearchParams<{ barcode?: string }>();
  const [barcode, setBarcode] = useState<string | undefined>(existing?.barcode ?? barcodeParam);
  const [readNote, setReadNote] = useState<{ skipped: string[]; serving?: string } | null>(null);
  const saveToLibrary = useApp((s) => s.saveToLibrary);

  const filled = (f: Filled) => {
    setName(f.name);
    setDoses(String(f.dosesPerDay));
    setAmounts(shown(f.perDose, f.units));
    setUnits((f.units ?? {}) as Record<string, InputUnit>);
    setBarcode(f.barcode);
    setReadNote(f.fromLabel ? { skipped: f.skipped, serving: f.servingText } : null);
    setPicked(true);
  };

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
    const n = toNutrientUnit(k, parseFloat(v.replace(',', '.')), unitOf(k));
    if (n !== undefined && Number.isFinite(n) && n > 0) parsed[k] = Math.round(n * 1e4) / 1e4;
  }
  const dosesN = Math.max(1, Math.round(parseFloat(doses) || 1));
  const valid = name.trim().length > 0 && Object.keys(parsed).length > 0;

  const save = () => {
    // Remember the unit you typed each amount in, so it opens the same way next time.
    const kept = Object.fromEntries(Object.keys(parsed).filter((k) => units[k] && units[k] !== NUTRIENT_BY_ID[k]?.unit).map((k) => [k, units[k]]));
    const unitsSaved = Object.keys(kept).length ? { units: kept } : {};
    upsert({ id: existing?.id ?? uid(), name: name.trim(), perDose: parsed, dosesPerDay: dosesN, active: existing?.active ?? true, ...(when === 'training' ? { when } : {}), ...(barcode ? { barcode } : {}), ...unitsSaved });
    if (barcode) saveToLibrary(barcode, { name: name.trim(), perDose: parsed, dosesPerDay: dosesN, ...unitsSaved });
    router.back();
  };

  if (!picked) {
    return (
      <Screen bottomPad={40} onClose={() => router.back()}>
        <Header title="Add a supplement" />
        <SupplementScan initialBarcode={barcodeParam} onFilled={filled} />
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
        <Button title="Start from scratch" kind="ghost" onPress={() => setPicked(true)} style={{ marginTop: S.lg }} />
      </Screen>
    );
  }

  return (
    <Screen bottomPad={40} onClose={() => router.back()}>
      <Header title={existing ? 'Edit supplement' : 'Your supplement'} />
      {readNote && (
        <Glass style={{ marginBottom: S.md, borderColor: 'rgba(92,255,176,0.4)' }}>
          <Text style={[F.body, { fontWeight: '600' }]}>Read from the label</Text>
          <Text style={F.small}>Gemini copied each amount as printed{readNote.serving ? ` for one serving (${readNote.serving})` : ''}, and the app converted the units. Check them against the packet before saving: a misread digit is possible.</Text>
          {readNote.skipped.length > 0 && <Text style={[F.small, { marginTop: 4 }]}>Left out (not tracked by Nutriscape, or a unit that can’t be converted safely): {readNote.skipped.join(', ')}.</Text>}
        </Glass>
      )}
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
        {Object.keys(amounts).length > 0 && <Text style={[F.small, { marginBottom: S.sm }]}>Type the amount as printed, then tap the unit to match the label (g, mg, µg or IU). It’s converted for you.</Text>}
        {Object.keys(amounts).map((k) => {
          const def = NUTRIENT_BY_ID[k];
          if (!def) return null;
          return (
            <View key={k} style={styles.amountRow}>
              <Text style={[F.body, { flex: 1 }]} numberOfLines={1}>{def.name}</Text>
              <View style={{ width: 92 }}>
                <Field value={amounts[k]} onChangeText={(v) => setAmounts((a) => ({ ...a, [k]: v }))} keyboardType="decimal-pad" style={{ paddingVertical: 8, fontSize: 15 }} accessibilityLabel={`${def.name} amount`} />
              </View>
              <Pressable onPress={() => nextUnit(k)} disabled={unitOptions(k).length < 2} accessibilityRole="button" accessibilityLabel={`Unit: ${unitOf(k)}. Tap to change`}
                style={[styles.unitPill, unitOptions(k).length < 2 && { opacity: 0.5 }]}>
                <Text style={styles.unitText} numberOfLines={1}>{unitOf(k)}</Text>
                {unitOptions(k).length > 1 && <Text style={[styles.unitText, { color: C.textFaint }]}> ⇅</Text>}
              </Pressable>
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
  unitPill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minWidth: 74, height: 40, marginLeft: S.sm, marginBottom: S.md, paddingHorizontal: S.sm, borderRadius: R.md, borderWidth: 1, borderColor: 'rgba(92,255,176,0.35)', backgroundColor: 'rgba(92,255,176,0.08)' },
  unitText: { color: C.text, fontSize: 14, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(160,200,255,0.08)' },
});


interface Filled { name: string; perDose: NutrientAmounts; units?: Record<string, string>; dosesPerDay: number; barcode?: string; fromLabel: boolean; skipped: string[]; servingText?: string }

/** Scan a supplement's barcode: instant if scanned before, otherwise Gemini reads the label from a photo. */
function SupplementScan({ initialBarcode, onFilled }: { initialBarcode?: string; onFilled: (f: Filled) => void }) {
  const key = useApp((s) => s.geminiKey);
  const library = useApp((s) => s.supplementLibrary);
  const [stage, setStage] = useState<'idle' | 'scan' | 'photo'>(initialBarcode ? 'photo' : 'idle');
  const [code, setCode] = useState<string | undefined>(initialBarcode);
  const [product, setProduct] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Arriving from a food scan with a barcode: fill instantly if saved, else fetch the name for the prompt.
  React.useEffect(() => {
    if (!initialBarcode) return;
    if (library[initialBarcode]) { onFilled({ ...library[initialBarcode], barcode: initialBarcode, fromLabel: false, skipped: [] }); return; }
    lookupProductInfo(initialBarcode).then((info) => {
      if (info?.name) setProduct([info.brand, info.name].filter(Boolean).join(' '));
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onCode = async (c: string) => {
    setMessage(null);
    const saved = library[c];
    if (saved) { onFilled({ ...saved, barcode: c, fromLabel: false, skipped: [] }); return; }
    setBusy(true);
    const info = await lookupProductInfo(c);
    setBusy(false);
    setCode(c);
    setProduct(info?.name ? [info.brand, info.name].filter(Boolean).join(' ') : undefined);
    setStage('photo');
  };

  const readPhoto = async (camera: boolean) => {
    setMessage(null);
    let uri: string | null;
    try { uri = await takePhoto(camera); } catch (e) { setMessage((e as Error).message); return; }
    if (!uri) return;
    setBusy(true);
    try {
      const r = await readLabel(key, await photoForAi(uri, 1600), 'supplement');
      if (!r.isLabel) { setMessage(r.note || 'Couldn’t find a supplement facts panel in that photo. Get closer, so the table fills the frame, with no glare.'); return; }
      const perDose = amountsFrom(r, 'serving');
      if (!Object.keys(perDose).length) { setMessage('Gemini read the label but found nothing Nutriscape tracks. Add the amounts by hand instead.'); return; }
      const skipped = r.lines.filter((l) => !convertLine(l).length).map((l) => l.name).filter(Boolean);
      const name = product || [r.brand, r.product].filter(Boolean).join(' ') || 'Supplement';
      onFilled({ name, perDose, dosesPerDay: r.dosesPerDay ?? 1, barcode: code, fromLabel: true, skipped, servingText: r.servingText });
    } catch (e) {
      setMessage(describeError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Glass style={{ marginBottom: S.md }}>
      <Text style={[F.body, { fontWeight: '600' }]}>Scan it</Text>
      {stage === 'idle' && (
        <>
          <Text style={F.small}>Scan the barcode. The first time, take a photo of the label and Gemini reads every amount. After that, the same barcode fills in instantly.</Text>
          <Button title="Scan barcode" onPress={() => setStage('scan')} style={{ marginTop: S.md }} icon={<Icon name="barcode" size={18} color={C.skyTop} />} />
          <Button title="No barcode? Photo of the label" kind="ghost" small onPress={() => setStage('photo')} style={{ marginTop: S.sm }} />
        </>
      )}
      {stage === 'scan' && (
        <View style={{ marginTop: S.sm }}>
          <BarcodeScanner onCode={onCode} busy={busy} />
          <Button title="Cancel" kind="ghost" small onPress={() => setStage('idle')} style={{ marginTop: S.sm }} />
        </View>
      )}
      {stage === 'photo' && (
        <>
          <Text style={F.small}>
            {code ? `${product ? `“${product}”` : `Barcode ${code}`} isn’t saved yet. ` : ''}
            Take a close, sharp photo of the Supplement facts / Nutrition information table, filling the frame, without glare.
          </Text>
          {key ? (
            <>
              <Button title="Take photo of the label" onPress={() => readPhoto(true)} disabled={busy} style={{ marginTop: S.md }} icon={<Icon name="camera" size={18} color={C.skyTop} />} />
              <Button title="Choose from photos" kind="ghost" small onPress={() => readPhoto(false)} disabled={busy} style={{ marginTop: S.sm }} />
            </>
          ) : (
            <>
              <Text style={[F.small, { marginTop: S.sm }]}>Reading labels uses your free Gemini key, which isn’t set up yet.</Text>
              <Button title="Set up Gemini" onPress={() => router.push('/gemini')} style={{ marginTop: S.sm }} />
            </>
          )}
          <Button title="Back" kind="ghost" small onPress={() => { setStage('idle'); setCode(undefined); setProduct(undefined); }} style={{ marginTop: S.sm }} />
        </>
      )}
      {busy && <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, marginTop: S.md }}><ActivityIndicator color={C.aurora} /><Text style={F.small}>{stage === 'photo' ? 'Reading the label… (about 10–30 s)' : 'Looking it up…'}</Text></View>}
      {message && <Text style={[F.small, { marginTop: S.md, color: C.below }]}>{message}</Text>}
    </Glass>
  );
}

/** Stored amounts (in each nutrient's unit) as text in the unit they were typed in. */
function shown(perDose: NutrientAmounts, units?: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(perDose).map(([k, v]) => {
    const u = units?.[k] as InputUnit | undefined;
    const back = u ? fromNutrientUnit(k, v!, u) : undefined;
    return [k, String(back ?? v)];
  }));
}
