/**
 * Web barcode scanning that also works on iPhone. Safari has no built-in barcode
 * reader, so this runs ZXing (compiled to WebAssembly, served by the app itself)
 * on the camera feed. Browsers that do have a native reader use that instead.
 */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarcodeDetector as Ponyfill, prepareZXingModule } from 'barcode-detector/ponyfill';
import { C, F, R, S } from '../theme/theme.ts';
import { Button, Field } from './kit.tsx';

type Source = HTMLVideoElement | HTMLCanvasElement | ImageBitmap;
type Detector = { detect: (source: Source) => Promise<{ rawValue: string }[]> };
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
let zxingReady = false;

function makeDetector(): Detector {
  const Native = (globalThis as { BarcodeDetector?: new (o: object) => Detector }).BarcodeDetector;
  if (Native) return new Native({ formats: FORMATS });
  if (!zxingReady) {
    const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '');
    prepareZXingModule({
      overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? `${base}/${path}` : prefix + path) },
      fireImmediately: true,
    });
    zxingReady = true;
  }
  return new Ponyfill({ formats: FORMATS as never[] });
}

/** The middle of the frame (where the guide box is), scaled up for the decoder. */
function centreCrop(video: HTMLVideoElement, canvas: HTMLCanvasElement): HTMLCanvasElement {
  const w = video.videoWidth, h = video.videoHeight;
  const cw = Math.round(w * 0.7), ch = Math.round(h * 0.45);
  const scale = Math.min(2, 1600 / cw);
  canvas.width = Math.round(cw * scale);
  canvas.height = Math.round(ch * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx?.drawImage(video, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, canvas.width, canvas.height);
  return canvas;
}

type CamState = 'idle' | 'starting' | 'live' | 'denied' | 'unavailable';

export function BarcodeScanner({ onCode, busy, intro }: { onCode: (code: string) => void; busy?: boolean; intro?: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const busyRef = useRef(busy);
  const last = useRef<{ code: string; at: number } | null>(null);
  const [cam, setCam] = useState<CamState>('idle');
  const [manual, setManual] = useState('');
  busyRef.current = busy;

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return setCam('unavailable');
    setCam('starting');
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      // Keep refocusing as the phone moves, where the browser allows it.
      const track = stream.current.getVideoTracks()[0];
      const caps = (track?.getCapabilities?.() ?? {}) as { focusMode?: string[] };
      if (caps.focusMode?.includes('continuous')) {
        track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }).catch(() => {});
      }
      setCam('live');
    } catch (e) {
      setCam((e as Error).name === 'NotAllowedError' ? 'denied' : 'unavailable');
    }
  };

  // Attach the stream once the <video> exists, then scan a few times a second.
  useEffect(() => {
    if (cam !== 'live') return;
    const video = videoRef.current;
    if (!video || !stream.current) return;
    video.srcObject = stream.current;
    video.play().catch(() => {});
    const detector = makeDetector();
    const canvas = document.createElement('canvas');
    let alive = true;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (!alive) return;
      if (!busyRef.current && video.readyState >= 2) {
        try {
          // Alternate between the whole frame and an enlarged centre crop, which
          // helps with small or distant barcodes.
          const found = await detector.detect(frame++ % 2 ? centreCrop(video, canvas) : video);
          const code = found[0]?.rawValue;
          const now = Date.now();
          if (code && !(last.current?.code === code && now - last.current.at < 4000)) {
            last.current = { code, at: now };
            onCode(code);
          }
        } catch { /* a frame that can't be read; try the next */ }
      }
      timer = setTimeout(tick, 180);
    };
    tick();
    return () => { alive = false; clearTimeout(timer); };
  }, [cam, onCode]);

  useEffect(() => stop, []);

  // Fallback: a still photo from the iPhone's own camera (full autofocus and
  // resolution) is the most reliable read when the live view struggles.
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const fromPhoto = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.setAttribute('capture', 'environment');
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      setPhotoMsg('Reading barcode…');
      try {
        const bmp = await createImageBitmap(file);
        const found = await makeDetector().detect(bmp);
        if (found[0]?.rawValue) { setPhotoMsg(null); onCode(found[0].rawValue); }
        else setPhotoMsg('No barcode found in that photo. Fill the frame with the barcode, hold steady and try again.');
      } catch {
        setPhotoMsg("Couldn't read that photo. Try again or type the number.");
      }
    };
    input.click();
  };

  return (
    <View>
      <View style={styles.cam}>
        {cam === 'live' ? (
          <>
            {React.createElement('video', {
              ref: (el: HTMLVideoElement | null) => { videoRef.current = el; },
              playsInline: true,
              muted: true,
              autoPlay: true,
              style: { width: '100%', height: '100%', objectFit: 'cover' },
            })}
            <View pointerEvents="none" style={styles.frame} />
            <Text style={styles.camHint}>{busy ? 'Looking it up…' : 'Point at the barcode'}</Text>
          </>
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: S.xl }}>
            <Text style={[F.body, { textAlign: 'center', marginBottom: S.lg }]}>
              {cam === 'denied'
                ? 'Camera access was blocked. On iPhone: Settings → Safari → Camera → Allow, then try again.'
                : cam === 'unavailable'
                  ? 'No camera available here. Type the number under the barcode instead.'
                  : (intro ?? 'Scan packaged food to log it in seconds.')}
            </Text>
            {cam !== 'unavailable' && <Button title={cam === 'starting' ? 'Starting camera…' : 'Start camera'} onPress={start} disabled={cam === 'starting'} />}
          </View>
        )}
      </View>
      <Button title="Won't scan? Take a photo of the barcode" kind="ghost" small onPress={fromPhoto} disabled={busy} style={{ marginTop: S.md }} />
      {photoMsg && <Text style={[F.small, { textAlign: 'center', marginTop: S.sm }]}>{photoMsg}</Text>}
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
