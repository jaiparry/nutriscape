/**
 * Adding food: search, scan a barcode, type a whole meal, or snap a photo.
 * Stays open after each log so a whole meal can be added in one go.
 */
import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { photoForAi, takePhoto } from '../ui/photo.ts';
import { analyseDish, analysePhoto, describeError } from '../ai/gemini.ts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { categoryEmoji, toSnapshot } from '../food/db.ts';
import type { FoodRecord } from '../food/db.ts';
import { completeBranded, isSupplementProduct, lookupBarcode, searchProducts } from '../food/off.ts';
import { amountsFrom, readLabel } from '../ai/label.ts';
import type { BrandedLite } from '../food/off.ts';
import { normalise } from '../food/search.ts';
import { defaultServing, resolveMeal, resolveSeen, withFood } from '../food/resolve.ts';
import type { Resolved } from '../food/resolve.ts';
import { dateKey, MEALS, mealForTime, parseDateKey } from '../nutrition/totals.ts';
import type { FoodSnapshot, LogEntry, Meal } from '../nutrition/totals.ts';
import { savePhoto } from '../state/photos';
import { useApp } from '../state/store.ts';
import { useDay } from '../state/useDay.ts';
import { snapshotToRecord, useBrands, useFoodDb } from '../state/useFoodDb.ts';
import { C, F, R, S } from '../theme/theme.ts';
import { BarcodeScanner } from '../ui/BarcodeScanner'; // .web.tsx on web
import { FoodSheet, FoodVisual } from '../ui/FoodSheet.tsx';
import { Icon } from '../ui/icons.tsx';
import type { IconName } from '../ui/icons.tsx';
import { Button, Chip, Glass, Pill, Screen, tap } from '../ui/kit.tsx';
import { Sheet } from '../ui/Sheet.tsx';

type Mode = 'search' | 'scan' | 'type' | 'photo';
const MODES: { id: Mode; label: string; icon: IconName }[] = [
  { id: 'search', label: 'Search', icon: 'search' },
  { id: 'scan', label: 'Barcode', icon: 'barcode' },
  { id: 'type', label: 'Type a meal', icon: 'type' },
  { id: 'photo', label: 'Photo', icon: 'camera' },
];
const NATIVE = Platform.OS !== 'web';

type SnapOf = (f: FoodRecord) => FoodSnapshot;
type Item = { food: FoodSnapshot; grams: number };

const kcalOf = (f: FoodSnapshot, grams: number) => Math.round(((f.per100.energy ?? 0) * grams) / 100);
const unitOf = (f: { liquid?: boolean }) => (f.liquid ? 'ml' : 'g');
const usualGrams = (f: FoodSnapshot) => defaultServing(f.servings ?? [])?.grams ?? 100;

function friendlyDate(key: string) {
  if (key === dateKey()) return 'today';
  return parseDateKey(key).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

// ── Toast ──────────────────────────────────────────────────────────────

function useToast() {
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const op = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();
  const show = (text: string, undo?: () => void) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ text, undo });
    Animated.timing(op, { toValue: 1, duration: 180, useNativeDriver: NATIVE }).start();
    timer.current = setTimeout(() => Animated.timing(op, { toValue: 0, duration: 250, useNativeDriver: NATIVE }).start(() => setToast(null)), 4000);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const node = toast ? (
    <Animated.View style={[styles.toast, { top: insets.top + 8, opacity: op, transform: [{ translateY: op.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }]}>
      <Icon name="check" color={C.aurora} size={18} />
      <Text style={[F.small, { color: C.text, flex: 1 }]} numberOfLines={2}>{toast.text}</Text>
      {toast.undo && (
        <Pressable hitSlop={10} onPress={() => { toast.undo?.(); setToast(null); }}>
          <Text style={{ color: C.aurora, fontWeight: '700' }}>Undo</Text>
        </Pressable>
      )}
    </Animated.View>
  ) : null;
  return { show, node };
}

// ── A food in a list ───────────────────────────────────────────────────

function FoodRow({ food, detail, onPress, onQuick }: { food: FoodSnapshot; detail: string; onPress: () => void; onQuick?: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: 'rgba(160,200,255,0.06)' }]}>
      <FoodVisual food={food} size={40} />
      <View style={{ flex: 1 }}>
        <Text style={[F.body, { fontWeight: '500' }]} numberOfLines={2}>{food.name}</Text>
        <Text style={F.small} numberOfLines={1}>{detail}</Text>
      </View>
      {onQuick && (
        <Pressable hitSlop={8} onPress={onQuick} style={styles.quick} accessibilityLabel={`Quick add ${food.name}`}>
          <Icon name="plus" size={18} color={C.aurora} strokeWidth={2.2} />
        </Pressable>
      )}
    </Pressable>
  );
}

function servingDetail(f: FoodSnapshot) {
  const s = defaultServing(f.servings ?? []);
  const brand = f.brand ? `${f.brand} · ` : '';
  return s ? `${brand}${s.label} · ${kcalOf(f, s.grams)} kcal` : `${brand}100 ${unitOf(f)} · ${kcalOf(f, 100)} kcal`;
}

function FoodList({ foods, onPick, onQuick }: { foods: FoodSnapshot[]; onPick: (f: FoodSnapshot) => void; onQuick: (f: FoodSnapshot, g: number) => void }) {
  return (
    <Glass padded={false}>
      {foods.map((f, i) => (
        <View key={f.id}>
          {i > 0 && <View style={styles.sep} />}
          <FoodRow food={f} detail={servingDetail(f)} onPress={() => onPick(f)} onQuick={() => onQuick(f, usualGrams(f))} />
        </View>
      ))}
    </Glass>
  );
}

// ── Search ─────────────────────────────────────────────────────────────

