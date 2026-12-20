import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { formatAmount, GROUPS, NUTRIENT_BY_ID } from '../../nutrition/nutrients.ts';
import { combinedAmount, dateKey } from '../../nutrition/totals.ts';
import { useDay } from '../../state/useDay.ts';
import { useFoodDb } from '../../state/useFoodDb.ts';
import { defaultServing } from '../../food/resolve.ts';
import { categoryEmoji } from '../../food/db.ts';
import { C, F, GROUP_GRADIENT, S, STATUS_COLOR, STATUS_LABEL } from '../../theme/theme.ts';
import { Icon } from '../../ui/icons.tsx';
import { CLOSE_SPACE, Glass, Screen, SectionTitle } from '../../ui/kit.tsx';
import { barStatus, NutrientBar } from '../../ui/NutrientBar.tsx';

function Bullet({ children, color = C.aurora }: { children: React.ReactNode; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginTop: S.sm }}>
      <Text style={{ color, fontSize: 15, lineHeight: 21 }}>•</Text>
      <Text style={[F.body, { flex: 1 }]}>{children}</Text>
    </View>
  );
}

export default function NutrientDetail() {
  const { id, date } = useLocalSearchParams<{ id: string; date?: string }>();
  const def = NUTRIENT_BY_ID[id];
  const day = date ?? dateKey();
  const { entries, totals, targets } = useDay(day);
  const t = targets?.[id];
  const db = useFoodDb();

  // Everyday foods that give the most of this nutrient in a normal portion.
  const helpers = useMemo(() => {
    if (!db || !def || !t || (t.kind !== 'reach' && t.kind !== 'range')) return [];
    const ref = t.target ?? t.min ?? 1;
    return db.all
      .filter((f) => f.uk && (f.per100[id] ?? 0) > 0)
      .map((f) => {
        const s = defaultServing(f.servings);
        const grams = s?.grams ?? 100;
        return { f, label: s?.label ?? `100 ${f.liquid ? 'ml' : 'g'}`, v: ((f.per100[id] ?? 0) * grams) / 100 };
      })
      .filter((x) => x.v / ref >= 0.05)
      .sort((a, b) => b.v - a.v)
      .slice(0, 8)
      .map((x) => ({ ...x, pct: Math.round((x.v / ref) * 100), est: x.f.estimated.includes(id) }));
  }, [db, def, t, id]);

  const contributors = useMemo(() => {
    if (!def) return [];
    const rows = entries
      .map((e) => ({ name: e.food.name, v: ((e.food.per100[id] ?? 0) * e.grams) / 100, est: e.food.estimated?.includes(id) }))
      .filter((r) => r.v > 0);
    const supp = totals.supplements[id];
    if (supp) rows.push({ name: 'Supplements', v: supp, est: false });
    return rows.sort((a, b) => b.v - a.v).slice(0, 6);
  }, [entries, totals, id, def]);

  if (!def) {
    return <Screen><Text style={F.body}>Unknown nutrient.</Text></Screen>;
  }
  const amount = combinedAmount(totals.total, id, t?.combinedWith);
  const status = barStatus(amount, t, totals.supplements[id]);
  const group = GROUPS.find((g) => g.id === def.group);
  const [g0] = GROUP_GRADIENT[def.group];
  const fmt = (v?: number) => (v === undefined ? '–' : formatAmount(v, def.unit));
  const maxContributor = contributors[0]?.v || 1;

  return (
    <Screen bottomPad={40} onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
      <View style={[styles.top, { minHeight: 40, paddingLeft: CLOSE_SPACE }]}>
        <Text style={[F.tiny, { color: g0 }]}>{group?.title}</Text>
      </View>
      <Text style={[F.hero, { marginTop: S.xs }]}>{def.name}</Text>
      <Text style={[F.body, { color: C.textDim, marginTop: S.xs }]}>{def.tagline}</Text>

      <Glass style={{ marginTop: S.xl }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text style={[F.tiny]}>{day === dateKey() ? 'Today' : day}</Text>
          {t && t.kind !== 'info' && <Text style={{ color: STATUS_COLOR[status], fontWeight: '700', fontSize: 13 }}>{STATUS_LABEL[status]}</Text>}
        </View>
        <NutrientBar def={def} amount={amount} target={t} supplementAmount={totals.supplements[id]} estimated={totals.estimated.has(id)} />
        <View style={styles.levels}>
          {t?.min !== undefined && <Level label={t.kind === 'range' ? 'Bottom of range' : 'Minimum'} value={fmt(t.min)} hint={t.kind === 'range' ? 'The low end of your on-target range' : 'Below this, deficiency is likely'} />}
          {t?.target !== undefined && t.kind !== 'limit' && <Level label={t.kind === 'info' ? 'Typical' : 'Your target'} value={fmt(t.target)} hint={t.kind === 'range' ? 'Aim to land close to this' : 'Enough for nearly everyone'} />}
          {t?.max !== undefined && <Level label={t.kind === 'range' ? 'Top of range' : 'Upper limit'} value={fmt(t.max)} hint={t.kind === 'range' ? 'The high end of your on-target range' : 'Food and supplements combined'} color={C.over} />}
          {t?.supplementMax !== undefined && <Level label="Supplement limit" value={fmt(t.supplementMax)} hint={`From supplements alone · today ${fmt(totals.supplements[id] ?? 0)}`} color={C.high} />}
        </View>
        {t?.combinedWith && <Text style={[F.small, { marginTop: S.md }]}>Counted together with {t.combinedWith.map((c) => NUTRIENT_BY_ID[c].name.toLowerCase()).join(', ')}, because your body can use either.</Text>}
        {t?.why?.map((w, i) => <Bullet key={i} color={C.auroraTeal}>{w}</Bullet>)}
        {t && <Text style={[F.small, { marginTop: S.md, fontSize: 12, color: C.textFaint }]}>Source: {t.source}</Text>}
        {totals.estimated.has(id) && (
          <Text style={[F.small, { marginTop: S.sm }]}>Part of today's amount is estimated from similar foods because the label or database didn't list it.</Text>
        )}
      </Glass>

      {contributors.length > 0 && (
        <>
          <SectionTitle>Where it came from</SectionTitle>
          <Glass>
            {contributors.map((c, i) => (
              <View key={i} style={{ marginTop: i ? S.md : 0 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
                  <Text style={[F.body, { flex: 1 }]} numberOfLines={1}>{c.name}{c.est ? ' (est.)' : ''}</Text>
                  <Text style={[F.small, F.num]}>{fmt(c.v)}</Text>
                </View>
                <View style={{ height: 4, borderRadius: 2, backgroundColor: C.track }}>
                  <View style={{ height: 4, borderRadius: 2, width: `${(c.v / maxContributor) * 100}%`, backgroundColor: g0 }} />
                </View>
              </View>
            ))}
          </Glass>
        </>
      )}

      <SectionTitle>What it does</SectionTitle>
      <Glass>{def.roles.map((r, i) => <Bullet key={i}>{r}</Bullet>)}</Glass>

      <SectionTitle>Too little</SectionTitle>
      <Glass><Text style={F.body}>{def.low}</Text></Glass>

      <SectionTitle>Too much</SectionTitle>
      <Glass><Text style={F.body}>{def.high}</Text></Glass>

      <SectionTitle>Best sources</SectionTitle>
      <Glass>{def.foods.map((f, i) => <Bullet key={i} color={g0}>{f}</Bullet>)}</Glass>

      {helpers.length > 0 && (
        <>
          <SectionTitle>Easy ways to get more</SectionTitle>
          <Glass padded={false}>
            {helpers.map(({ f, label, v, pct, est }, i) => (
              <Pressable
                key={f.id}
                onPress={() => router.push(`/add?q=${encodeURIComponent(f.name)}${date ? `&date=${date}` : ''}`)}
                style={({ pressed }) => [styles.helper, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.hairline }, pressed && { opacity: 0.6 }]}
              >
                <Text style={{ fontSize: 22, width: 32, textAlign: 'center' }}>{categoryEmoji(f.category, f.name)}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[F.body, { fontWeight: '500' }]} numberOfLines={1}>{f.name}</Text>
                  <Text style={F.small}>{label} · {formatAmount(v, def.unit)}{est ? ' (est.)' : ''}</Text>
                </View>
                <Text style={[F.heading, F.num, { color: g0 }]}>{pct}%</Text>
              </Pressable>
            ))}
          </Glass>
          <Text style={[F.small, { marginTop: S.sm, marginHorizontal: S.xs }]}>% of your daily target in one usual portion. Tap a food to log it.</Text>
        </>
      )}

      {def.notes && (
        <>
          <SectionTitle>Good to know</SectionTitle>
          <Glass>{def.notes.map((n, i) => <Bullet key={i} color={C.auroraViolet}>{n}</Bullet>)}</Glass>
        </>
      )}
      {def.sparseData && (
        <Text style={[F.small, { marginTop: S.lg }]}>Food composition tables rarely measure {def.name.toLowerCase()}, so totals only include foods that list it.</Text>
      )}
    </Screen>
  );
}

function Level({ label, value, hint, color = C.text }: { label: string; value: string; hint: string; color?: string }) {
  return (
    <View style={styles.level}>
      <Text style={F.tiny}>{label}</Text>
      <Text style={[F.heading, F.num, { color, marginTop: 2 }]}>{value}</Text>
      <Text style={[F.small, { fontSize: 12 }]}>{hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  helper: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingVertical: S.md },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(160,200,255,0.08)' },
  levels: { flexDirection: 'row', flexWrap: 'wrap', gap: S.md, marginTop: S.md },
  level: { flexBasis: '46%', flexGrow: 1, padding: S.md, borderRadius: 12, backgroundColor: 'rgba(160,200,255,0.06)' },
});
