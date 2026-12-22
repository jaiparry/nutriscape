/**
 * What one supplement means for this person: each nutrient in it is compared with
 * their personal target and limits (which already reflect sex, age, weight,
 * activity, diet and life stage), with what their food has been providing, and
 * with their other supplements.
 */
import { formatAmount, NUTRIENT_BY_ID } from './nutrients.ts';
import type { NutrientAmounts } from './nutrients.ts';
import type { Target } from './targets.ts';

export type Verdict = 'fills-gap' | 'partial' | 'not-needed' | 'near-limit' | 'over-limit' | 'tracking' | 'unknown';

export interface NutrientAdvice {
  id: string;
  name: string;
  /** Amount per day from this supplement. */
  daily: number;
  verdict: Verdict;
  /** One plain sentence. */
  message: string;
  /** This person's target, if there is one, as text ("10 µg"). */
  target?: string;
  /** Why the target is what it is for them. */
  why?: string[];
}

export interface AdviceInput {
  perDose: NutrientAmounts;
  dosesPerDay: number;
  targets: Record<string, Target>;
  /** Average daily amounts from food over recent days with logs. */
  foodAverage: Record<string, number>;
  /** How many of those days had food logged. */
  daysLogged: number;
  /** Daily amounts from the person's OTHER active supplements. */
  otherSupplements: Record<string, number>;
  /** Nutrients that many logged foods have no figure for, so the food total is unreliable. */
  foodUnknown?: Set<string>;
  /** The supplement is set to count on training days only. */
  trainingOnly?: boolean;
}

/** Nutrients only counted from supplements, never from food. */
const SUPPLEMENT_ONLY = new Set(['creatine', 'betaCarotene', 'carnitine', 'coq10', 'silicon', 'eleuthero', 'bioflavonoids']);

const pct = (a: number, b: number) => `${Math.round((a / b) * 100)}%`;
/** What your logged food adds, said plainly (0 is common for things like fish oils). */
const foodLine = (food: number, f: (v: number) => string) =>
  food > 0.005 ? `Your logged food adds about ${f(food)} on average.` : 'Your logged food adds almost none.';

export function adviseSupplement(input: AdviceInput): NutrientAdvice[] {
  const { perDose, dosesPerDay, targets, foodAverage, daysLogged, otherSupplements, foodUnknown, trainingOnly } = input;
  const out: NutrientAdvice[] = [];
  const enoughFood = daysLogged >= 3;
  for (const [id, amount] of Object.entries(perDose)) {
    const def = NUTRIENT_BY_ID[id];
    if (!def || !(amount! > 0)) continue;
    const daily = amount! * dosesPerDay;
    const f = (v: number) => formatAmount(v, def.unit);
    const t = targets[id];
    const food = foodAverage[id] ?? 0;
    const others = otherSupplements[id] ?? 0;
    const combined = food + others + daily;
    const base = { id, name: def.name, daily, target: t?.target !== undefined ? f(t.target) : undefined, why: t?.why };
    if (!t) { out.push({ ...base, verdict: 'unknown', message: `${f(daily)} a day.` }); continue; }

    // Limits first: these matter more than anything else.
    const suppTotal = others + daily;
    if (t.supplementMax !== undefined && suppTotal > t.supplementMax) {
      out.push({ ...base, verdict: 'over-limit', message: `${f(suppTotal)} a day from supplements is above the ${f(t.supplementMax)} advised for supplements. Consider a lower dose.` });
      continue;
    }
    if (t.max !== undefined && enoughFood && combined > t.max) {
      out.push({ ...base, verdict: 'over-limit', message: `With your usual food (${f(food)}), this takes you to about ${f(combined)}, over your ${f(t.max)} limit.` });
      continue;
    }
    if (t.max !== undefined && daily > t.max) {
      out.push({ ...base, verdict: 'over-limit', message: `${f(daily)} on its own is over your ${f(t.max)} daily limit.` });
      continue;
    }
    if (t.kind === 'limit') {
      out.push({ ...base, verdict: t.max !== undefined && combined > t.max * 0.8 ? 'near-limit' : 'tracking', message: t.max !== undefined ? `Adds ${f(daily)} towards your ${f(t.max)} limit${enoughFood ? `; with your usual food that’s about ${f(combined)}` : ''}.` : `${f(daily)} a day.` });
      continue;
    }
    if (t.kind === 'info' || t.target === undefined) {
      const parts = [`${f(daily)} a day. There’s no set target for this.`];
      if (id === 'betaCarotene') parts.push(`It also counts as about ${formatAmount(daily / 6, 'µg')} of vitamin A (6:1, the UK conversion).`);
      if (t.supplementMax !== undefined) parts.push(`Within the ${f(t.supplementMax)} a day advised for supplements.`);
      out.push({ ...base, verdict: 'tracking', message: parts.join(' ') });
      continue;
    }
    // Things food databases don't record (creatine): judge the dose itself.
    if (SUPPLEMENT_ONLY.has(id)) {
      out.push({ ...base, verdict: daily >= t.target ? 'fills-gap' : 'partial', message: `${f(daily)} a day against your ${f(t.target)} target.` });
      continue;
    }
    const nearMax = t.max !== undefined && enoughFood && combined > t.max * 0.8;
    const limitNote = nearMax ? ` Together with your food that’s about ${f(combined)}, close to your ${f(t.max!)} limit.` : '';
    if (enoughFood && foodUnknown?.has(id)) {
      out.push({ ...base, verdict: nearMax ? 'near-limit' : 'tracking', message: `Gives ${pct(daily, t.target)} of your ${f(t.target)} target. Many of the foods you log have no figure for this, so I can’t tell how much your food already gives.${limitNote}` });
      continue;
    }
    if (!enoughFood) {
      out.push({ ...base, verdict: nearMax ? 'near-limit' : 'tracking', message: `Gives ${pct(daily, t.target)} of your ${f(t.target)} target. Log food for a few days to see whether you actually need it.` });
      continue;
    }
    const gap = t.target - food - others;
    if (gap <= 0) {
      out.push({ ...base, verdict: 'not-needed', message: `Your food${others ? ' and other supplements already give' : ' already gives'} about ${f(food + others)} of your ${f(t.target)} target, so this may not be needed.` });
    } else if (daily >= gap) {
      out.push({ ...base, verdict: nearMax ? 'near-limit' : 'fills-gap', message: `This gives ${f(daily)} a day, ${pct(daily, t.target)} of your ${f(t.target)} target, so you’re covered${daily > gap * 3 ? ' with plenty to spare' : ''}. ${foodLine(food, f)}${limitNote}` });
    } else {
      out.push({ ...base, verdict: 'partial', message: `This gives ${f(daily)} a day, ${pct(daily, t.target)} of your ${f(t.target)} target. ${foodLine(food, f)} Together that’s about ${f(food + others + daily)}, still ${f(gap - daily)} short.` });
    }
  }
  // Sodium in electrolyte products is meant to replace sweat losses.
  for (const a of out) {
    if (a.id === 'sodium') a.message += ` You lose about 0.5–1.5 g in each litre of sweat, so on long, sweaty training days going over is fine.${trainingOnly ? ' It’s set to training days only, so rest days don’t count it.' : ' Set it to “Training days only” so rest days don’t count it.'}`;
  }
  const order: Verdict[] = ['over-limit', 'near-limit', 'not-needed', 'partial', 'fills-gap', 'tracking', 'unknown'];
  return out.sort((a, b) => order.indexOf(a.verdict) - order.indexOf(b.verdict));
}