function SearchPanel({ ownFoods, snapOf, onPick, onQuick, onLogMany, onBuild, date, initialQuery = '' }: {
  initialQuery?: string;
  ownFoods: FoodRecord[];
  snapOf: SnapOf;
  onPick: (f: FoodSnapshot, grams?: number) => void;
  onQuick: (f: FoodSnapshot, grams: number) => void;
  onLogMany: (items: Item[]) => void;
  onBuild: (text: string) => void;
  date: string;
}) {
  const db = useFoodDb();
  const recents = useApp((s) => s.recents);
  const favIds = useApp((s) => s.favourites);
  const [q, setQ] = useState(initialQuery);
  const dq = useDeferredValue(q.trim());
  const brands = useBrands();
  const live = useLiveProducts(dq);

  // Branded products: the offline set first, then anything extra the live search found.
  const branded = useMemo(() => {
    if (dq.length < 2) return [];
    const offline = brands ? brands.search(dq, 25) : [];
    const ids = new Set<string>(offline.map((b) => b.id));
    const words = normalise(dq).split(' ').filter((w) => w.length > 2);
    const extra = (live.q === dq ? live.items : []).filter((b) => {
      if (ids.has(b.id)) return false;
      const text = normalise(`${b.brand ?? ''} ${b.name}`);
      return words.some((w) => text.includes(w.replace(/s$/, '')));
    });
    return [...offline, ...extra].slice(0, 30) as BrandedLite[];
  }, [brands, dq, live]);
  const brandFirst = useMemo(() => {
    if (!brands || !db) return false;
    // A brand word that isn't also an everyday food word ("walkers" yes, "crisps" no).
    return normalise(dq).split(' ').some((w) => w.length > 2 && brands.brandWords.has(w) && db.search(w, 1).length === 0);
  }, [brands, db, dq]);
  const pickBranded = (b: BrandedLite) => db && onPick(completeBranded(b, db));
  const quickBranded = (b: BrandedLite) => { if (!db) return; const f = completeBranded(b, db); onQuick(f, usualGrams(f)); };

  const results = useMemo(() => {
    if (!db || dq.length < 2) return [];
    const needle = dq.toLowerCase();
    const own = ownFoods.filter((f) => `${f.name} ${f.words ?? ''}`.toLowerCase().includes(needle)).slice(0, 5);
    const ownIds = new Set(own.map((f) => f.id));
    return [...own, ...db.search(dq, 40).filter((f) => !ownIds.has(f.id))].map(snapOf);
  }, [db, dq, ownFoods, snapOf]);

  const favourites = useMemo(() => {
    if (!db) return [];
    const own = new Map(ownFoods.map((f) => [f.id, f]));
    return favIds.map((id) => db.byId.get(id) ?? own.get(id)).filter((f): f is FoodRecord => !!f).map(snapOf);
  }, [db, favIds, ownFoods, snapOf]);

  return (
    <View>
      <View style={styles.searchBox}>
        <Icon name="search" color={C.textDim} size={20} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search: “banana”, “semi-skimmed milk”…"
          placeholderTextColor={C.textFaint}
          selectionColor={C.aurora}
          autoFocus={!NATIVE}
          autoCorrect={false}
          returnKeyType="search"
          style={styles.searchInput}
          accessibilityLabel="Search foods"
        />
        {q ? <Pressable hitSlop={10} onPress={() => setQ('')} accessibilityLabel="Clear"><Icon name="close" size={18} color={C.textDim} /></Pressable> : null}
      </View>

      {!db ? (
        <View style={{ alignItems: 'center', padding: S.xl }}>
          <ActivityIndicator color={C.aurora} />
          <Text style={[F.small, { marginTop: S.sm }]}>Loading the food database…</Text>
        </View>
      ) : dq.length >= 2 ? (
        results.length || branded.length || live.loading ? (
          <View style={{ marginTop: S.md }}>
            {brandFirst && <BrandSection items={branded} loading={live.loading} error={live.error} onPick={pickBranded} onQuick={quickBranded} />}
            {results.length > 0 && (
              <>
                {branded.length > 0 && <Text style={[F.tiny, styles.listTitle]}>General foods</Text>}
                <FoodList foods={branded.length ? results.slice(0, 12) : results} onPick={(f) => onPick(f)} onQuick={onQuick} />
              </>
            )}
            {!brandFirst && <BrandSection items={branded} loading={live.loading} error={live.error} onPick={pickBranded} onQuick={quickBranded} />}
            <DishHelper key={dq} query={dq} found ownFoods={ownFoods} snapOf={snapOf} date={date} onLog={onLogMany} onBuild={onBuild} />
          </View>
        ) : (
          <>
            {live.error && <Text style={[F.small, { marginTop: S.md }]}>{live.error}</Text>}
            <DishHelper key={dq} query={dq} found={false} ownFoods={ownFoods} snapOf={snapOf} date={date} onLog={onLogMany} onBuild={onBuild} />
          </>
        )
      ) : (
        <>
          {favourites.length > 0 && (
            <>
              <Text style={[F.tiny, styles.listTitle]}>Favourites</Text>
              <FoodList foods={favourites} onPick={(f) => onPick(f)} onQuick={onQuick} />
            </>
          )}
          <Text style={[F.tiny, styles.listTitle]}>{recents.length ? 'Recent' : 'Get started'}</Text>
          {recents.length ? (
            <Glass padded={false}>
              {recents.slice(0, 15).map((r, i) => (
                <View key={r.food.id}>
                  {i > 0 && <View style={styles.sep} />}
                  <FoodRow
                    food={r.food}
                    detail={`${Math.round(r.grams)} ${unitOf(r.food)} · ${kcalOf(r.food, r.grams)} kcal · last at ${MEALS.find((m) => m.id === r.meal)!.title.toLowerCase()}`}
                    onPress={() => onPick(r.food, r.grams)}
                    onQuick={() => onQuick(r.food, r.grams)}
                  />
                </View>
              ))}
            </Glass>
          ) : (
            <Glass>
              <Text style={F.body}>Search above, scan a barcode, or type a whole meal such as “porridge with a banana and a coffee with milk”.</Text>
              <Text style={[F.small, { marginTop: S.sm }]}>Foods you log appear here for one-tap re-logging. Tap ＋ on any food to add the usual portion instantly.</Text>
            </Glass>
          )}
        </>
      )}
    </View>
  );
}

