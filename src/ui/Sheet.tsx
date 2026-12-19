/** A bottom sheet over a dimmed backdrop. Tapping outside or the handle closes it. */
import React, { ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, S } from '../theme/theme.ts';
import { Icon } from './icons.tsx';

const NATIVE = Platform.OS !== 'web';

export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (visible) {
      y.setValue(1);
      Animated.timing(y, { toValue: 0, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
    }
  }, [visible, y]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
        <Animated.View style={[styles.panel, { paddingBottom: insets.bottom + S.lg, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, 600] }) }] }]}>
          <Pressable onPress={onClose} style={styles.handleArea} accessibilityLabel="Close"><View style={styles.handle} /></Pressable>
          <Pressable onPress={onClose} hitSlop={10} style={styles.x} accessibilityRole="button" accessibilityLabel="Close"><Icon name="close" size={18} color={C.textDim} /></Pressable>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: S.sm }}>
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(2,5,14,0.62)' },
  panel: {
    position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '92%', alignSelf: 'center', width: '100%', maxWidth: 680,
    backgroundColor: '#0B1530', borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, borderColor: C.glassBorder,
  },
  handleArea: { alignItems: 'center', height: 48, paddingTop: 10 },
  x: { position: 'absolute', top: 8, right: 14, zIndex: 2, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(160,200,255,0.08)' },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(160,200,255,0.25)' },
});
