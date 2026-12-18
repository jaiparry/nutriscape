import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import type { BottomTabBarProps } from 'expo-router/build/react-navigation/bottom-tabs/types';
import { useApp, useHydrated } from '../../state/store.ts';
import { C } from '../../theme/theme.ts';
import { Icon, IconName } from '../../ui/icons.tsx';
import { tap } from '../../ui/kit.tsx';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Today', icon: 'today' },
  trends: { label: 'Trends', icon: 'trends' },
  learn: { label: 'Nutrients', icon: 'learn' },
  you: { label: 'You', icon: 'you' },
};

function TabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const routes = state.routes;
  const item = (i: number) => {
    const route = routes[i];
    const meta = TABS[route.name];
    if (!meta) return null;
    const focused = state.index === i;
    const color = focused ? C.aurora : C.textFaint;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        onPress={() => { tap('select'); navigateToTab(route.key); }}
        style={styles.tab}
      >
        <Icon name={meta.icon} color={color} size={23} />
        <Text style={[styles.label, { color }]}>{meta.label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <View style={styles.bar}>
        {item(0)}
        {item(1)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log food"
          onPress={() => { tap(); router.push('/add'); }}
          style={({ pressed }) => [styles.add, pressed && { transform: [{ scale: 0.94 }] }]}
        >
          <Icon name="plus" color="#04231A" size={28} strokeWidth={2.4} />
        </Pressable>
        {item(2)}
        {item(3)}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const hydrated = useHydrated();
  const hasProfile = useApp((s) => !!s.profile);
  if (!hydrated) return null;
  if (!hasProfile) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="trends" />
      <Tabs.Screen name="learn" />
      <Tabs.Screen name="you" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: 14 },
  bar: {
    flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 520, height: 66, borderRadius: 33,
    backgroundColor: 'rgba(8,14,30,0.88)', borderWidth: 1, borderColor: C.glassBorder, paddingHorizontal: 6,
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(20px)' } as object) : {}),
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 12,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: '100%' },
  label: { fontSize: 10.5, fontWeight: '600', letterSpacing: 0.2 },
  add: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: C.aurora, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4,
    shadowColor: C.aurora, shadowOpacity: 0.55, shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 10,
  },
});
