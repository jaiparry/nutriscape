/**
 * First-run setup. Also reused from the You tab to edit the profile (?edit=1).
 */
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ACTIVITY_LABEL, Activity, computeTargets, Diet, energyTarget, Goal, LifeStage, Profile, Sex, SunExposure, Training,
} from '../nutrition/targets.ts';
import { useApp } from '../state/store.ts';
import { withWeek } from '../nutrition/activity.ts';
import { C, F, S } from '../theme/theme.ts';
import { Button, Chip, CloseButton, Field, Glass, Option, Screen, Segmented, tap } from '../ui/kit.tsx';
import { Icon } from '../ui/icons.tsx';

type Draft = Omit<Profile, 'age' | 'heightCm' | 'weightKg' | 'waistCm' | 'bodyFatPct'> & { age: string; heightCm: string; weightKg: string; ft: string; inch: string; st: string; lb: string; waist: string; bodyFat: string };

const DEFAULT: Draft = {
  name: '', sex: 'male', age: '', heightCm: '', weightKg: '', ft: '', inch: '', st: '', lb: '', waist: '', bodyFat: '',
  activity: 'moderate', goal: 'maintain', training: 'none', trainingHoursPerWeek: 0, sun: 'some', diet: 'omnivore', smoker: false, lifeStage: 'none',
};

const HOURS = [0, 2, 4, 6, 9, 13];
const HOURS_LABEL = ['None', '1–2 h', '3–5 h', '5–7 h', '8–10 h', '12 h+'];

function fromProfile(p: Profile): Draft {
  const totalIn = p.heightCm / 2.54;
  const totalLb = p.weightKg / 0.45359237;
  return {
    ...p, name: p.name ?? '', age: String(p.age), heightCm: String(Math.round(p.heightCm)), weightKg: String(Math.round(p.weightKg * 10) / 10),
    ft: String(Math.floor(totalIn / 12)), inch: String(Math.round(totalIn % 12)), st: String(Math.floor(totalLb / 14)), lb: String(Math.round(totalLb % 14)),
    waist: p.waistCm ? String(Math.round(p.waistCm)) : '', bodyFat: p.bodyFatPct ? String(p.bodyFatPct) : '',
  };
}

const num = (s: string) => {
  const v = parseFloat(s.replace(',', '.'));
  return Number.isFinite(v) ? v : NaN;
};

