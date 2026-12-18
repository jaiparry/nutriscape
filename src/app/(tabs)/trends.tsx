import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Defs, Line, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { GROUPS, NUTRIENT_BY_ID, NUTRIENTS, NutrientGroup } from '../../nutrition/nutrients.ts';
import { averageTotals, combinedAmount, dateKey, datesBetween, parseDateKey, shiftDate } from '../../nutrition/totals.ts';
import { fillFraction, statusFor, Target } from '../../nutrition/targets.ts';
import { useRange, useTargets } from '../../state/useDay.ts';
import { C, F, S } from '../../theme/theme.ts';
import { Glass, Screen, SectionTitle, Segmented } from '../../ui/kit.tsx';
import { NutrientBar } from '../../ui/NutrientBar.tsx';

type Period = '7' | '30' | '90';
const PERIOD_LABEL: Record<Period, string> = { '7': 'this week', '30': 'this month', '90': 'the last 3 months' };

function DailyChart({ values, target, max, unit, dates, color }: { values: (number | null)[]; target?: number; max?: number; unit: string; dates: string[]; color: string }) {
  const [w, setW] = useState(0);
  const h = 130;
  const top = 10;
  const bottom = 18;
  const peak = Math.max(...values.map((v) => v ?? 0), (max ?? target ?? 0) * 1.05, 1);
  const y = (v: number) => top + (h - top - bottom) * (1 - v / peak);
  const n = values.length;
  const gap = n > 40 ? 1 : n > 10 ? 2 : 6;
  const bw = w ? Math.max((w - gap * (n - 1)) / n, 1) : 0;
  const labelEvery = n <= 7 ? 1 : n <= 31 ? 7 : 14;
  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ height: h }}>
      {w > 0 && (
        <Svg width={w} height={h}>
          <Defs>
            <LinearGradient id={`bar-${unit}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity="1" />
              <Stop offset="1" stopColor={color} stopOpacity="0.35" />
            </LinearGradient>
          </Defs>
          {values.map((v, i) => {
            const x = i * (bw + gap);
            const over = max !== undefined && (v ?? 0) > max;
            return v === null ? (
              <Rect key={i} x={x} y={h - bottom - 2} width={bw} height={2} rx={1} fill={C.track} />
            ) : (
              <Rect key={i} x={x} y={y(v)} width={bw} height={Math.max(h - bottom - y(v), 2)} rx={Math.min(bw / 2, 4)} fill={over ? C.over : `url(#bar-${unit})`} />
            );
          })}
          {target !== undefined && (
            <>
              <Line x1={0} x2={w} y1={y(target)} y2={y(target)} stroke="rgba(255,255,255,0.45)" strokeDasharray="4 4" strokeWidth={1} />
              <SvgText x={w} y={y(target) - 4} fill={C.textDim} fontSize={10} fontFamily="system-ui, -apple-system, Roboto, sans-serif" textAnchor="end">target {Math.round(target)}{unit}</SvgText>
            </>
          )}
          {dates.map((d, i) => (i % labelEvery === 0 || (n <= 7)) ? (
            <SvgText key={d} x={i * (bw + gap) + bw / 2} y={h - 4} fill={C.textFaint} fontSize={10} fontFamily="system-ui, -apple-system, Roboto, sans-serif" textAnchor="middle">
              {n <= 7 ? parseDateKey(d).toLocaleDateString('en-GB', { weekday: 'narrow' }) : parseDateKey(d).getDate()}
            </SvgText>
          ) : null)}
        </Svg>
      )}
    </View>
  );
}

const ORDER: NutrientGroup[] = ['macros', 'vitamins', 'minerals', 'fats', 'amino', 'other'];

