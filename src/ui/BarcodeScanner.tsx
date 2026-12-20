/**
 * Live barcode scanning with the camera, plus typing the number as a fallback
 * (some browsers, e.g. Safari on iPhone, can't read barcodes from the web).
 */
import React, { useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { C, F, R, S } from '../theme/theme.ts';
import { Button, Field } from './kit.tsx';

const WEB_CAN_SCAN = Platform.OS !== 'web' || (typeof window !== 'undefined' && 'BarcodeDetector' in window);

export function BarcodeScanner({ onCode, busy, intro }: { onCode: (code: string) => void; busy?: boolean; intro?: string }) {
  const [perm, requestPerm] = useCameraPermissions();
  const [manual, setManual] = useState('');
  const last = useRef<{ code: string; at: number } | null>(null);

  const handle = (code: string) => {
    const now = Date.now();
    // The camera reports the same code many times a second; act once.
    if (busy || (last.current && last.current.code === code && now - last.current.at < 4000)) return;
    last.current = { code, at: now };
    onCode(code);
  };

  return (
    <View>
      {WEB_CAN_SCAN ? (
        perm?.granted ? (
          <View style={styles.cam}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
              onBarcodeScanned={busy ? undefined : (r) => handle(r.data)}
            />
            <View pointerEvents="none" style={styles.frame} />
            <Text style={styles.camHint}>{busy ? 'Looking it up…' : 'Point at the barcode'}</Text>
          </View>
        ) : (
          <View style={[styles.cam, { alignItems: 'center', justifyContent: 'center', padding: S.xl }]}>
            <Text style={[F.body, { textAlign: 'center', marginBottom: S.lg }]}>
              {perm && !perm.canAskAgain ? 'Camera access is off for Nutriscape. Turn it on in Settings, or type the number below.' : (intro ?? 'Scan packaged food to log it in seconds.')}
            </Text>
            {(!perm || perm.canAskAgain) && <Button title="Allow camera" onPress={requestPerm} />}
          </View>
        )
      ) : (
        <Text style={[F.small, { marginBottom: S.md }]}>This browser can’t read barcodes from the camera. Type the number under the barcode instead (the app version scans live).</Text>
      )}
      <View style={{ flexDirection: 'row', gap: S.sm, alignItems: 'flex-end', marginTop: S.lg }}>
        <View style={{ flex: 1 }}>
          <Field
            label="Or type the barcode number"
            value={manual}
            onChangeText={(t) => setManual(t.replace(/\D/g, ''))}
            keyboardType="number-pad"
            placeholder="e.g. 5000157024671"
            returnKeyType="search"
            onSubmitEditing={() => manual.length >= 8 && onCode(manual)}
          />
        </View>
        <Button title="Look up" small onPress={() => onCode(manual)} disabled={manual.length < 8 || busy} style={{ marginBottom: S.md, height: 50 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cam: { height: 300, borderRadius: R.lg, overflow: 'hidden', backgroundColor: 'rgba(160,200,255,0.06)', borderWidth: 1, borderColor: C.glassBorder },
  frame: { position: 'absolute', left: '12%', right: '12%', top: '32%', bottom: '32%', borderRadius: 14, borderWidth: 2, borderColor: C.aurora },
  camHint: { position: 'absolute', bottom: 14, alignSelf: 'center', color: C.text, fontWeight: '600', backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, overflow: 'hidden' },
});