export default function Onboarding() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const existing = useApp((s) => s.profile);
  const setProfile = useApp((s) => s.setProfile);
  const hasWeek = useApp((s) => !!s.week);
  const insets = useSafeAreaInsets();
  const [d, setD] = useState<Draft>(() => (existing ? fromProfile(existing) : DEFAULT));
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ftin'>('cm');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'stlb'>('kg');
  const [step, setStep] = useState(edit ? 1 : 0);
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));

  const heightCm = heightUnit === 'cm' ? num(d.heightCm) : (num(d.ft || '0') * 12 + num(d.inch || '0')) * 2.54;
  const weightKg = weightUnit === 'kg' ? num(d.weightKg) : (num(d.st || '0') * 14 + num(d.lb || '0')) * 0.45359237;
  const age = num(d.age);
  // Optional. Waist uses the same units as height.
  const waistCm = d.waist.trim() ? num(d.waist) * (heightUnit === 'cm' ? 1 : 2.54) : undefined;
  const bodyFatPct = d.bodyFat.trim() ? num(d.bodyFat) : undefined;

  const basicsError =
    !(age >= 15 && age <= 100) ? 'Enter an age between 15 and 100.'
    : !(heightCm >= 120 && heightCm <= 230) ? 'Enter a height between 120 and 230 cm (3 ft 11 – 7 ft 6).'
    : !(weightKg >= 35 && weightKg <= 300) ? 'Enter a weight between 35 and 300 kg.'
    : waistCm !== undefined && !(waistCm >= 45 && waistCm <= 200) ? 'Enter a waist between 45 and 200 cm (18–79 in), or leave it empty.'
    : bodyFatPct !== undefined && !(bodyFatPct >= 3 && bodyFatPct <= 60) ? 'Enter body fat between 3 and 60%, or leave it empty.'
    : null;

  const profile: Profile | null = basicsError ? null : {
    name: d.name?.trim() || undefined, sex: d.sex, age: Math.round(age), heightCm, weightKg,
    activity: d.activity, goal: d.goal, training: d.training, trainingHoursPerWeek: d.trainingHoursPerWeek,
    sun: d.sun, diet: d.diet, smoker: d.smoker, lifeStage: d.sex === 'female' ? d.lifeStage : 'none',
    waistCm, bodyFatPct,
  };

  const week = useApp((s) => s.week);
  const summary = useMemo(() => (profile ? { t: computeTargets(profile, week ? { activity: { week } } : {}), e: energyTarget(withWeek(profile, week), week ? { week } : undefined) } : null), [JSON.stringify(profile), week]);

  const steps = ['welcome', 'basics', 'activity', 'training', 'goal', 'lifestyle', 'summary'] as const;
  const current = steps[step];
  const canNext = current !== 'basics' || !basicsError;
  const [showError, setShowError] = useState(false);

  const next = () => {
    if (!canNext) { setShowError(true); return; }
    setShowError(false);
    if (current === 'summary' && profile) {
      tap('success');
      setProfile(profile);
      if (edit) router.back(); else router.replace('/');
      return;
    }
    setStep((s) => Math.min(s + 1, steps.length - 1));
  };
  const back = () => (step === 0 || (edit && step === 1) ? router.back() : setStep((s) => s - 1));

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen
        bottomPad={140}
        floatingSpace={step > 0 ? 52 : 0}
        floating={step > 0 ? (
          <View style={[styles.header, { marginBottom: 0 }]}>
            <Pressable onPress={back} hitSlop={12} style={styles.backBtn} accessibilityLabel="Back"><Icon name="left" color={C.textDim} /></Pressable>
            <View style={styles.dots}>
              {steps.slice(1).map((_, i) => (
                <View key={i} style={[styles.dot, i < step && { backgroundColor: C.aurora, width: i === step - 1 ? 22 : 8 }]} />
              ))}
            </View>
            {edit ? <CloseButton onPress={() => router.back()} style={{ width: 36, height: 36 }} /> : <View style={{ width: 36 }} />}
          </View>
        ) : undefined}
      >

        {current === 'welcome' && (
          <View style={{ minHeight: 520, justifyContent: 'center' }}>
            <Text style={[F.tiny, { color: C.aurora, marginBottom: S.md }]}>Nutriscape</Text>
            <Text style={[F.hero, { fontSize: 42, lineHeight: 46 }]}>Every nutrient.{'\n'}Tuned to you.</Text>
            <Text style={[F.body, { color: C.textDim, marginTop: S.lg, maxWidth: 420 }]}>
              Track calories, protein, every vitamin, mineral, fat and amino acid against targets built from UK guidelines and your body, activity and goals.
            </Text>
            <Text style={[F.small, { marginTop: S.lg }]}>Takes about a minute. Everything stays on your device.</Text>
          </View>
        )}

        {current === 'basics' && (
          <View>
            <Text style={F.title}>About you</Text>
            <Text style={[F.small, { marginTop: 4, marginBottom: S.xl }]}>These set your energy needs and the right reference values for your age and sex.</Text>
            <Field label="First name (optional)" value={d.name} onChangeText={(name) => set({ name })} placeholder="What should we call you?" autoCapitalize="words" />
            <Text style={[F.tiny, { marginBottom: 6 }]}>Sex</Text>
            <View style={{ marginBottom: S.md }}>
              <Segmented<Sex> value={d.sex} onChange={(sex) => set({ sex })} options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} />
              <Text style={[F.small, { marginTop: 6, fontSize: 12 }]}>Biological sex, because reference values are set this way.</Text>
            </View>
            <Field label="Age" value={d.age} onChangeText={(age) => set({ age })} keyboardType="number-pad" suffix="years" placeholder="e.g. 28" />

            <View style={styles.unitRow}>
              <Text style={F.tiny}>Height</Text>
              <View style={{ width: 150 }}><Segmented value={heightUnit} onChange={setHeightUnit} options={[{ value: 'cm', label: 'cm' }, { value: 'ftin', label: 'ft / in' }]} /></View>
            </View>
            {heightUnit === 'cm'
              ? <Field value={d.heightCm} onChangeText={(heightCm) => set({ heightCm })} keyboardType="decimal-pad" suffix="cm" placeholder="e.g. 178" />
              : <View style={{ flexDirection: 'row', gap: S.md }}>
                  <View style={{ flex: 1 }}><Field value={d.ft} onChangeText={(ft) => set({ ft })} keyboardType="number-pad" suffix="ft" placeholder="5" /></View>
                  <View style={{ flex: 1 }}><Field value={d.inch} onChangeText={(inch) => set({ inch })} keyboardType="number-pad" suffix="in" placeholder="10" /></View>
                </View>}

            <View style={styles.unitRow}>
              <Text style={F.tiny}>Weight</Text>
              <View style={{ width: 150 }}><Segmented value={weightUnit} onChange={setWeightUnit} options={[{ value: 'kg', label: 'kg' }, { value: 'stlb', label: 'st / lb' }]} /></View>
            </View>
            {weightUnit === 'kg'
              ? <Field value={d.weightKg} onChangeText={(weightKg) => set({ weightKg })} keyboardType="decimal-pad" suffix="kg" placeholder="e.g. 75" />
              : <View style={{ flexDirection: 'row', gap: S.md }}>
                  <View style={{ flex: 1 }}><Field value={d.st} onChangeText={(st) => set({ st })} keyboardType="number-pad" suffix="st" placeholder="11" /></View>
                  <View style={{ flex: 1 }}><Field value={d.lb} onChangeText={(lb) => set({ lb })} keyboardType="number-pad" suffix="lb" placeholder="8" /></View>
                </View>}

            <Text style={[F.heading, { marginTop: S.xl }]}>Optional: muscle or fat?</Text>
            <Text style={[F.small, { marginTop: 4, marginBottom: S.md }]}>Weight and BMI can’t tell muscle from fat, which changes your protein and vitamin D targets. Your waist tells the app far more.</Text>
            <View style={{ flexDirection: 'row', gap: S.md }}>
              <View style={{ flex: 1 }}>
                <Field label="Waist" value={d.waist} onChangeText={(waist) => set({ waist })} keyboardType="decimal-pad" suffix={heightUnit === 'cm' ? 'cm' : 'in'} placeholder={heightUnit === 'cm' ? 'e.g. 82' : 'e.g. 32'} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Body fat (DXA)" value={d.bodyFat} onChangeText={(bodyFat) => set({ bodyFat })} keyboardType="decimal-pad" suffix="%" placeholder="scan only" />
              </View>
            </View>
            <Text style={[F.small, { marginTop: -4 }]}>Measure your waist at belly-button height, relaxed, after breathing out. Only add body fat if it’s from a DXA scan. Smart scales and calipers can be several kg of fat out for one person, so leave it empty otherwise: your waist is what NICE recommends.</Text>
            {showError && basicsError ? <Text style={{ color: C.low, marginTop: 4 }}>{basicsError}</Text> : null}
          </View>
        )}

        {current === 'activity' && (
          <View>
            <Text style={F.title}>How active is a typical day?</Text>
            <Text style={[F.small, { marginTop: 4, marginBottom: S.xl }]}>Include your job, walking and exercise. If unsure, pick the lower one: it's easy to change later.</Text>
            {hasWeek && <Text style={[F.small, { color: C.auroraTeal, marginTop: -S.md, marginBottom: S.lg }]}>You have a training week set up, so your calories come from that instead. This answer is only used if you stop using it.</Text>}
            {(Object.keys(ACTIVITY_LABEL) as Activity[]).map((a) => (
              <Option key={a} title={ACTIVITY_LABEL[a].title} detail={ACTIVITY_LABEL[a].detail} selected={d.activity === a} onPress={() => set({ activity: a })} />
            ))}
          </View>
        )}

        {current === 'training' && (
          <View>
            <Text style={F.title}>How do you train?</Text>
            <Text style={[F.small, { marginTop: 4, marginBottom: S.xl }]}>This tunes protein, carbohydrate and water.</Text>
            {hasWeek && <Text style={[F.small, { color: C.auroraTeal, marginTop: -S.md, marginBottom: S.lg }]}>Your training week sets this automatically. This answer is only used if you stop using it.</Text>}
            {([
              ['none', 'No regular training', 'Walking and day-to-day movement only'],
              ['strength', 'Strength / gym', 'Weights, calisthenics, building muscle'],
              ['endurance', 'Endurance', 'Running, cycling, swimming, rowing'],
              ['mixed', 'Mixed / sport', 'Football, CrossFit, martial arts, a mix'],
            ] as [Training, string, string][]).map(([v, t, det]) => (
              <Option key={v} title={t} detail={det} selected={d.training === v} onPress={() => set({ training: v, trainingHoursPerWeek: v === 'none' ? 0 : d.trainingHoursPerWeek || 4 })} />
            ))}
            {d.training !== 'none' && (
              <>
                <Text style={[F.tiny, { marginTop: S.lg, marginBottom: S.sm }]}>Hours of training per week</Text>
                <View style={styles.chips}>
                  {HOURS.slice(1).map((h, i) => (
                    <Chip key={h} label={HOURS_LABEL[i + 1]} selected={d.trainingHoursPerWeek === h} onPress={() => set({ trainingHoursPerWeek: h })} />
                  ))}
                </View>
              </>
            )}
          </View>
        )}

        {current === 'goal' && (
          <View>
            <Text style={F.title}>What's your goal?</Text>
            <Text style={[F.small, { marginTop: 4, marginBottom: S.xl }]}>Sets your calorie target and protein.</Text>
            {([
              ['lose', 'Lose fat', 'About a 20% calorie deficit with high protein to keep muscle'],
              ['maintain', 'Maintain', 'Eat to your needs and focus on nutrient quality'],
              ['gain', 'Build muscle', 'A lean 10% surplus with plenty of protein'],
            ] as [Goal, string, string][]).map(([v, t, det]) => (
              <Option key={v} title={t} detail={det} selected={d.goal === v} onPress={() => set({ goal: v })} />
            ))}
          </View>
        )}

        {current === 'lifestyle' && (
          <View>
            <Text style={F.title}>A few more things</Text>
            <Text style={[F.small, { marginTop: 4, marginBottom: S.xl }]}>Each of these changes specific targets.</Text>

            <Text style={[F.tiny, { marginBottom: S.sm }]}>Diet</Text>
            <View style={styles.chips}>
              {([['omnivore', 'Eat everything'], ['pescatarian', 'Pescatarian'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan']] as [Diet, string][]).map(([v, l]) => (
                <Chip key={v} label={l} selected={d.diet === v} onPress={() => set({ diet: v })} />
              ))}
            </View>

            <Text style={[F.tiny, { marginTop: S.xl, marginBottom: S.sm }]}>Time outdoors in daylight</Text>
            {([
              ['low', 'Rarely', 'Mostly indoors, or usually covered up'],
              ['some', 'Some', 'Out most days for a bit'],
              ['lots', 'A lot', 'Outdoors for hours, or an outdoor job'],
            ] as [SunExposure, string, string][]).map(([v, t, det]) => (
              <Option key={v} title={t} detail={det} selected={d.sun === v} onPress={() => set({ sun: v })} />
            ))}

            <Text style={[F.tiny, { marginTop: S.xl, marginBottom: S.sm }]}>Do you smoke?</Text>
            <Segmented value={d.smoker ? 'y' : 'n'} onChange={(v) => set({ smoker: v === 'y' })} options={[{ value: 'n', label: 'No' }, { value: 'y', label: 'Yes' }]} />

            {d.sex === 'female' && (
              <>
                <Text style={[F.tiny, { marginTop: S.xl, marginBottom: S.sm }]}>Pregnancy & breastfeeding</Text>
                <View style={styles.chips}>
                  {([['none', 'Neither'], ['pregnant1', 'Pregnant: 1st trimester'], ['pregnant2', '2nd trimester'], ['pregnant3', '3rd trimester'], ['breastfeeding', 'Breastfeeding']] as [LifeStage, string][]).map(([v, l]) => (
                    <Chip key={v} label={l} selected={d.lifeStage === v} onPress={() => set({ lifeStage: v })} />
                  ))}
                </View>
              </>
            )}
          </View>
        )}

        {current === 'summary' && summary && (
          <View>
            <Text style={F.title}>{d.name ? `${d.name.trim()}, here's your plan` : "Here's your plan"}</Text>
            <Text style={[F.small, { marginTop: 4, marginBottom: S.lg }]}>Every nutrient has its own target. These are the headlines.</Text>
            <Glass>
              <Text style={F.tiny}>Daily calories</Text>
              <Text style={[F.hero, F.num, { marginTop: 4 }]}>{summary.e.target.toLocaleString('en-GB')} <Text style={{ fontSize: 18, color: C.textDim }}>kcal</Text></Text>
              {summary.e.why.map((w, i) => <Text key={i} style={[F.small, { marginTop: 4 }]}>{w}</Text>)}
              <View style={styles.macroRow}>
                {[['Protein', summary.t.protein.target], ['Carbs', summary.t.carbs.target], ['Fat', summary.t.fat.target], ['Fibre', summary.t.fibre.target]].map(([l, v]) => (
                  <View key={l as string} style={styles.macro}>
                    <Text style={[F.title, F.num]}>{v}<Text style={{ fontSize: 13, color: C.textDim }}> g</Text></Text>
                    <Text style={F.small}>{l}</Text>
                  </View>
                ))}
              </View>
            </Glass>
            <Glass style={{ marginTop: S.md }}>
              <Text style={F.tiny}>Tailored for you</Text>
              {[
                ...(summary.t.protein.why ?? []),
                ...(summary.t.iron.why ?? []),
                ...(summary.t.zinc.why ?? []),
                ...(summary.t.vitC.why ?? []),
                ...(summary.t.water.why?.slice(1) ?? []),
                ...(summary.t.vitD.why?.slice(1) ?? []),
                ...(summary.t.vitB12.why?.slice(1) ?? []),
                ...(summary.t.omega3EPADHA.why ?? []),
              ].map((w, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 8, marginTop: S.sm }}>
                  <Text style={{ color: C.aurora }}>•</Text>
                  <Text style={[F.small, { flex: 1, color: C.text }]}>{w}</Text>
                </View>
              ))}
            </Glass>
            <Text style={[F.small, { marginTop: S.md, textAlign: 'center' }]}>You can add your supplements in the You tab.</Text>
          </View>
        )}
      </Screen>

      <View style={[styles.footer, { paddingBottom: insets.bottom + S.lg }]}>
        <Button
          title={current === 'welcome' ? 'Get started' : current === 'summary' ? (edit ? 'Save changes' : 'Start tracking') : 'Continue'}
          onPress={next}
          style={{ width: '100%', maxWidth: 520 }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: S.xl },
  backBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(16,28,54,0.92)', borderWidth: 1, borderColor: C.glassBorder },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(160,200,255,0.18)' },
  unitRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: S.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: S.lg, paddingTop: S.md, alignItems: 'center' },
  macroRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: S.lg },
  macro: { alignItems: 'flex-start' },
});