// ── Branded products ───────────────────────────────────────────────────

const liveCache = new Map<string, BrandedLite[]>();

/** Searches Open Food Facts once typing pauses (it allows about 10 searches a minute). */
function useLiveProducts(q: string): { q: string; items: BrandedLite[]; loading: boolean; error: string | null } {
  const [state, setState] = useState<{ q: string; items: BrandedLite[]; loading: boolean; error: string | null }>({ q: '', items: [], loading: false, error: null });
  useEffect(() => {
    const key = q.toLowerCase();
    if (q.length < 3) { setState({ q, items: [], loading: false, error: null }); return; }
    const hit = liveCache.get(key);
    if (hit) { setState({ q, items: hit, loading: false, error: null }); return; }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { setState({ q, items: [], loading: false, error: null }); return; }
    const ctl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    const timer = setTimeout(() => {
      searchProducts(q, ctl.signal)
        .then((items) => { liveCache.set(key, items); setState({ q, items, loading: false, error: null }); })
        .catch((e: Error) => {
          if (ctl.signal.aborted) return;
          setState({ q, items: [], loading: false, error: e.message === 'busy' ? 'The online product search is busy. Showing products saved in the app.' : 'Couldn’t reach the online product search. Showing products saved in the app.' });
        });
    }, 800);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [q]);
  return state;
}

const liteSnap = (b: BrandedLite): FoodSnapshot => ({ id: b.id, name: b.name, brand: b.brand, per100: b.label, servings: b.servings, liquid: b.liquid, image: b.image, barcode: b.barcode });

function BrandSection({ items, loading, error, onPick, onQuick }: {
  items: BrandedLite[];
  loading: boolean;
  error: string | null;
  onPick: (b: BrandedLite) => void;
  onQuick: (b: BrandedLite) => void;
}) {
  if (!items.length && !loading) return error ? <Text style={[F.small, { marginTop: S.md }]}>{error}</Text> : null;
  return (
    <View>
      <View style={[styles.listTitle, { flexDirection: 'row', alignItems: 'center', gap: S.sm }]}>
        <Text style={F.tiny}>Brands & shop products</Text>
        {loading && <ActivityIndicator size="small" color={C.aurora} />}
      </View>
      {items.length > 0 && (
        <Glass padded={false}>
          {items.map((b, i) => {
            const f = liteSnap(b);
            return (
              <View key={b.id}>
                {i > 0 && <View style={styles.sep} />}
                <FoodRow food={f} detail={servingDetail(f)} onPress={() => onPick(b)} onQuick={() => onQuick(b)} />
              </View>
            );
          })}
        </Glass>
      )}
      {error && <Text style={[F.small, { marginTop: S.sm }]}>{error}</Text>}
      <Text style={[F.small, { marginTop: S.sm }]}>From Open Food Facts. Labels list the basics; vitamins, minerals and amino acids are estimated from the closest everyday food and marked EST.</Text>
    </View>
  );
}

/**
 * For dishes the database doesn't have: Gemini splits the dish into ingredients
 * (each then matched to the database, so every nutrient still comes through),
 * or the person builds it from its parts in Type a meal, which works offline.
 */
function DishHelper({ query, found, ownFoods, snapOf, date, onLog, onBuild }: {
  query: string;
  found: boolean;
  ownFoods: FoodRecord[];
  snapOf: SnapOf;
  date: string;
  onLog: (items: Item[]) => void;
  onBuild: (text: string) => void;
}) {
  const db = useFoodDb();
  const key = useApp((s) => s.geminiKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dish, setDish] = useState<string | null>(null);
  const [items, setItems] = useState<Resolved[] | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const ask = async () => {
    if (!key || !db || busy) return;
    tap();
    setBusy(true);
    setError(null);
    try {
      const a = await analyseDish(key, query);
      if (!alive.current) return;
      setDish(a.dish);
      setItems(a.items.map((it) => resolveSeen(it, db, ownFoods, 'Gemini')));
      tap('success');
    } catch (e) {
      if (alive.current) setError(describeError(e));
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  if (items) {
    return (
      <View style={{ marginTop: S.lg }}>
        <Text style={F.tiny}>Gemini’s breakdown</Text>
        <Text style={[F.title, { marginTop: 2 }]}>{dish}</Text>
        <Text style={[F.small, { marginTop: 4 }]}>One typical portion. Check the amounts before logging.</Text>
        <ItemsReview items={items} setItems={(fn) => setItems((l) => fn(l ?? []))} snapOf={snapOf} date={date} cta="Log" onLog={(list) => { onLog(list); setItems(null); setDish(null); }} />
      </View>
    );
  }

  const buttons = (
    <View style={{ gap: S.sm, marginTop: S.md }}>
      {key ? (
        <Button
          title={busy ? 'Working it out…' : `Ask Gemini to break it down`}
          kind={found ? 'ghost' : 'primary'}
          small={found}
          disabled={busy || !db}
          onPress={ask}
          icon={busy ? <ActivityIndicator color={found ? C.aurora : '#04231A'} size="small" /> : <Icon name="sparkle" size={found ? 16 : 18} color={found ? C.text : '#04231A'} />}
        />
      ) : null}
      <Button title="Build it from its parts" kind={key || found ? 'quiet' : 'primary'} small={found} onPress={() => onBuild(query)} icon={<Icon name="type" size={found ? 16 : 18} color={key || found ? C.text : '#04231A'} />} />
    </View>
  );

  if (found) {
    return (
      <View style={{ marginTop: S.lg }}>
        <Text style={F.small}>Not what you had?</Text>
        {buttons}
        {error && <Text style={[F.small, { color: C.below, marginTop: S.sm }]}>{error}</Text>}
      </View>
    );
  }

  return (
    <Glass style={{ marginTop: S.md }}>
      <Text style={F.body}>No match for “{query}”.</Text>
      <Text style={[F.small, { marginTop: 4 }]}>
        {key
          ? 'Gemini can split it into its ingredients with typical amounts, and every nutrient then comes from the database. Or list the parts yourself.'
          : 'List its parts (e.g. “2 slices of bread, ham, cheddar, butter”) and they’re matched to the database. With a free Gemini key, it can do the breakdown for you.'}
      </Text>
      {buttons}
      {!key && <Pressable onPress={() => router.push('/gemini')} style={{ marginTop: S.md }}><Text style={[F.small, { color: C.aurora }]}>Set up Gemini →</Text></Pressable>}
      {error && <Text style={[F.small, { color: C.below, marginTop: S.sm }]}>{error}</Text>}
    </Glass>
  );
}

// ── Barcode ────────────────────────────────────────────────────────────

function ScanPanel({ onFound }: { onFound: (f: FoodSnapshot) => void }) {
  const db = useFoodDb();
  const saveCustomFood = useApp((s) => s.saveCustomFood);
  const customFoods = useApp((s) => s.customFoods);
  const supplementLibrary = useApp((s) => s.supplementLibrary);
  const key = useApp((s) => s.geminiKey);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** A barcode we couldn't get nutrition for: offer to read the label. */
  const [missing, setMissing] = useState<{ code: string; name?: string; brand?: string; supplement: boolean } | null>(null);

  const look = async (code: string) => {
    if (!db) return;
    setMessage(null);
    setMissing(null);
    const clean = code.replace(/\D/g, '');
    if (supplementLibrary[clean]) { router.push(`/supplement?barcode=${clean}`); return; }
    const saved = customFoods.find((f) => f.barcode === clean);
    if (saved) { tap('success'); onFound(saved); return; }
    setBusy(true);
    const r = await lookupBarcode(clean, db);
    setBusy(false);
    if (r.status === 'found') {
      tap('success');
      saveCustomFood(r.food); // kept on the device: works offline next time and appears in search
      onFound(r.food);
    } else if (r.status === 'no-nutrition' || r.status === 'not-found') {
      const info = r.status === 'no-nutrition' ? r : undefined;
      setMissing({ code: clean, name: info?.name, brand: info?.brand, supplement: isSupplementProduct(info?.tags ?? []) });
    } else {
      setMessage(r.message);
    }
  };

  const readPhoto = async (camera: boolean) => {
    if (!missing || !db) return;
    setMessage(null);
    let uri: string | null;
    try { uri = await takePhoto(camera); } catch (e) { setMessage((e as Error).message); return; }
    if (!uri) return;
    setBusy(true);
    try {
      const r = await readLabel(key, await photoForAi(uri, 1600), 'food');
      if (!r.isLabel) { setMessage(r.note || 'Couldn’t find a nutrition table in that photo. Get closer so the table fills the frame, with no glare.'); return; }
      const label = amountsFrom(r, '100g') as Record<string, number>;
      if (label.energy == null && label.protein == null) { setMessage('Gemini couldn’t read per-100 g values from that table. Try again closer up, or search for a similar food.'); return; }
      const name = [missing.name || r.product].filter(Boolean).join(' ') || `Product ${missing.code}`;
      const servings = r.servingGrams && r.servingGrams > 0 ? [{ label: r.servingText || `1 serving (${r.servingGrams} ${r.liquid ? 'ml' : 'g'})`, grams: r.servingGrams }] : [];
      const food = completeBranded({ id: `label:${missing.code}`, barcode: missing.code, name, brand: missing.brand || r.brand || undefined, label, servings, liquid: r.liquid || undefined, tags: [] }, db);
      tap('success');
      saveCustomFood(food); // next scan of this barcode is instant and offline
      setMissing(null);
      onFound(food);
    } catch (e) {
      setMessage(describeError(e));
    } finally {
      setBusy(false);
    }
  };

  const title = missing ? [missing.brand, missing.name].filter(Boolean).join(' ') : '';
  return (
    <View>
      <BarcodeScanner onCode={look} busy={busy || !db} />
      {busy && <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, marginTop: S.md }}><ActivityIndicator color={C.aurora} /><Text style={F.small}>{missing ? 'Reading the label… (about 10–30 s)' : 'Looking it up…'}</Text></View>}
      {missing && missing.supplement && (
        <Glass style={{ marginTop: S.md }}>
          <Text style={[F.body, { fontWeight: '600' }]}>{title || 'This'} is a supplement</Text>
          <Text style={F.small}>Add it under Supplements instead. It then counts towards your targets automatically every day, without logging it each time.</Text>
          <Button title="Add to my supplements" onPress={() => router.push(`/supplement?barcode=${missing.code}`)} style={{ marginTop: S.md }} />
        </Glass>
      )}
      {missing && !missing.supplement && (
        <Glass style={{ marginTop: S.md }}>
          <Text style={[F.body, { fontWeight: '600' }]}>{title ? `Found “${title}”, but no nutrition info yet` : `Barcode ${missing.code} isn’t in Open Food Facts yet`}</Text>
          <Text style={F.small}>Take a photo of the nutrition table on the packet. Gemini copies the values, and the product is saved on your phone, so the next scan is instant.</Text>
          {key ? (
            <>
              <Button title="Photo of the nutrition label" onPress={() => readPhoto(true)} disabled={busy} style={{ marginTop: S.md }} icon={<Icon name="camera" size={18} color={C.skyTop} />} />
              <Button title="Choose from photos" kind="ghost" small onPress={() => readPhoto(false)} disabled={busy} style={{ marginTop: S.sm }} />
            </>
          ) : (
            <Button title="Set up Gemini to read labels" onPress={() => router.push('/gemini')} style={{ marginTop: S.md }} />
          )}
          <Button title="It’s a supplement" kind="ghost" small onPress={() => router.push(`/supplement?barcode=${missing.code}`)} style={{ marginTop: S.sm }} />
        </Glass>
      )}
      {message && <Glass style={{ marginTop: S.md }}><Text style={F.body}>{message}</Text></Glass>}
      <Text style={[F.small, { marginTop: S.lg }]}>
        Product data comes from Open Food Facts, a free open database, or from labels you photograph. Labels give the basics; vitamins, minerals and amino acids are estimated from the closest matching food and marked EST.
      </Text>
    </View>
  );
}

// ── Typed meal (also used under a photo) ───────────────────────────────

/** A reviewable list of matched foods: swap matches, adjust amounts, remove, then log them all. */
function ItemsReview({ items, setItems, snapOf, date, cta, onLog }: {
  items: Resolved[];
  setItems: (fn: (list: Resolved[]) => Resolved[]) => void;
  snapOf: SnapOf;
  date: string;
  cta: string;
  onLog: (items: Item[]) => void;
}) {
  const { totals, targets } = useDay(date);
  const [editing, setEditing] = useState<number | null>(null);
  const [swapping, setSwapping] = useState<number | null>(null);
  const matched = items.filter((r) => r.food && r.grams > 0);
  const total = matched.reduce((a, r) => a + kcalOf(snapOf(r.food!), r.grams), 0);
  const update = (i: number, fn: (r: Resolved) => Resolved) => setItems((list) => list.map((x, j) => (j === i ? fn(x) : x)));
  const remove = (i: number) => { setSwapping(null); setItems((list) => list.filter((_, j) => j !== i)); };

  if (!items.length) return null;
  return (
    <View>
      <Glass padded={false} style={{ marginTop: S.lg }}>
        {items.map((r, i) => (
          <View key={`${r.item.text}-${i}`}>
            {i > 0 && <View style={styles.sep} />}
            <View style={styles.row}>
              <Text style={styles.emoji}>{r.food ? categoryEmoji(r.food.category, r.food.name) : '❓'}</Text>
              {r.food ? (
                <Pressable style={{ flex: 1 }} onPress={() => setEditing(i)} accessibilityHint="Adjust the amount">
                  <Text style={[F.small, { color: C.textFaint }]} numberOfLines={2}>{r.note ?? `“${r.item.text}”`}</Text>
                  <Text style={[F.body, { fontWeight: '500' }]} numberOfLines={2}>{r.food.name}</Text>
                  <Text style={F.small}>{r.amountLabel}{/^\d+ (g|ml)\b/.test(r.amountLabel) ? '' : ` · ${r.grams} ${unitOf(r.food)}`} · {kcalOf(snapOf(r.food), r.grams)} kcal</Text>
                  {r.guessed && <View style={{ marginTop: 4, alignSelf: 'flex-start' }}><Pill text="CHECK THE AMOUNT · TAP TO ADJUST" color={C.below} bg="rgba(255,197,110,0.12)" /></View>}
                </Pressable>
              ) : (
                <View style={{ flex: 1 }}>
                  <Text style={F.body}>Couldn’t find “{r.item.food}”</Text>
                  <Text style={F.small}>Try another word for it.</Text>
                </View>
              )}
              <View style={{ gap: 12, alignItems: 'center' }}>
                {r.options.length > 1 && (
                  <Pressable hitSlop={8} onPress={() => setSwapping(swapping === i ? null : i)} accessibilityLabel="Other matches">
                    <Icon name={swapping === i ? 'up' : 'down'} size={20} color={C.textDim} />
                  </Pressable>
                )}
                <Pressable hitSlop={8} onPress={() => remove(i)} accessibilityLabel="Remove"><Icon name="close" size={18} color={C.textFaint} /></Pressable>
              </View>
            </View>
            {swapping === i && r.food && (
              <View style={styles.swaps}>
                <Text style={[F.tiny, { width: '100%' }]}>Did you mean</Text>
                {r.options.filter((o) => o.id !== r.food!.id).map((o) => (
                  <Chip key={o.id} label={o.name.length > 44 ? `${o.name.slice(0, 42)}…` : o.name} onPress={() => { update(i, (x) => ({ ...withFood(x, o), grams: x.item.grams ?? withFood(x, o).grams, amountLabel: x.item.grams ? x.amountLabel : withFood(x, o).amountLabel })); setSwapping(null); }} />
                ))}
              </View>
            )}
          </View>
        ))}
      </Glass>

      {matched.length > 0 && (
        <Button
          title={`${cta} ${matched.length} item${matched.length > 1 ? 's' : ''} · ${total} kcal`}
          onPress={() => onLog(matched.map((r) => ({ food: snapOf(r.food!), grams: r.grams })))}
          style={{ marginTop: S.lg }}
        />
      )}

      <Sheet visible={editing !== null} onClose={() => setEditing(null)}>
        {editing !== null && items[editing]?.food ? (
          <FoodSheet
            food={snapOf(items[editing].food!)}
            grams={items[editing].grams}
            meal="snacks"
            dayTotals={totals.total}
            targets={targets}
            confirmLabel="Update"
            onConfirm={(g) => {
              update(editing, (x) => ({ ...x, grams: Math.round(g), amountLabel: `${Math.round(g)} ${unitOf(x.food!)}`, guessed: false }));
              setEditing(null);
            }}
          />
        ) : null}
      </Sheet>
    </View>
  );
}

function TypedMeal({ ownFoods, snapOf, onLog, placeholder, cta, date, initialText = '' }: {
  initialText?: string;
  ownFoods: FoodRecord[];
  snapOf: SnapOf;
  onLog: (items: Item[]) => void;
  placeholder: string;
  cta: string;
  date: string;
}) {
  const db = useFoodDb();
  const [text, setText] = useState(initialText);
  const [items, setItems] = useState<Resolved[] | null>(null);
  const [resolvedFor, setResolvedFor] = useState('');
  // Arriving from search with a dish name: work it out straight away.
  useEffect(() => {
    if (db && initialText.trim() && !items) { setItems(resolveMeal(initialText, db, ownFoods)); setResolvedFor(initialText); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);

  const work = () => {
    if (!db || !text.trim()) return;
    tap();
    setItems(resolveMeal(text, db, ownFoods));
    setResolvedFor(text);
  };
  const fresh = !!items && text === resolvedFor;

  return (
    <View>
      <View style={[styles.searchBox, { alignItems: 'flex-start' }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={C.textFaint}
          selectionColor={C.aurora}
          multiline
          style={[styles.searchInput, { minHeight: 84, textAlignVertical: 'top' }]}
          accessibilityLabel="Describe your meal"
        />
      </View>
      <Button
        title={!db ? 'Loading foods…' : fresh ? 'Worked out' : 'Work it out'}
        kind={fresh ? 'ghost' : 'primary'}
        disabled={!db || !text.trim() || fresh}
        onPress={work}
        style={{ marginTop: S.md }}
        icon={<Icon name={fresh ? 'check' : 'sparkle'} size={18} color={fresh ? C.aurora : '#04231A'} />}
      />
      {items && (
        <ItemsReview
          items={items}
          setItems={(fn) => setItems((l) => fn(l ?? []))}
          snapOf={snapOf}
          date={date}
          cta={cta}
          onLog={(list) => { onLog(list); setItems(null); setText(''); setResolvedFor(''); }}
        />
      )}
    </View>
  );
}

// ── Photo ──────────────────────────────────────────────────────────────


function PhotoPanel({ ownFoods, snapOf, onLog, date }: { ownFoods: FoodRecord[]; snapOf: SnapOf; onLog: (items: Item[], photo?: string) => void; date: string }) {
  const db = useFoodDb();
  const key = useApp((s) => s.geminiKey);
  const [uri, setUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dish, setDish] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [items, setItems] = useState<Resolved[] | null>(null);
  const [hint, setHint] = useState('');
  const [typing, setTyping] = useState(false);
  const run = useRef(0);

  const reset = () => { run.current++; setUri(null); setItems(null); setDish(null); setAiNote(null); setError(null); setHint(''); setTyping(false); setBusy(false); };

  const [careful, setCareful] = useState(false);
  const analyse = async (photo: string, note?: string, slow = false) => {
    if (!key || !db) return;
    const id = ++run.current;
    setBusy(true);
    setCareful(slow);
    setError(null);
    try {
      const a = await analysePhoto(key, await photoForAi(photo), { hint: note, careful: slow });
      if (id !== run.current) return;
      setDish(a.dish);
      setAiNote(a.note ?? null);
      setItems(a.items.map((it) => resolveSeen(it, db, ownFoods)));
      tap('success');
    } catch (e) {
      if (id !== run.current) return;
      setError(describeError(e));
      setTyping(true);
    } finally {
      if (id === run.current) setBusy(false);
    }
  };

  const pick = async (camera: boolean) => {
    setError(null);
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85 };
    if (camera && NATIVE) {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) return setError('Camera access is off for Nutriscape. Turn it on in Settings, or choose from your library.');
    }
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled || !r.assets[0]) return;
    reset();
    setUri(r.assets[0].uri);
    if (key) analyse(r.assets[0].uri);
    else setTyping(true);
  };

  const log = async (list: Item[]) => {
    let ref: string | undefined;
    if (uri) {
      try { ref = await savePhoto(uri); } catch (e) { console.warn('Photo not saved', e); /* the food matters more than the picture */ }
    }
    onLog(list, ref);
    reset();
  };

  if (!uri) {
    return (
      <View>
        <View style={{ flexDirection: 'row', gap: S.md }}>
          <Pressable style={styles.photoBtn} onPress={() => pick(true)}>
            <Icon name="camera" size={30} color={C.aurora} />
            <Text style={[F.heading, { marginTop: S.sm }]}>Take photo</Text>
          </Pressable>
          <Pressable style={styles.photoBtn} onPress={() => pick(false)}>
            <Icon name="image" size={30} color={C.auroraTeal} />
            <Text style={[F.heading, { marginTop: S.sm }]}>From library</Text>
          </Pressable>
        </View>
        {key ? (
          <Glass style={{ marginTop: S.lg }}>
            <Text style={F.body}>Snap your plate and Gemini spots each food and estimates how much there is. Every nutrient then comes from the food database, and you can check and adjust everything before it’s logged.</Text>
            <Text style={[F.small, { marginTop: S.sm }]}>Tip: shoot from above with the whole plate in view. Cutlery or a hand in shot helps it judge size.</Text>
          </Glass>
        ) : (
          <Glass style={{ marginTop: S.lg }}>
            <Text style={F.heading}>Turn on photo recognition</Text>
            <Text style={[F.body, { marginTop: S.xs }]}>It uses Google Gemini’s free tier. You need a free key from Google, which takes about a minute. Until then you can describe the photo in words.</Text>
            <Button title="Set it up" onPress={() => router.push('/gemini')} style={{ marginTop: S.md }} icon={<Icon name="sparkle" size={18} color="#04231A" />} />
          </Glass>
        )}
        {error && <Text style={[F.small, { color: C.below, marginTop: S.md }]}>{error}</Text>}
      </View>
    );
  }

  return (
    <View>
      <View>
        <Image source={{ uri }} style={styles.photo} resizeMode="cover" />
        {busy && (
          <View style={styles.photoBusy}>
            <ActivityIndicator color={C.aurora} size="large" />
            <Text style={[F.heading, { marginTop: S.sm }]}>{careful ? 'Looking carefully…' : 'Looking at your meal…'}</Text>
            {careful && <Text style={[F.small, { marginTop: 4, textAlign: 'center', paddingHorizontal: S.xl }]}>The detailed model is slower on the free tier and can take up to a minute.</Text>}
          </View>
        )}
        <Pressable onPress={reset} style={styles.photoClose} accessibilityLabel="Remove photo"><Icon name="close" size={18} /></Pressable>
      </View>

      {dish && !busy && (
        <View style={{ marginTop: S.lg }}>
          <Text style={F.tiny}>Gemini sees</Text>
          <Text style={[F.title, { marginTop: 2 }]}>{dish}</Text>
          {aiNote && <Text style={[F.small, { marginTop: 4 }]}>{aiNote}</Text>}
        </View>
      )}

      {items && !busy && (
        <>
          <ItemsReview items={items} setItems={(fn) => setItems((l) => fn(l ?? []))} snapOf={snapOf} date={date} cta="Log" onLog={log} />
          <View style={{ flexDirection: 'row', gap: S.sm, alignItems: 'center', marginTop: S.lg }}>
            <View style={[styles.searchBox, { flex: 1 }]}>
              <TextInput
                value={hint}
                onChangeText={setHint}
                placeholder="Not quite right? Add a detail, e.g. “large portion, fried in oil”"
                placeholderTextColor={C.textFaint}
                selectionColor={C.aurora}
                style={[styles.searchInput, { fontSize: 16 }]}
                onSubmitEditing={() => hint.trim() && analyse(uri, hint, careful)}
                returnKeyType="send"
              />
            </View>
            <Button title="Retry" small kind="ghost" disabled={!hint.trim()} onPress={() => analyse(uri, hint, careful)} style={{ height: 50 }} />
          </View>
          <View style={{ flexDirection: 'row', gap: S.sm, marginTop: S.sm }}>
            <Button title="Look more carefully" kind="ghost" small onPress={() => analyse(uri, hint, true)} style={{ flex: 1 }} icon={<Icon name="search" size={16} color={C.text} />} />
            {!typing && <Button title="Describe it myself" kind="quiet" small onPress={() => setTyping(true)} style={{ flex: 1 }} />}
          </View>
        </>
      )}

      {error && <Text style={[F.small, { color: C.below, marginTop: S.md }]}>{error}</Text>}

      {typing && !busy && (
        <View style={{ marginTop: S.lg }}>
          <Text style={[F.heading, { marginBottom: S.sm }]}>What’s on the plate?</Text>
          <TypedMeal ownFoods={ownFoods} snapOf={snapOf} date={date} onLog={log} placeholder="e.g. chicken breast, rice and broccoli" cta="Log" />
        </View>
      )}
    </View>
  );
}

// ── Screen ─────────────────────────────────────────────────────────────

export default function AddScreen() {
  const params = useLocalSearchParams<{ meal?: Meal; date?: string; mode?: Mode; q?: string }>();
  const [meal, setMeal] = useState<Meal>(params.meal ?? mealForTime());
  const date = params.date ?? dateKey();
  const [mode, setMode] = useState<Mode>(params.mode ?? 'search');
  const [selected, setSelected] = useState<{ food: FoodSnapshot; grams?: number } | null>(null);
  const [count, setCount] = useState(0);
  const [typedSeed, setTypedSeed] = useState<{ text: string; n: number }>({ text: '', n: 0 });
  const { totals, targets } = useDay(date);
  const addEntry = useApp((s) => s.addEntry);
  const addEntries = useApp((s) => s.addEntries);
  const removeEntries = useApp((s) => s.removeEntries);
  const customFoods = useApp((s) => s.customFoods);
  const recents = useApp((s) => s.recents);
  const favourites = useApp((s) => s.favourites);
  const toggleFavourite = useApp((s) => s.toggleFavourite);
  const toast = useToast();

  // Foods that aren't in the database (barcoded, custom) but should be searchable,
  // keeping their full details (brand, photo) when picked.
  const { ownFoods, snapOf } = useMemo(() => {
    const map = new Map<string, FoodSnapshot>();
    for (const f of customFoods) map.set(f.id, f);
    for (const r of recents) if (/^(off:|custom:)/.test(r.food.id) && !map.has(r.food.id)) map.set(r.food.id, r.food);
    const snap: SnapOf = (f) => map.get(f.id) ?? toSnapshot(f);
    return { ownFoods: [...map.values()].map(snapshotToRecord), snapOf: snap };
  }, [customFoods, recents]);

  // Opened from a link there's nothing to go back to; land on Today instead.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const mealTitle = MEALS.find((m) => m.id === meal)!.title.toLowerCase();

  const logged = (made: LogEntry[], text: string) => {
    tap('success');
    setCount((c) => c + made.length);
    toast.show(text, () => { removeEntries(made.map((e) => e.id)); setCount((c) => Math.max(0, c - made.length)); });
  };

  const logOne = (food: FoodSnapshot, grams: number, m: Meal = meal) => {
    const e = addEntry({ date, meal: m, food, grams });
    logged([e], `Added ${food.name} (${Math.round(grams)} ${unitOf(food)}) · ${kcalOf(food, grams)} kcal`);
  };

  const logMany = (items: Item[], photo?: string) => {
    const made = addEntries(items.map((i) => ({ date, meal, food: i.food, grams: i.grams, photo })));
    const kcal = items.reduce((a, i) => a + kcalOf(i.food, i.grams), 0);
    logged(made, `Added ${items.length} item${items.length > 1 ? 's' : ''} to ${mealTitle} · ${kcal} kcal`);
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen bottomPad={60} onClose={close}>
        <View style={styles.header}>
          <View style={{ width: 40 }} />
          <View style={{ flex: 1 }}>
            <Text style={F.title}>Add food</Text>
            <Text style={F.small}>{count ? `${count} added · ` : ''}for {friendlyDate(date)}</Text>
          </View>
          {count > 0 && <Button title="Done" small onPress={close} />}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginTop: S.md }}>
          {MEALS.map((m) => <Chip key={m.id} label={m.title} selected={meal === m.id} onPress={() => setMeal(m.id)} />)}
        </View>

        <View style={styles.modes} accessibilityRole="tablist">
          {MODES.map((m) => {
            const on = mode === m.id;
            return (
              <Pressable key={m.id} onPress={() => { tap('select'); setTypedSeed((t) => ({ ...t, text: '' })); setMode(m.id); }} style={[styles.mode, on && styles.modeOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <Icon name={m.icon} size={20} color={on ? C.aurora : C.textDim} />
                <Text style={{ color: on ? C.text : C.textDim, fontSize: 12, fontWeight: on ? '700' : '500', marginTop: 4 }} numberOfLines={1}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {mode === 'search' && (
          <SearchPanel initialQuery={params.q} ownFoods={ownFoods} snapOf={snapOf} onPick={(food, grams) => setSelected({ food, grams })} onQuick={(f, g) => logOne(f, g)}
            date={date}
            onLogMany={(items) => logMany(items)}
            onBuild={(text) => { tap('select'); setTypedSeed((s) => ({ text, n: s.n + 1 })); setMode('type'); }}
          />
        )}
        {mode === 'scan' && <ScanPanel onFound={(food) => setSelected({ food })} />}
        {mode === 'type' && (
          <TypedMeal
            key={typedSeed.n}
            initialText={typedSeed.text}
            ownFoods={ownFoods}
            snapOf={snapOf}
            date={date}
            onLog={(items) => logMany(items)}
            cta="Log"
            placeholder={'Type what you ate, e.g.\n2 eggs, 2 slices of wholemeal toast with butter and a flat white'}
          />
        )}
        {mode === 'photo' && <PhotoPanel ownFoods={ownFoods} snapOf={snapOf} date={date} onLog={logMany} />}
      </Screen>

      <Sheet visible={!!selected} onClose={() => setSelected(null)}>
        {selected ? (
          <FoodSheet
            food={selected.food}
            grams={selected.grams}
            meal={meal}
            onMealChange={setMeal}
            dayTotals={totals.total}
            targets={targets}
            confirmLabel={`Add to ${mealTitle}`}
            favourite={favourites.includes(selected.food.id)}
            onToggleFavourite={() => toggleFavourite(selected.food.id)}
            onConfirm={(grams, m) => { logOne(selected.food, grams, m); setSelected(null); }}
          />
        ) : null}
      </Sheet>
      {toast.node}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  headerBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(160,200,255,0.10)', alignItems: 'center', justifyContent: 'center' },
  modes: { flexDirection: 'row', gap: S.sm, marginTop: S.lg, marginBottom: S.lg },
  mode: { flex: 1, alignItems: 'center', paddingVertical: S.md, borderRadius: R.md, backgroundColor: 'rgba(14,24,48,0.55)', borderWidth: 1, borderColor: C.glassBorder },
  modeOn: { borderColor: 'rgba(92,255,176,0.5)', backgroundColor: 'rgba(92,255,176,0.08)' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingHorizontal: S.md, paddingVertical: 4, borderRadius: R.md, backgroundColor: 'rgba(14,24,48,0.75)', borderWidth: 1, borderColor: C.glassBorder },
  searchInput: { flex: 1, color: C.text, fontSize: 17, paddingVertical: 12, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingVertical: S.md },
  emoji: { fontSize: 24, width: 40, textAlign: 'center' },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.hairline, marginLeft: 68 },
  swaps: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, paddingHorizontal: S.lg, paddingBottom: S.md },
  quick: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: 'rgba(92,255,176,0.45)', alignItems: 'center', justifyContent: 'center' },
  listTitle: { marginTop: S.lg, marginBottom: S.sm, marginLeft: S.xs },
  toast: { position: 'absolute', left: S.lg, right: S.lg, top: 12, maxWidth: 640, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, paddingHorizontal: S.lg, borderRadius: R.md, backgroundColor: '#13224A', borderWidth: 1, borderColor: 'rgba(92,255,176,0.35)' },
  photo: { width: '100%', height: 240, borderRadius: R.lg },
  photoBusy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: R.lg, backgroundColor: 'rgba(3,6,15,0.6)', alignItems: 'center', justifyContent: 'center' },
  photoClose: { position: 'absolute', top: 10, right: 10, width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  photoBtn: { flex: 1, alignItems: 'center', paddingVertical: S.xl, borderRadius: R.lg, backgroundColor: 'rgba(14,24,48,0.62)', borderWidth: 1, borderColor: C.glassBorder },
});
