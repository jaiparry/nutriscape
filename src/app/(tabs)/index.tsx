import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { GROUPS, NUTRIENT_BY_ID, NUTRIENTS, NutrientGroup, formatAmount } from '../../nutrition/nutrients.ts';
import { combinedAmount, dateKey, MEALS, mealEnergy, parseDateKey, shiftDate, supplementTaken } from '../../nutrition/totals.ts';
import { sessionShort } from '../../nutrition/activity.ts';
import { fillFraction } from '../../nutrition/targets.ts';
import { usePhoto } from '../../state/photos';
import { useApp } from '../../state/store.ts';
import { FoodVisual } from '../../ui/FoodSheet.tsx';
import { useDay } from '../../state/useDay.ts';
import { C, F, S, STATUS_COLOR } from '../../theme/theme.ts';
import { EnergyRing } from '../../ui/EnergyRing.tsx';
import { Icon } from '../../ui/icons.tsx';
import { Glass, Pill, Screen, SectionTitle, tap } from '../../ui/kit.tsx';
import { barStatus, NutrientBar } from '../../ui/NutrientBar.tsx';
import { WaterCard } from '../../ui/WaterCard.tsx';

function dayLabel(key: string) {
  const today = dateKey();
  if (key === today) return 'Today';
  if (key === shiftDate(today, -1)) return 'Yesterday';
  if (key === shiftDate(today, 1)) return 'Tomorrow';
  return parseDateKey(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
}

function greeting(name?: string) {
  const h = new Date().getHours();
  const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  return name ? `${part}, ${name}` : part;
}

const NONE: string[] = [];

function MealPhoto({ refId, onPress }: { refId: string; onPress: () => void }) {
  const uri = usePhoto(refId);
  if (!uri) return <View style={styles.mealPhoto} />;
  return (
    <Pressable onPress={onPress} accessibilityLabel="Meal photo">
      <Image source={{ uri }} style={styles.mealPhoto} resizeMode="cover" />
    </Pressable>
  );
}
const TODAY_ORDER: NutrientGroup[] = ['vitamins', 'minerals', 'fats', 'amino', 'other', 'trace'];
const DEFAULT_OPEN: Record<string, boolean> = { vitamins: true, minerals: true, fats: false, amino: false, other: false, trace: false };

type Near = { id: string; share: number; supp: boolean };

export default function Today() {
  const [date, setDate] = useState(dateKey());
  const profile = useApp((s) => s.profile);
  const supplements = useApp((s) => s.supplements);
  const skippedRaw = useApp((s) => s.skipped[date]);
  const skipped = skippedRaw ?? NONE;
  const toggleSkipped = useApp((s) => s.toggleSkipped);
  const { entries, totals, targets, plan } = useDay(date);
  const weekPromptHidden = useApp((s) => s.weekPromptHidden);
  const hideWeekPrompt = useApp((s) => s.hideWeekPrompt);
  const [open, setOpen] = useState(DEFAULT_OPEN);

  const amount = (id: string) => combinedAmount(totals.total, id, targets?.[id]?.combinedWith);

  const attention = useMemo(() => {
    const none = { low: [] as string[], over: [] as Near[], near: [] as Near[] };
    if (!targets || (totals.entryCount === 0 && !Object.keys(totals.supplements).length)) return none;
    const low: string[] = [];
    const over: Near[] = [];
    const near: Near[] = [];
    for (const n of NUTRIENTS) {
      if (n.group === 'energy') continue;
      const t = targets[n.id];
      if (!t) continue;
      if (n.hidden && !t.max) continue; // hidden parts still show if they carry a limit (retinol)
      // How close you are to an upper limit: the whole day against the daily maximum,
      // or supplements alone against the supplement limit, whichever is closer.
      const supp = totals.supplements[n.id] ?? 0;
      const fromAll = t.max ? amount(n.id) / t.max : 0;
      const fromSupp = t.supplementMax ? supp / t.supplementMax : 0;
      const share = Math.max(n.sparseData ? 0 : fromAll, fromSupp);
      if (share > 1) over.push({ id: n.id, share, supp: fromSupp >= fromAll && fromSupp > 0 });
      else if (share >= 0.5) near.push({ id: n.id, share, supp: fromSupp >= fromAll && fromSupp > 0 });
      if (totals.entryCount > 0 && !n.hidden && !n.sparseData && barStatus(amount(n.id), t, supp) === 'low' && t.kind === 'reach' && n.group !== 'amino') low.push(n.id);
    }
    low.sort((a, b) => fillFraction(amount(a), targets[a]) - fillFraction(amount(b), targets[b]));
    over.sort((a, b) => b.share - a.share);
    near.sort((a, b) => b.share - a.share);
    return { low: low.slice(0, 6), over, near: near.slice(0, 6) };
  }, [totals, targets]);

  if (!targets || !profile) return null;
  const e = targets.energy;
  const isToday = date === dateKey();

  return (
    <Screen>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={F.small}>{isToday ? greeting(profile.name) : 'Looking back'}</Text>
          <Text style={F.title}>{dayLabel(date)}</Text>
        </View>
        <Pressable hitSlop={10} accessibilityLabel="Previous day" onPress={() => { tap('select'); setDate(shiftDate(date, -1)); }} style={styles.navBtn}><Icon name="left" size={20} color={C.textDim} /></Pressable>
        <Pressable hitSlop={10} accessibilityLabel="Next day" disabled={isToday} onPress={() => { tap('select'); setDate(shiftDate(date, 1)); }} style={[styles.navBtn, isToday && { opacity: 0.3 }]}><Icon name="right" size={20} color={C.textDim} /></Pressable>
      </View>

      {/* Training and steps */}
      {plan.hasWeek ? (
        <Pressable onPress={() => { tap(); router.push(`/activity?date=${date}`); }} style={({ pressed }) => [styles.activity, pressed && { opacity: 0.7 }]}>
          <Icon name="flash" size={18} color={plan.trainingDay ? C.aurora : C.textDim} />
          <View style={{ flex: 1 }}>
            <Text style={[F.body, { fontWeight: '600', fontSize: 15 }]} numberOfLines={1}>
              {plan.sessions.length ? plan.sessions.map(sessionShort).join(' + ') : 'Rest day'}
            </Text>
            <Text style={F.small} numberOfLines={1}>
              {plan.steps ? `${plan.steps.toLocaleString('en-GB')} steps` : 'Tap to change or add steps'}{plan.changed ? ' · changed for this day' : ''}
            </Text>
          </View>
          <Icon name="right" size={16} color={C.textFaint} />
        </Pressable>
      ) : !weekPromptHidden && isToday ? (
        <View style={styles.activity}>
          <Pressable style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: S.md }} onPress={() => { tap(); router.push('/week'); }}>
            <Icon name="flash" size={18} color={C.aurora} />
            <View style={{ flex: 1 }}>
              <Text style={[F.body, { fontWeight: '600', fontSize: 15 }]}>Set your training week</Text>
              <Text style={F.small}>Calories, carbs and water that follow gym and rest days</Text>
            </View>
          </Pressable>
          <Pressable hitSlop={10} accessibilityLabel="Hide" onPress={() => { tap('select'); hideWeekPrompt(); }}>
            <Icon name="close" size={16} color={C.textFaint} />
          </Pressable>
        </View>
      ) : null}

      {/* Energy + macros */}
      <Glass style={{ alignItems: 'center', paddingVertical: S.xl }}>
        <EnergyRing eaten={totals.total.energy ?? 0} target={e.target!} max={e.max!} />
        <View style={styles.macros}>
          {(['protein', 'carbs', 'fat', 'fibre'] as const).map((id) => {
            const t = targets[id];
            const v = totals.total[id] ?? 0;
            const frac = Math.min(v / (t.target || 1), 1);
            const st = barStatus(v, t);
            return (
              <Pressable key={id} style={styles.macro} onPress={() => router.push(`/nutrient/${id}?date=${date}`)}>
                <Text style={[F.heading, F.num]}>{Math.round(v)}<Text style={{ color: C.textFaint, fontSize: 13 }}>/{t.target}g</Text></Text>
                <View style={styles.macroTrack}><View style={[styles.macroFill, { width: `${frac * 100}%`, backgroundColor: st === 'over' ? C.over : C.aurora }]} /></View>
                <Text style={F.small}>{NUTRIENT_BY_ID[id].short ?? NUTRIENT_BY_ID[id].name}</Text>
              </Pressable>
            );
          })}
        </View>
      </Glass>

      {/* Meals */}
      <SectionTitle>Meals</SectionTitle>
      <Glass padded={false}>
        {MEALS.map((m, mi) => {
          const items = entries.filter((x) => x.meal === m.id);
          return (
            <View key={m.id} style={[styles.meal, mi > 0 && styles.mealBorder]}>
              <View style={styles.mealHead}>
                <Text style={F.heading}>{m.title}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
                  {items.length > 0 && <Text style={[F.small, F.num]}>{Math.round(mealEnergy(entries, m.id))} kcal</Text>}
                  <Pressable
                    accessibilityLabel={`Add to ${m.title}`}
                    hitSlop={8}
                    onPress={() => { tap(); router.push(`/add?meal=${m.id}&date=${date}`); }}
                    style={styles.addSmall}
                  >
                    <Icon name="plus" size={16} color={C.aurora} strokeWidth={2.4} />
                  </Pressable>
                </View>
              </View>
              {(() => {
                const photos = [...new Set(items.map((it) => it.photo).filter((p): p is string => !!p))];
                if (!photos.length) return null;
                return (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm, paddingBottom: S.sm }}>
                    {photos.map((p) => <MealPhoto key={p} refId={p} onPress={() => router.push(`/entry/${items.find((it) => it.photo === p)!.id}`)} />)}
                  </ScrollView>
                );
              })()}
              {items.map((it) => (
                <Pressable key={it.id} onPress={() => router.push(`/entry/${it.id}`)} style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}>
                  <FoodVisual food={it.food} size={34} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName} numberOfLines={1}>{it.food.name}</Text>
                    <Text style={F.small} numberOfLines={1}>{it.food.brand ? `${it.food.brand} · ` : ''}{Math.round(it.grams)} {it.food.liquid ? 'ml' : 'g'}</Text>
                  </View>
                  <Text style={[F.small, F.num, { color: C.text }]}>{Math.round(((it.food.per100.energy ?? 0) * it.grams) / 100)} kcal</Text>
                </Pressable>
              ))}
            </View>
          );
        })}
      </Glass>

      {/* Water */}
      <View style={{ height: S.lg }} />
      <WaterCard date={date} total={amount('water')} drinks={totals.drinksMl} target={targets.water?.target} entries={entries} />

      {/* Supplements */}
      {supplements.some((s) => s.active) && (
        <>
          <SectionTitle>Supplements</SectionTitle>
          <Glass padded={false}>
            {supplements.filter((s) => s.active).map((s, i) => {
              const taken = supplementTaken(s, skipped, plan.trainingDay);
              const restOnly = s.when === 'training' && !plan.trainingDay;
              return (
                <Pressable key={s.id} onPress={() => { tap('select'); toggleSkipped(date, s.id); }} style={[styles.supp, i > 0 && styles.mealBorder]}>
                  <View style={[styles.check, taken && { backgroundColor: C.aurora, borderColor: C.aurora }]}>{taken && <Icon name="check" size={14} color="#04231A" strokeWidth={3} />}</View>
                  <Text style={[styles.itemName, { flex: 1 }, !taken && { color: C.textFaint, textDecorationLine: 'line-through' }]}>{s.name}{s.dosesPerDay > 1 ? ` × ${s.dosesPerDay}` : ''}</Text>
                  <Text style={F.small}>{taken ? 'Taken' : restOnly ? 'Rest day' : 'Skipped'}</Text>
                </Pressable>
              );
            })}
          </Glass>
        </>
      )}

      {/* What needs attention */}
      {(attention.low.length > 0 || attention.over.length > 0 || attention.near.length > 0) && (
        <>
          <SectionTitle>Worth a look</SectionTitle>
          <Glass>
            {attention.over.length > 0 && (
              <View style={{ marginBottom: attention.near.length || attention.low.length ? S.md : 0 }}>
                <Text style={[F.tiny, { color: C.over, marginBottom: S.sm }]}>Over a limit</Text>
                <View style={styles.tags}>
                  {attention.over.map((x) => (
                    <Pressable key={x.id} onPress={() => router.push(`/nutrient/${x.id}?date=${date}`)} style={[styles.tag, { borderColor: 'rgba(255,84,112,0.5)' }]}>
                      <Text style={{ color: C.over, fontWeight: '600' }}>{NUTRIENT_BY_ID[x.id].name}</Text>
                      <Text style={[F.small, { fontSize: 12, color: C.over }]}> {Math.round(x.share * 100)}%{x.supp ? ' · supplements' : ''}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
            {attention.near.length > 0 && (
              <View style={{ marginBottom: attention.low.length ? S.md : 0 }}>
                <Text style={[F.tiny, { color: C.high, marginBottom: S.sm }]}>{isToday ? 'Closest to a limit so far today' : 'Closest to a limit'}</Text>
                <View style={styles.tags}>
                  {attention.near.map((x) => (
                    <Pressable key={x.id} onPress={() => router.push(`/nutrient/${x.id}?date=${date}`)} style={[styles.tag, x.share >= 0.9 && { borderColor: 'rgba(255,180,94,0.5)' }]}>
                      <Text style={{ color: C.text, fontWeight: '600' }}>{NUTRIENT_BY_ID[x.id].name}</Text>
                      <Text style={[F.small, { fontSize: 12 }]}> {Math.round(x.share * 100)}%{x.supp ? ' · supplements' : ''}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
            {(attention.over.length > 0 || attention.near.length > 0) && (
              <Text style={[F.small, { marginBottom: attention.low.length ? S.md : 0 }]}>% of the upper limit: the most that’s safe a day, or the most advised from supplements alone. Going over a target with no limit, like vitamin C from fruit, isn’t shown because it isn’t harmful.</Text>
            )}
            {attention.low.length > 0 && (
              <View>
                <Text style={[F.tiny, { color: C.low, marginBottom: S.sm }]}>{isToday ? 'Lowest so far today' : 'Fell short'}</Text>
                <View style={styles.tags}>
                  {attention.low.map((id) => (
                    <Pressable key={id} onPress={() => router.push(`/nutrient/${id}?date=${date}`)} style={styles.tag}>
                      <Text style={{ color: C.text, fontWeight: '600' }}>{NUTRIENT_BY_ID[id].name}</Text>
                      <Text style={[F.small, { fontSize: 12 }]}> {Math.round(fillFraction(amount(id), targets[id]) * 100)}%</Text>
                    </Pressable>
                  ))}
                </View>
                {isToday && <Text style={[F.small, { marginTop: S.sm }]}>Tap one to see the foods that would fill it best.</Text>}
              </View>
            )}
          </Glass>
        </>
      )}

      {/* Every nutrient */}
      {TODAY_ORDER.map((gid) => GROUPS.find((g) => g.id === gid)!).map((g) => {
        const list = NUTRIENTS.filter((n) => n.group === g.id && !n.hidden);
        const isOpen = open[g.id];
        const met = list.filter((n) => barStatus(amount(n.id), targets[n.id], totals.supplements[n.id]) === 'good').length;
        const scored = list.filter((n) => targets[n.id]?.kind !== 'info').length;
        return (
          <View key={g.id}>
            <Pressable onPress={() => { tap('select'); setOpen((o) => ({ ...o, [g.id]: !o[g.id] })); }}>
              <SectionTitle right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
                  {scored > 0 && <Text style={[F.small, F.num]}>{met}/{scored} on track</Text>}
                  <Icon name={isOpen ? 'up' : 'down'} size={18} color={C.textFaint} />
                </View>
              }>{g.title}</SectionTitle>
            </Pressable>
            {isOpen && (
              <Glass style={{ paddingVertical: S.sm }}>
                {g.id === 'macros' ? null : list.map((n) => (
                  <NutrientBar
                    key={n.id}
                    def={n}
                    amount={amount(n.id)}
                    target={targets[n.id]}
                    supplementAmount={totals.supplements[n.id]}
                    estimated={totals.estimated.has(n.id)}
                    onPress={() => router.push(`/nutrient/${n.id}?date=${date}`)}
                  />
                ))}
                {g.id === 'trace' && <Text style={[F.small, { marginTop: S.xs }]}>{g.blurb} Shown when a food lists them.</Text>}
              </Glass>
            )}
          </View>
        );
      })}

      <SectionTitle>Macros in detail</SectionTitle>
      <Glass style={{ paddingVertical: S.sm }}>
        {NUTRIENTS.filter((n) => n.group === 'macros').map((n) => (
          <NutrientBar key={n.id} def={n} amount={amount(n.id)} target={targets[n.id]} estimated={totals.estimated.has(n.id)} onPress={() => router.push(`/nutrient/${n.id}?date=${date}`)} />
        ))}
      </Glass>

      {totals.entryCount === 0 && (
        <Text style={[F.small, { textAlign: 'center', marginTop: S.xl }]}>
          Nothing logged {isToday ? 'yet today' : 'this day'}. Tap + to add food by search, barcode, photo or typing.
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: S.sm, marginBottom: S.lg },
  activity: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingVertical: 12, marginBottom: S.md, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: C.glassBorder, backgroundColor: 'rgba(12,22,44,0.55)' },
  navBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(160,200,255,0.08)' },
  macros: { flexDirection: 'row', width: '100%', marginTop: S.xl, gap: S.md },
  macro: { flex: 1, gap: 6 },
  macroTrack: { height: 5, borderRadius: 3, backgroundColor: C.track, overflow: 'hidden' },
  macroFill: { height: '100%', borderRadius: 3 },
  meal: { paddingHorizontal: S.lg, paddingVertical: S.md },
  mealBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.hairline },
  mealHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  addSmall: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(92,255,176,0.12)' },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: S.md },
  mealPhoto: { width: 220, height: 140, borderRadius: 16, backgroundColor: 'rgba(160,200,255,0.08)' },
  itemName: { color: C.text, fontSize: 15, fontWeight: '500' },
  supp: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingVertical: 14 },
  check: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: C.textFaint, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  tag: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99, borderWidth: 1, borderColor: C.glassBorder, backgroundColor: 'rgba(160,200,255,0.06)' },
});
