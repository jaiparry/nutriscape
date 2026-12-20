/**
 * Shared building blocks: glass cards, buttons, chips, segmented controls,
 * and the screen wrapper that feeds scroll position to the parallax backdrop.
 */
import React, { ReactNode } from 'react';
import {
  Animated, Platform, Pressable, ScrollViewProps, StyleProp, StyleSheet, Text, TextInput,
  TextInputProps, TextStyle, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useScrollY } from '../theme/AuroraBackground.tsx';
import { Icon } from './icons.tsx';
import { C, F, R, S } from '../theme/theme.ts';

const NATIVE = Platform.OS !== 'web';

export function tap(kind: 'light' | 'select' | 'success' = 'light') {
  if (Platform.OS === 'web') return;
  if (kind === 'select') Haptics.selectionAsync();
  else if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

/** Width to leave at the start of a header row for the pinned close button. */
export const CLOSE_SPACE = 52;

/** A round close (✕) button. Pinned in place by Screen's `onClose`; also usable inline. */
export function CloseButton({ onPress, style }: { onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={onPress}
      style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.6 }, style]}>
      <Icon name="close" size={20} />
    </Pressable>
  );
}

/**
 * Scrollable screen that drives the background parallax and respects safe areas.
 * `onClose` pins a ✕ to the top-left that stays put while the content scrolls;
 * `floating` pins any custom bar there instead (with `floatingSpace` pushing content below it).
 */
export function Screen({ children, contentStyle, bottomPad = 110, onClose, floating, floatingSpace = 0, ...rest }: ScrollViewProps & {
  children: ReactNode; contentStyle?: StyleProp<ViewStyle>; bottomPad?: number;
  onClose?: () => void; floating?: ReactNode; floatingSpace?: number;
}) {
  const scrollY = useScrollY();
  const insets = useSafeAreaInsets();
  // Screens are transparent (so the aurora shows through), which means inactive
  // tab screens would show through too. Hide them while keeping their state.
  const focused = useIsFocused();
  const bar = floating ?? (onClose ? <CloseButton onPress={onClose} /> : null);
  return (
    <View style={[{ flex: 1 }, !focused && { display: 'none' }]}>
    <Animated.ScrollView
      {...rest}
      style={[{ flex: 1 }, rest.style]}
      onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: NATIVE })}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[{ paddingTop: insets.top + S.md + floatingSpace, paddingBottom: insets.bottom + bottomPad, paddingHorizontal: S.lg, maxWidth: 680, width: '100%', alignSelf: 'center' }, contentStyle]}
    >
      {children}
    </Animated.ScrollView>
    {/* Keeps scrolled content from clashing with the clock and battery. */}
    <View pointerEvents="none" style={[styles.statusShade, { height: insets.top }]} />
    {bar && (
      <View pointerEvents="box-none" style={[styles.floatBar, { top: insets.top + S.md }]}>
        {bar}
      </View>
    )}
    </View>
  );
}

export function Glass({ children, style, strong, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; strong?: boolean; padded?: boolean }) {
  return (
    <View style={[styles.glass, strong && { backgroundColor: C.glassStrong }, padded && { padding: S.lg }, style]}>
      {children}
    </View>
  );
}

export function SectionTitle({ children, right, style }: { children: ReactNode; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: S.xl, marginBottom: S.sm, paddingHorizontal: S.xs }, style]}>
      <Text style={F.heading}>{children}</Text>
      {right}
    </View>
  );
}

