import React, { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ACTIVITY_LABEL, bmi, computeTargets, energyTarget } from '../../nutrition/targets.ts';
import { sessionShort, weekSummary, withWeek, WEEKDAYS } from '../../nutrition/activity.ts';
import { dateKey } from '../../nutrition/totals.ts';
import { isBackupFile, makeBackup, useApp } from '../../state/store.ts';
import { useOfflineStatus } from '../../state/offline';
import { C, F, S } from '../../theme/theme.ts';
import { Icon } from '../../ui/icons.tsx';
import { Button, Glass, Screen, SectionTitle } from '../../ui/kit.tsx';
import { WeightCard } from '../../ui/WeightCard.tsx';

const GOAL = { lose: 'Lose fat', maintain: 'Maintain', gain: 'Build muscle' };
const TRAINING = { none: 'No regular training', strength: 'Strength', endurance: 'Endurance', mixed: 'Mixed / sport' };
const DIET = { omnivore: 'Eats everything', pescatarian: 'Pescatarian', vegetarian: 'Vegetarian', vegan: 'Vegan' };
const SUN = { low: 'Rarely outdoors', some: 'Some daylight', lots: 'Lots of daylight' };

export function confirmAction(title: string, message: string, ok: string, onOk: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onOk();
    return;
  }
  Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: ok, style: 'destructive', onPress: onOk }]);
}

