import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuroraBackground, ScrollContext } from '../theme/AuroraBackground.tsx';
import { C } from '../theme/theme.ts';
import { loadDb } from '../food/db.ts';
import { loadBrands } from '../food/brands.ts';
import { SafeAreaFix } from '../ui/SafeAreaFix';

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: 'transparent', card: 'transparent', primary: C.aurora, text: C.text, border: 'transparent' },
};

export default function RootLayout() {
  // Get the food data ready in the background so the Add screen opens instantly.
  useEffect(() => {
    const t = setTimeout(() => { loadDb().then(() => loadBrands()).catch(() => {}); }, 2500);
    return () => clearTimeout(t);
  }, []);
  const scrollY = useRef(new Animated.Value(0)).current;
  return (
    <SafeAreaFix>
    <ScrollContext.Provider value={scrollY}>
      <View style={{ flex: 1, backgroundColor: C.skyTop }}>
        <AuroraBackground />
        <ThemeProvider value={theme}>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' }, animation: 'fade' }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
            <Stack.Screen name="nutrient/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="supplement" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="add" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="entry/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="gemini" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
            <Stack.Screen name="electrolytes" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
            <Stack.Screen name="week" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
            <Stack.Screen name="activity" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
          </Stack>
        </ThemeProvider>
      </View>
    </ScrollContext.Provider>
    </SafeAreaFix>
  );
}
