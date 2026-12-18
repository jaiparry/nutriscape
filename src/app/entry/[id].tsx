/** Edit or delete a logged food: amount, meal, photo. */
import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { MEALS } from '../../nutrition/totals.ts';
import type { Meal } from '../../nutrition/totals.ts';
import { deletePhoto, usePhoto } from '../../state/photos.ts';
import { useApp } from '../../state/store.ts';
import { useDay } from '../../state/useDay.ts';
import { C, F, R, S } from '../../theme/theme.ts';
import { FoodSheet } from '../../ui/FoodSheet.tsx';
import { Icon } from '../../ui/icons.tsx';
import { Button, Screen, tap } from '../../ui/kit.tsx';
import { confirmAction } from '../(tabs)/you.tsx';

export default function EntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const entry = useApp((s) => s.entries.find((e) => e.id === id));
  const entries = useApp((s) => s.entries);
  const updateEntry = useApp((s) => s.updateEntry);
  const removeEntry = useApp((s) => s.removeEntry);
  const favourites = useApp((s) => s.favourites);
  const toggleFavourite = useApp((s) => s.toggleFavourite);
  const [meal, setMeal] = useState<Meal>(entry?.meal ?? 'snacks');
  const { totals, targets } = useDay(entry?.date ?? '');
  const photo = usePhoto(entry?.photo);

  // Today's totals without this entry, so the preview shows what it contributes.
  const others = useMemo(() => {
    if (!entry) return totals.total;
    const out = { ...totals.total };
    for (const [k, v] of Object.entries(entry.food.per100)) if (v) out[k] = (out[k] ?? 0) - (v * entry.grams) / 100;
    return out;
  }, [totals, entry]);

  if (!entry) {
    return (
      <Screen>
        <Text style={F.body}>This entry no longer exists.</Text>
        <Button title="Back" kind="ghost" onPress={() => router.back()} style={{ marginTop: S.lg }} />
      </Screen>
    );
  }

  const remove = () => confirmAction('Delete this food?', `${entry.food.name} will be removed from ${MEALS.find((m) => m.id === entry.meal)!.title.toLowerCase()}.`, 'Delete', () => {
    // Only delete the photo file if no other entry from the same meal uses it.
    if (entry.photo && !entries.some((e) => e.id !== entry.id && e.photo === entry.photo)) deletePhoto(entry.photo);
    removeEntry(entry.id);
    tap('success');
    router.back();
  });

  return (
    <Screen bottomPad={40}>
      <View style={styles.header}>
        <Pressable hitSlop={12} onPress={() => router.back()} style={styles.headerBtn} accessibilityLabel="Close"><Icon name="close" /></Pressable>
        <Text style={[F.title, { flex: 1 }]}>Edit food</Text>
        <Pressable hitSlop={12} onPress={remove} style={styles.headerBtn} accessibilityLabel="Delete"><Icon name="trash" color={C.over} size={20} /></Pressable>
      </View>

      {photo ? <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" /> : null}

      <View style={{ marginTop: S.lg }}>
        <FoodSheet
          food={entry.food}
          grams={entry.grams}
          meal={meal}
          onMealChange={setMeal}
          dayTotals={others}
          targets={targets}
          confirmLabel="Save changes"
          favourite={favourites.includes(entry.food.id)}
          onToggleFavourite={() => toggleFavourite(entry.food.id)}
          onConfirm={(grams, m) => {
            updateEntry(entry.id, { grams, meal: m });
            tap('success');
            router.back();
          }}
          secondary={<Button title="Delete" kind="danger" onPress={remove} style={{ marginTop: S.md }} icon={<Icon name="trash" size={18} color={C.over} />} />}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  headerBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(160,200,255,0.10)', alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: 220, borderRadius: R.lg, marginTop: S.lg },
});