function notify(title: string, message: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${message}`);
  else Alert.alert(title, message);
}

export default function You() {
  const profile = useApp((s) => s.profile);
  const geminiKey = useApp((s) => s.geminiKey);
  const week = useApp((s) => s.week);
  const supplements = useApp((s) => s.supplements);
  const entriesCount = useApp((s) => s.entries.length);
  const upsert = useApp((s) => s.upsertSupplement);
  const importBackup = useApp((s) => s.importBackup);
  const resetAll = useApp((s) => s.resetAll);
  const setProfile = useApp((s) => s.setProfile);
  const [busy, setBusy] = useState(false);
  if (!profile) return null;
  const e = energyTarget(withWeek(profile, week), week ? { week } : undefined);
  const ws = week ? weekSummary(week) : null;
  const dayKcal = week ? week.days.map((ss) => computeTargets(profile, { activity: { week, day: { sessions: ss } } }).energy.target!) : [];

  const exportData = async () => {
    const json = JSON.stringify(makeBackup(), null, 2);
    const filename = `nutriscape-backup-${dateKey()}.json`;
    try {
      if (Platform.OS === 'web') {
        const blob = new Blob([json], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        return;
      }
      const file = new File(Paths.cache, filename);
      if (file.exists) file.delete();
      file.create();
      file.write(json);
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save your Nutriscape backup' });
    } catch (err) {
      notify('Export failed', String(err));
    }
  };

  const importData = async () => {
    try {
      setBusy(true);
      const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const text = asset.file ? await asset.file.text() : await new File(asset.uri).text();
      const data = JSON.parse(text);
      if (!isBackupFile(data)) { notify('Not a Nutriscape backup', 'That file doesn’t look like a backup made by this app.'); return; }
      confirmAction(
        'Replace your data?',
        `This backup has ${data.data.entries.length} logged foods from ${data.exportedAt.slice(0, 10)}. It will replace everything currently on this device (${entriesCount} foods).`,
        'Replace',
        () => importBackup(data),
      );
    } catch (err) {
      notify('Couldn’t read that file', String(err));
    } finally {
      setBusy(false);
    }
  };

  const rows: [string, string][] = [
    ['Age', `${profile.age}`],
    ['Height', `${Math.round(profile.heightCm)} cm`],
    ['Weight', `${Math.round(profile.weightKg * 10) / 10} kg · BMI ${bmi(profile).toFixed(1)}`],
    ...(profile.waistCm || profile.bodyFatPct ? [['Body', [profile.waistCm && `Waist ${Math.round(profile.waistCm)} cm`, profile.bodyFatPct && `${profile.bodyFatPct}% body fat`].filter(Boolean).join(' · ')] as [string, string]] : []),
    ...(week && ws
      ? ([['Usual steps', `About ${week.usualSteps.toLocaleString('en-GB')} a day`], ['Training', ws.training === 'none' ? 'Rest all week' : `${TRAINING[ws.training]}, ${ws.hours} h/week (from your week)`]] as [string, string][])
      : ([['Activity', ACTIVITY_LABEL[profile.activity].title], ['Training', profile.training === 'none' ? TRAINING.none : `${TRAINING[profile.training]}, ~${profile.trainingHoursPerWeek} h/week`]] as [string, string][])),
    ['Goal', GOAL[profile.goal]],
    ['Diet', DIET[profile.diet]],
    ['Daylight', SUN[profile.sun]],
  ];
  if (profile.smoker) rows.push(['Smoker', 'Yes']);
  if (profile.lifeStage !== 'none') rows.push(['Life stage', profile.lifeStage === 'breastfeeding' ? 'Breastfeeding' : `Pregnant (trimester ${profile.lifeStage.slice(-1)})`]);

  return (
    <Screen>
      <Text style={F.title}>{profile.name ? profile.name : 'You'}</Text>
      <Text style={[F.small, { marginTop: 4 }]}>Your targets update instantly when anything here changes.</Text>

      <Glass style={{ marginTop: S.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flexShrink: 1 }}>
            <Text style={F.tiny}>{week ? 'Average daily target' : 'Daily target'}</Text>
            <Text style={[F.hero, F.num, { marginTop: 2 }]}>{e.target.toLocaleString('en-GB')}<Text style={{ fontSize: 16, color: C.textDim }}> kcal</Text></Text>
            <Text style={F.small}>
              {dayKcal.length && Math.min(...dayKcal) !== Math.max(...dayKcal)
                ? `${Math.min(...dayKcal).toLocaleString('en-GB')} on rest days · up to ${Math.max(...dayKcal).toLocaleString('en-GB')}`
                : `Maintenance ≈ ${e.tdee.toLocaleString('en-GB')} · resting ≈ ${e.bmr.toLocaleString('en-GB')}`}
            </Text>
          </View>
          <Button title="Edit" kind="ghost" small onPress={() => router.push('/onboarding?edit=1')} icon={<Icon name="edit" size={16} />} />
        </View>
        <View style={styles.adjust}>
          <View style={{ flex: 1 }}>
            <Text style={[F.body, { fontWeight: '600', fontSize: 15 }]}>Adjust calories</Text>
            <Text style={F.small}>{profile.calorieAdjust ? `${profile.calorieAdjust > 0 ? '+' : '−'}${Math.abs(profile.calorieAdjust)} kcal on every day` : 'No adjustment'}</Text>
          </View>
          {([-50, 50] as const).map((step) => (
            <Pressable
              key={step}
              accessibilityLabel={step < 0 ? 'Fewer calories' : 'More calories'}
              hitSlop={6}
              onPress={() => { const v = Math.max(-1500, Math.min(1500, (profile.calorieAdjust ?? 0) + step)); setProfile({ ...profile, calorieAdjust: v || undefined }); }}
              style={styles.stepBtn}
            >
              <Icon name={step < 0 ? 'minus' : 'plus'} size={18} color={C.text} />
            </Pressable>
          ))}
        </View>
        <Text style={[F.small, { marginTop: S.xs }]}>
          Any calorie equation can be about 15% out for one person (SACN 2011). Log your weight below: after 3 weeks of weigh-ins and logged food, the app works out your real maintenance and suggests the exact adjustment.
        </Text>
        <View style={{ marginTop: S.md }}>
          {rows.map(([k, v]) => (
            <View key={k} style={styles.kv}>
              <Text style={F.small}>{k}</Text>
              <Text style={[F.body, { fontSize: 14, flexShrink: 1, textAlign: 'right' }]}>{v}</Text>
            </View>
          ))}
        </View>
      </Glass>

      <SectionTitle>Weight</SectionTitle>
      <WeightCard />

      <SectionTitle right={<Pressable onPress={() => router.push('/week')} hitSlop={8}><Text style={{ color: C.aurora, fontWeight: '600' }}>{week ? 'Edit' : 'Set up'}</Text></Pressable>}>Training week</SectionTitle>
      <Pressable onPress={() => router.push('/week')}>
        <Glass>
          {week ? (
            <View style={{ gap: 4 }}>
              {WEEKDAYS.map((d, i) => (
                <View key={d} style={styles.kv}>
                  <Text style={F.small}>{d}</Text>
                  <Text style={[F.body, { fontSize: 14, flexShrink: 1, textAlign: 'right' }]} numberOfLines={1}>
                    {week.days[i].length ? week.days[i].map(sessionShort).join(' + ') : 'Rest'}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={F.small}>Add the days you train and what you do, and your calories, carbs and water will follow each day instead of being the same every day.</Text>
          )}
        </Glass>
      </Pressable>

      <SectionTitle right={<Pressable onPress={() => router.push('/supplement')} hitSlop={8}><Text style={{ color: C.aurora, fontWeight: '600' }}>+ Add</Text></Pressable>}>Supplements</SectionTitle>
      <Glass padded={false}>
        {supplements.length === 0 && (
          <Pressable onPress={() => router.push('/supplement')} style={styles.row}>
            <Icon name="pill" color={C.textDim} />
            <Text style={[F.small, { flex: 1 }]}>Add the supplements you take so they count towards your totals and upper limits.</Text>
          </Pressable>
        )}
        {supplements.map((s, i) => (
          <View key={s.id} style={[styles.row, i > 0 && styles.border]}>
            <Pressable style={{ flex: 1 }} onPress={() => router.push(`/supplement?id=${s.id}`)}>
              <Text style={[F.body, { fontWeight: '600', opacity: s.active ? 1 : 0.5 }]}>{s.name}</Text>
              <Text style={F.small}>{s.dosesPerDay} {s.dosesPerDay === 1 ? 'dose' : 'doses'} a day · {Object.keys(s.perDose).length} {Object.keys(s.perDose).length === 1 ? "nutrient" : "nutrients"}</Text>
            </Pressable>
            <Switch
              value={s.active}
              onValueChange={(active) => upsert({ ...s, active })}
              trackColor={{ true: 'rgba(92,255,176,0.5)', false: 'rgba(160,200,255,0.15)' }}
              thumbColor={s.active ? C.aurora : '#C9D6EE'}
            />
          </View>
        ))}
      </Glass>

      {Platform.OS === 'web' && <OfflineCard />}

      {Platform.OS === 'web' && (
        <Pressable onPress={() => { window.location.assign(`${(process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '')}/diag.html`); }} style={{ marginTop: S.md }}>
          <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
            <Icon name="info" color={C.textDim} />
            <View style={{ flex: 1 }}>
              <Text style={F.heading}>App check & updates</Text>
              <Text style={F.small}>Version {typeof document !== 'undefined' ? document.querySelector('meta[name="nutriscape-build"]')?.getAttribute('content') ?? 'unknown' : 'unknown'}. Compare with the newest version and force an update.</Text>
            </View>
            <Icon name="right" size={18} color={C.textDim} />
          </Glass>
        </Pressable>
      )}

      <SectionTitle>Photo recognition</SectionTitle>
      <Pressable onPress={() => router.push('/gemini')}>
        <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
          <Icon name="camera" color={geminiKey ? C.aurora : C.textDim} />
          <View style={{ flex: 1 }}>
            <Text style={F.heading}>Google Gemini</Text>
            <Text style={F.small}>{geminiKey ? 'On · free key saved on this device' : 'Off · set up a free key to recognise food in photos'}</Text>
          </View>
          <Icon name="right" size={18} color={C.textDim} />
        </Glass>
      </Pressable>

      <SectionTitle>Your data</SectionTitle>
      <Glass>
        <Text style={F.small}>Everything is stored only on this device. Export a backup file to keep it safe or to move it to another device (phone → laptop), then import it there.</Text>
        <View style={{ flexDirection: 'row', gap: S.md, marginTop: S.md }}>
          <Button title="Export backup" kind="ghost" small onPress={exportData} style={{ flex: 1 }} />
          <Button title={busy ? 'Opening…' : 'Import backup'} kind="ghost" small onPress={importData} disabled={busy} style={{ flex: 1 }} />
        </View>
        <Button
          title="Erase everything"
          kind="danger"
          small
          onPress={() => confirmAction('Erase all data?', 'Your profile, logs and supplements will be deleted from this device. This cannot be undone.', 'Erase', () => { resetAll(); router.replace('/onboarding'); })}
          style={{ marginTop: S.md }}
        />
      </Glass>

      <Text style={[F.small, { fontSize: 12, marginTop: S.xl, textAlign: 'center', color: C.textFaint }]}>
        Targets are based on UK Dietary Reference Values (COMA/SACN), EFSA, NHS and WHO guidance. Nutriscape is for general wellbeing, not medical advice. If you have a medical condition, check your targets with your GP or a dietitian.
      </Text>
      <Text style={[F.small, { fontSize: 12, marginTop: S.sm, textAlign: 'center', color: C.textFaint }]}>
        Food data: USDA FoodData Central. Branded products and barcodes: Open Food Facts, available under the Open Database Licence.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  adjust: { flexDirection: 'row', alignItems: 'center', gap: S.sm, marginTop: S.md, paddingTop: S.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.hairline },
  stepBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(160,200,255,0.10)' },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7, gap: S.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.hairline },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingVertical: 14 },
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.hairline },
});

/** Tells you plainly whether this copy of the app will open with no signal. */
function OfflineCard() {
  const { state, homeScreen } = useOfflineStatus();
  const ready = state === 'ready';
  const title = ready ? 'Ready to use offline' : state === 'preparing' ? 'Saving for offline use…' : state === 'dev' ? 'Offline mode is off in development' : 'Offline use not available here';
  let detail = ready
    ? 'Logging, search, targets and trends work with no signal. Barcode lookups and photo recognition need signal.'
    : state === 'preparing'
      ? 'Keep the app open with signal for a few seconds. This also happens once after each update.'
      : state === 'dev' ? 'It switches on in the published app.' : 'This browser can’t save the app for offline use.';
  if (!homeScreen && state !== 'dev') detail += ' You’re in a Safari tab: the home-screen icon keeps its own separate copy and data, so check there too.';
  return (
    <>
      <SectionTitle>Offline</SectionTitle>
      <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
        <Icon name={ready ? 'check' : 'info'} color={ready ? C.aurora : C.textDim} />
        <View style={{ flex: 1 }}>
          <Text style={F.heading}>{title}</Text>
          <Text style={F.small}>{detail}</Text>
        </View>
      </Glass>
    </>
  );
}