type BtnKind = 'primary' | 'ghost' | 'quiet' | 'danger';
export function Button({ title, onPress, kind = 'primary', disabled, style, icon, small }: { title: string; onPress: () => void; kind?: BtnKind; disabled?: boolean; style?: StyleProp<ViewStyle>; icon?: ReactNode; small?: boolean }) {
  const bg = kind === 'primary' ? C.aurora : kind === 'danger' ? 'rgba(255,84,112,0.14)' : kind === 'ghost' ? 'rgba(160,200,255,0.10)' : 'transparent';
  const fg = kind === 'primary' ? '#04231A' : kind === 'danger' ? C.over : kind === 'quiet' ? C.textDim : C.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [
        styles.btn, small && { height: 38, paddingHorizontal: S.md },
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        kind === 'ghost' && { borderWidth: 1, borderColor: C.glassBorder },
        style,
      ]}
    >
      {icon}
      <Text style={{ color: fg, fontSize: small ? 14 : 16, fontWeight: '600' }}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, style }: { label: string; selected?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={() => { tap('select'); onPress?.(); }}
      style={({ pressed }) => [
        styles.chip,
        selected && { backgroundColor: 'rgba(92,255,176,0.16)', borderColor: 'rgba(92,255,176,0.55)' },
        pressed && { opacity: 0.7 },
        style,
      ]}
    >
      <Text style={{ color: selected ? C.aurora : C.textDim, fontSize: 14, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.seg}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => { tap('select'); onChange(o.value); }} style={[styles.segItem, on && styles.segOn]}>
            <Text style={{ color: on ? C.text : C.textDim, fontWeight: on ? '700' : '500', fontSize: 14 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A big choice tile with a title and description (used in onboarding). */
export function Option({ title, detail, selected, onPress }: { title: string; detail?: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => { tap('select'); onPress(); }}
      style={({ pressed }) => [styles.option, selected && styles.optionOn, pressed && { opacity: 0.8 }]}
    >
      <View style={[styles.radio, selected && { borderColor: C.aurora }]}>{selected && <View style={styles.radioDot} />}</View>
      <View style={{ flex: 1 }}>
        <Text style={[F.heading, { fontSize: 16 }]}>{title}</Text>
        {detail ? <Text style={[F.small, { marginTop: 2 }]}>{detail}</Text> : null}
      </View>
    </Pressable>
  );
}

export function Field({ label, suffix, style, ...props }: TextInputProps & { label?: string; suffix?: string; style?: StyleProp<TextStyle> }) {
  return (
    <View style={{ marginBottom: S.md }}>
      {label ? <Text style={[F.tiny, { marginBottom: 6 }]}>{label}</Text> : null}
      <View style={styles.field}>
        <TextInput placeholderTextColor={C.textFaint} selectionColor={C.aurora} style={[styles.fieldInput, style]} {...props} />
        {suffix ? <Text style={{ color: C.textDim, fontSize: 15, marginLeft: 6 }}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

export function Pill({ text, color = C.textDim, bg = 'rgba(160,200,255,0.10)' }: { text: string; color?: string; bg?: string }) {
  return (
    <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99, backgroundColor: bg }}>
      <Text style={{ color, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.3 }}>{text}</Text>
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: C.hairline, marginVertical: S.md }, style]} />;
}

const styles = StyleSheet.create({
  closeBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(16,28,54,0.92)', borderWidth: 1, borderColor: C.glassBorder },
  statusShade: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: 'rgba(3,6,15,0.78)' },
  floatBar: { position: 'absolute', left: S.lg, right: S.lg, maxWidth: 680 - S.lg * 2, alignSelf: 'center' },
  glass: {
    backgroundColor: C.glass,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.glassBorder,
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)' } as object) : {}),
  },
  btn: { height: 52, borderRadius: R.md, paddingHorizontal: S.xl, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: S.sm },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1, borderColor: C.glassBorder, backgroundColor: 'rgba(160,200,255,0.06)' },
  seg: { flexDirection: 'row', backgroundColor: 'rgba(160,200,255,0.08)', borderRadius: 12, padding: 3 },
  segItem: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 9 },
  segOn: { backgroundColor: 'rgba(160,200,255,0.16)' },
  option: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.lg, borderRadius: R.md, borderWidth: 1, borderColor: C.glassBorder, backgroundColor: 'rgba(14,24,48,0.55)', marginBottom: S.sm },
  optionOn: { borderColor: 'rgba(92,255,176,0.6)', backgroundColor: 'rgba(92,255,176,0.08)' },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: C.textFaint, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.aurora },
  field: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(18,30,56,0.82)', borderRadius: R.sm, borderWidth: 1, borderColor: C.glassBorder, paddingHorizontal: S.md },
  // minWidth 0: a web <input> otherwise won't shrink below its built-in width (about 20 characters), which pushed narrow fields past the edge.
  fieldInput: { flex: 1, minWidth: 0, color: C.text, fontSize: 17, paddingVertical: 12, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) },
});
