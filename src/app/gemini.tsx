/** One-time setup for photo recognition with a free Google Gemini key. */
import React, { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { availableModels, describeError } from '../ai/gemini.ts';
import { useApp } from '../state/store.ts';
import { C, F, R, S } from '../theme/theme.ts';
import { Icon } from '../ui/icons.tsx';
import { Button, Field, Glass, Screen, tap } from '../ui/kit.tsx';

const STUDIO = 'https://aistudio.google.com/app/apikey';

function Step({ n, title, children }: { n: number; title: string; children?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: S.md, marginTop: S.lg }}>
      <View style={styles.num}><Text style={{ color: '#04231A', fontWeight: '800' }}>{n}</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={F.heading}>{title}</Text>
        {children}
      </View>
    </View>
  );
}

export default function GeminiSetup() {
  const saved = useApp((s) => s.geminiKey);
  const setKey = useApp((s) => s.setGeminiKey);
  const [key, setLocal] = useState(saved);
  const [state, setState] = useState<{ kind: 'idle' | 'checking' | 'ok' | 'error'; text?: string }>(saved ? { kind: 'ok', text: 'Saved on this device.' } : { kind: 'idle' });
  const close = () => (router.canGoBack() ? router.back() : router.replace('/you'));

  const check = async () => {
    const k = key.trim();
    if (!k) return;
    setState({ kind: 'checking' });
    try {
      const plan = await availableModels(k);
      setKey(k);
      tap('success');
      setState({ kind: 'ok', text: `Working. Photos use ${plan.quick[0]} (fast), with ${plan.careful[0]} for “look more carefully”.` });
    } catch (e) {
      setState({ kind: 'error', text: describeError(e) });
    }
  };

  return (
    <Screen bottomPad={40}>
      <View style={styles.header}>
        <Pressable hitSlop={12} onPress={close} style={styles.headerBtn} accessibilityLabel="Close"><Icon name="close" /></Pressable>
        <Text style={[F.title, { flex: 1 }]}>Photo recognition</Text>
      </View>
      <Text style={[F.body, { color: C.textDim, marginTop: S.md }]}>
        Nutriscape uses Google Gemini to spot the foods in your photo and estimate how much there is. Google’s free tier covers personal use. You just need your own free key.
      </Text>

      <Glass style={{ marginTop: S.lg }}>
        <Step n={1} title="Open Google AI Studio">
          <Text style={F.small}>Sign in with any Google account. No card needed.</Text>
          <Button title="Open aistudio.google.com" kind="ghost" small onPress={() => Linking.openURL(STUDIO)} style={{ marginTop: S.sm, alignSelf: 'flex-start' }} />
        </Step>
        <Step n={2} title="Tap “Create API key”">
          <Text style={F.small}>If it asks for a project, let it create one. Then copy the key.</Text>
        </Step>
        <Step n={3} title="Paste it here">
          <View style={{ marginTop: S.sm }}>
            <Field
              value={key}
              onChangeText={(t) => { setLocal(t); if (state.kind !== 'checking') setState({ kind: 'idle' }); }}
              placeholder="Paste your key"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={state.kind === 'ok'}
              accessibilityLabel="Gemini API key"
            />
          </View>
          <Button title={state.kind === 'checking' ? 'Checking…' : 'Save and test'} onPress={check} disabled={!key.trim() || state.kind === 'checking'} />
          {state.kind === 'checking' && <ActivityIndicator color={C.aurora} style={{ marginTop: S.sm }} />}
          {state.text && (
            <Text style={[F.small, { marginTop: S.sm, color: state.kind === 'ok' ? C.good : C.low }]}>
              {state.kind === 'ok' ? '✓ ' : ''}{state.text}
            </Text>
          )}
        </Step>
      </Glass>

      <Glass style={{ marginTop: S.lg }}>
        <Text style={F.tiny}>Good to know</Text>
        <Text style={[F.small, styles.p]}>• Your key is stored only on this device. It’s not included in backups, so add it again on a new phone.</Text>
        <Text style={[F.small, styles.p]}>• A photo is sent to Google only when you use photo recognition. On the free tier Google may use what you send to improve its products, so keep it to food.</Text>
        <Text style={[F.small, styles.p]}>• The free tier has per-minute and daily limits, far more than a day of meals. If one model is busy, Nutriscape tries another automatically.</Text>
        <Text style={[F.small, styles.p]}>• Gemini estimates amounts from the picture. It’s good at recognising food and rougher on portion size, so glance at the grams before logging.</Text>
      </Glass>

      {saved ? (
        <Button title="Remove key" kind="danger" onPress={() => { setKey(''); setLocal(''); setState({ kind: 'idle' }); }} style={{ marginTop: S.lg }} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  headerBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(160,200,255,0.10)', alignItems: 'center', justifyContent: 'center' },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.aurora, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  p: { marginTop: S.sm, borderRadius: R.sm },
});