export default function Trends() {
  const [period, setPeriod] = useState<Period>('7');
  const targets = useTargets();
  const today = dateKey();
  const dates = useMemo(() => datesBetween(shiftDate(today, -(Number(period) - 1)), today), [period, today]);
  const days = useRange(dates);
  const { avg, loggedDays } = useMemo(() => averageTotals(days), [days]);

  const week = useMemo(() => datesBetween(shiftDate(today, -6), today), [today]);
  const weekDays = useRange(week);
  const alcoholWeek = weekDays.reduce((a, d) => a + (d.total.alcohol ?? 0), 0);

  const insights = useMemo(() => {
    if (!targets || loggedDays === 0) return { low: [] as { id: string; pct: number }[], over: [] as { id: string; days: number }[], unknown: [] as string[] };
    const low: { id: string; pct: number }[] = [];
    const unknown: string[] = [];
    const logged = days.filter((d) => d.entryCount > 0);
    const over: { id: string; days: number }[] = [];
    for (const n of NUTRIENTS) {
      if (n.hidden || n.sparseData || n.group === 'energy') continue;
      const t = targets[n.id];
      if (!t || t.kind === 'info') continue;
      const a = combinedAmount(avg, n.id, t.combinedWith);
      // If most days include foods with no value for this nutrient, a low average says
      // more about the data than about the diet, so don't call it low.
      const patchy = logged.filter((d) => d.missing.has(n.id)).length > logged.length / 2;
      if (t.kind === 'reach' && statusFor(a, t) === 'low') {
        if (patchy) unknown.push(n.id);
        else low.push({ id: n.id, pct: fillFraction(a, t) });
      }
      if (t.max !== undefined) {
        const overDays = days.filter((d) => d.entryCount > 0 && combinedAmount(d.total, n.id, t.combinedWith) > t.max!).length;
        if (overDays > 0) over.push({ id: n.id, days: overDays });
      }
    }
    low.sort((a, b) => a.pct - b.pct);
    over.sort((a, b) => b.days - a.days);
    return { low, over, unknown };
  }, [targets, avg, days, loggedDays]);

  if (!targets) return null;
  const energy = days.map((d) => (d.entryCount ? d.total.energy ?? 0 : null));
  const protein = days.map((d) => (d.entryCount ? d.total.protein ?? 0 : null));

  return (
    <Screen>
      <Text style={F.title}>Trends</Text>
      <Text style={[F.small, { marginTop: 4, marginBottom: S.lg }]}>Averages only count days you logged, so a forgotten day won't drag them down.</Text>
      <Segmented<Period> value={period} onChange={setPeriod} options={[{ value: '7', label: 'Week' }, { value: '30', label: 'Month' }, { value: '90', label: '3 months' }]} />

      {loggedDays === 0 ? (
        <Glass style={{ marginTop: S.xl, alignItems: 'center', paddingVertical: S.xxl }}>
          <Text style={F.heading}>Nothing logged {PERIOD_LABEL[period]}</Text>
          <Text style={[F.small, { textAlign: 'center', marginTop: S.sm }]}>Log a few days of meals and your averages, patterns and gaps will appear here.</Text>
        </Glass>
      ) : (
        <>
          <View style={styles.stats}>
            <Stat label="Days logged" value={`${loggedDays}/${dates.length}`} />
            <Stat label="Avg calories" value={Math.round(avg.energy ?? 0).toLocaleString('en-GB')} sub={`of ${targets.energy.target!.toLocaleString('en-GB')}`} />
            <Stat label="Avg protein" value={`${Math.round(avg.protein ?? 0)} g`} sub={`of ${targets.protein.target} g`} />
          </View>

          <SectionTitle>Calories</SectionTitle>
          <Glass><DailyChart values={energy} target={targets.energy.target} max={targets.energy.max} unit="kcal" dates={dates} color={C.aurora} /></Glass>

          <SectionTitle>Protein</SectionTitle>
          <Glass><DailyChart values={protein} target={targets.protein.target} unit="g" dates={dates} color={C.auroraTeal} /></Glass>

          {(insights.low.length > 0 || insights.over.length > 0 || insights.unknown.length > 0) && (
            <>
              <SectionTitle>Patterns</SectionTitle>
              <Glass>
                {insights.low.length > 0 && (
                  <>
                    <Text style={[F.tiny, { color: C.low }]}>Consistently low</Text>
                    <Text style={[F.small, { marginTop: 2, marginBottom: S.sm }]}>Your average is below the level where deficiency becomes likely.</Text>
                    {insights.low.slice(0, 8).map(({ id, pct }) => (
                      <Text key={id} onPress={() => router.push(`/nutrient/${id}`)} style={[F.body, { paddingVertical: 4 }]}>
                        {NUTRIENT_BY_ID[id].name} <Text style={{ color: C.textDim }}>· {Math.round(pct * 100)}% of target on average</Text>
                      </Text>
                    ))}
                  </>
                )}
                {insights.over.length > 0 && (
                  <View style={{ marginTop: insights.low.length ? S.lg : 0 }}>
                    <Text style={[F.tiny, { color: C.over }]}>Over the upper limit</Text>
                    {insights.over.map(({ id, days: d }) => (
                      <Text key={id} onPress={() => router.push(`/nutrient/${id}`)} style={[F.body, { paddingVertical: 4 }]}>
                        {NUTRIENT_BY_ID[id].name} <Text style={{ color: C.textDim }}>· {d} of {loggedDays} logged days</Text>
                      </Text>
                    ))}
                  </View>
                )}
                {insights.unknown.length > 0 && (
                  <View style={{ marginTop: insights.low.length || insights.over.length ? S.lg : 0 }}>
                    <Text style={[F.tiny, { color: C.info }]}>Not enough data</Text>
                    <Text style={[F.small, { marginTop: 2 }]}>
                      {insights.unknown.map((id) => NUTRIENT_BY_ID[id].name).join(', ')} look low, but most of your logged foods have no figure for them, so the real amount is probably higher.
                    </Text>
                  </View>
                )}
              </Glass>
            </>
          )}

          <SectionTitle>Alcohol, last 7 days</SectionTitle>
          <Glass>
            <Text style={[F.heading, F.num, { color: alcoholWeek > 112 ? C.over : C.text }]}>{(alcoholWeek / 8).toFixed(1)} units <Text style={F.small}>of 14 a week</Text></Text>
            <Text style={[F.small, { marginTop: 4 }]}>UK guidance is no more than 14 units a week, spread over 3 or more days, with several drink-free days.</Text>
          </Glass>

          {ORDER.map((gid) => {
            const g = GROUPS.find((x) => x.id === gid)!;
            const list = NUTRIENTS.filter((n) => n.group === gid && !n.hidden);
            return (
              <View key={gid}>
                <SectionTitle>{g.title} <Text style={F.small}>· daily average</Text></SectionTitle>
                <Glass style={{ paddingVertical: S.sm }}>
                  {list.map((n) => (
                    <NutrientBar key={n.id} def={n} amount={combinedAmount(avg, n.id, (targets[n.id] as Target | undefined)?.combinedWith)} target={targets[n.id]} onPress={() => router.push(`/nutrient/${n.id}`)} />
                  ))}
                </Glass>
              </View>
            );
          })}
        </>
      )}
    </Screen>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Glass style={{ flex: 1, padding: S.md }}>
      <Text style={F.tiny}>{label}</Text>
      <Text style={[F.heading, F.num, { marginTop: 4, fontSize: 19 }]}>{value}</Text>
      {sub ? <Text style={[F.small, { fontSize: 12 }]}>{sub}</Text> : null}
    </Glass>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: S.sm, marginTop: S.lg },
});
