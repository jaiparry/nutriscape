import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { GROUPS, NUTRIENTS } from '../../nutrition/nutrients.ts';
import { C, F, GROUP_GRADIENT, S } from '../../theme/theme.ts';
import { Icon } from '../../ui/icons.tsx';
import { Field, Glass, Screen, SectionTitle } from '../../ui/kit.tsx';

/** A browsable guide to every nutrient. */
export default function Learn() {
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const visible = useMemo(
    () => NUTRIENTS.filter((n) => !n.hidden && (!query || `${n.name} ${n.short ?? ''} ${n.tagline} ${n.foods.join(' ')}`.toLowerCase().includes(query))),
    [query],
  );
  return (
    <Screen>
      <Text style={F.title}>Nutrients</Text>
      <Text style={[F.small, { marginTop: 4, marginBottom: S.lg }]}>What each one does, how much you need and where to find it.</Text>
      <Field value={q} onChangeText={setQ} placeholder="Search nutrients or foods, e.g. “energy”, “salmon”" autoCorrect={false} />
      {!query && (
        <Pressable onPress={() => router.push('/electrolytes')} style={({ pressed }) => [{ marginTop: S.md }, pressed && { opacity: 0.7 }]}>
          <Glass>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
              <Icon name="drop" size={24} color={C.auroraTeal} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>Electrolytes guide</Text>
                <Text style={F.small}>Sodium, potassium and friends: what they do, and whether you need a supplement.</Text>
              </View>
              <Icon name="right" size={18} color={C.textFaint} />
            </View>
          </Glass>
        </Pressable>
      )}
      {GROUPS.map((g) => {
        const list = visible.filter((n) => n.group === g.id);
        if (!list.length) return null;
        const [c0] = GROUP_GRADIENT[g.id];
        return (
          <View key={g.id}>
            <SectionTitle>{g.title}</SectionTitle>
            {!query && <Text style={[F.small, { marginTop: -4, marginBottom: S.sm, paddingHorizontal: S.xs }]}>{g.blurb}</Text>}
            <Glass padded={false}>
              {list.map((n, i) => (
                <Pressable key={n.id} onPress={() => router.push(`/nutrient/${n.id}`)} style={({ pressed }) => [styles.row, i > 0 && styles.border, pressed && { opacity: 0.6 }]}>
                  <View style={[styles.swatch, { backgroundColor: c0 }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{n.name}</Text>
                    <Text style={F.small} numberOfLines={2}>{n.tagline}</Text>
                  </View>
                  <Icon name="right" size={18} color={C.textFaint} />
                </Pressable>
              ))}
            </Glass>
          </View>
        );
      })}
      {visible.length === 0 && <Text style={[F.small, { textAlign: 'center', marginTop: S.xl }]}>No nutrients match “{q}”.</Text>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingVertical: 13 },
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.hairline },
  swatch: { width: 4, alignSelf: 'stretch', borderRadius: 2, opacity: 0.8 },
  name: { color: C.text, fontSize: 16, fontWeight: '600', marginBottom: 2 },
});
