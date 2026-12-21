/**
 * Reads a nutrition label or supplement facts panel from a photo with Gemini.
 *
 * Gemini only transcribes: each amount exactly as printed, with its printed unit.
 * Unit conversion is done here, with fixed factors, so the model never does arithmetic:
 *  - Vitamin D: 1 µg = 40 IU (so IU × 0.025).
 *  - Vitamin A as retinol: 1 IU = 0.3 µg retinol.
 *  - Vitamin E: 1 IU = 0.67 mg (natural d-alpha-tocopherol) or 0.45 mg (synthetic dl-alpha).
 *  - Salt to sodium: sodium = salt ÷ 2.5 (UK labelling rule).
 *  - kJ to kcal: ÷ 4.184.
 */
import { NUTRIENT_BY_ID, NUTRIENTS } from '../nutrition/nutrients.ts';
import { GeminiFailure, generateJson } from './gemini.ts';

export type LabelKind = 'food' | 'supplement';

export interface LabelLine { name: string; id: string; amount: number; unit: string; form?: string; basis: 'serving' | '100g' }

export interface LabelReading {
  isLabel: boolean;
  product: string;
  brand?: string;
  servingText?: string;
  /** Grams or ml in one serving (food), when printed. */
  servingGrams?: number;
  /** Servings a day the label recommends (supplements). */
  dosesPerDay?: number;
  liquid?: boolean;
  note?: string;
  lines: LabelLine[];
  model: string;
}

const IDS = NUTRIENTS.map((n) => `${n.id} (${n.name}, ${n.unit})`).join('; ');

function prompt(kind: LabelKind): string {
  return `You are reading a ${kind === 'supplement' ? 'food supplement facts / nutrition information panel' : 'food nutrition information panel'} from a photo of a UK product.
Transcribe it exactly. Do NOT convert units and do NOT calculate anything.
For every nutrient row, give: "name" as printed (use "betaCarotene" only for a row that is beta-carotene itself, and "vitA" for "vitamin A (as beta-carotene)"), "id" from this list (or "salt" for salt, or "other" if none fits): ${IDS}.
"amount" is the number printed, "unit" the unit printed (g, mg, µg, mcg, IU, kcal, kJ, ml), "form" the chemical form if printed (e.g. "as cholecalciferol", "d-alpha tocopherol", "as retinyl palmitate", "beta-carotene").
"basis" is "serving" if the column is per serving / per tablet / per daily dose, or "100g" if per 100 g or 100 ml.
${kind === 'food' ? 'If both columns are printed, give only the per 100 g / 100 ml column. ' : 'Give the amounts for ONE serving (the dose described on the label, e.g. "2 gummies"). Set dosesPerDay to how many of those servings a day the label recommends (usually 1). '}
Set servingText to the serving description as printed (e.g. "2 gummies", "1 tablet", "30 g") and servingGrams to grams or ml in a serving if printed.
Set product and brand from the packaging if visible. Set liquid true for drinks or liquids.
If the photo does not show a readable nutrition or supplement panel, set isLabel false and explain in note.`;
}

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    isLabel: { type: 'BOOLEAN' },
    product: { type: 'STRING' },
    brand: { type: 'STRING' },
    servingText: { type: 'STRING' },
    servingGrams: { type: 'NUMBER' },
    dosesPerDay: { type: 'NUMBER' },
    liquid: { type: 'BOOLEAN' },
    note: { type: 'STRING' },
    lines: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' }, id: { type: 'STRING' }, amount: { type: 'NUMBER' }, unit: { type: 'STRING' },
          form: { type: 'STRING' }, basis: { type: 'STRING', enum: ['serving', '100g'] },
        },
        required: ['name', 'id', 'amount', 'unit', 'basis'],
      },
    },
  },
  required: ['isLabel', 'product', 'lines'],
};

export function parseLabel(text: string, model: string): LabelReading {
  let j: Partial<LabelReading> & { lines?: Partial<LabelLine>[] };
  try { j = JSON.parse(text); } catch { throw new GeminiFailure({ kind: 'other', message: 'Gemini gave an answer that could not be read. Try again.' }); }
  const lines = (j.lines ?? [])
    .filter((l) => l && typeof l.amount === 'number' && Number.isFinite(l.amount) && l.amount >= 0 && typeof l.unit === 'string')
    .map((l) => ({ name: String(l.name ?? ''), id: String(l.id ?? 'other'), amount: l.amount!, unit: l.unit!, form: l.form ? String(l.form) : undefined, basis: l.basis === '100g' ? '100g' as const : 'serving' as const }));
  const pos = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined);
  return {
    isLabel: j.isLabel !== false && lines.length > 0,
    product: String(j.product ?? '').trim(),
    brand: j.brand ? String(j.brand).trim() || undefined : undefined,
    servingText: j.servingText ? String(j.servingText).trim() || undefined : undefined,
    servingGrams: pos(j.servingGrams),
    dosesPerDay: pos(j.dosesPerDay) ? Math.min(10, Math.round(j.dosesPerDay!)) : undefined,
    liquid: j.liquid === true || undefined,
    note: j.note ? String(j.note) : undefined,
    lines,
    model,
  };
}

const MASS: Record<string, number> = { g: 1e6, mg: 1e3, 'µg': 1 };
function normUnit(u: string): string {
  const x = u.trim().toLowerCase().replace('μ', 'µ');
  if (x === 'mcg' || x === 'ug' || x === 'µg') return 'µg';
  if (x === 'iu' || x === 'i.u.') return 'IU';
  if (x === 'kj') return 'kJ';
  return x;
}

/** One printed line → [our id, amount in our unit] pairs (retinol forms also count as retinol). */
export function convertLine(l: LabelLine): [string, number][] {
  const unit = normUnit(l.unit);
  if (l.id === 'salt') {
    const g = MASS[unit] ? (l.amount * MASS[unit]) / 1e6 : NaN;
    return Number.isFinite(g) ? [['sodium', (g / 2.5) * 1000]] : [];
  }
  const def = NUTRIENT_BY_ID[l.id];
  if (!def) return [];
  let v: number | undefined;
  if (l.id === 'energy') v = unit === 'kcal' ? l.amount : unit === 'kJ' ? l.amount / 4.184 : undefined;
  else if (unit === 'IU') {
    const form = (l.form ?? '').toLowerCase();
    if (l.id === 'vitD') v = l.amount * 0.025;
    else if (l.id === 'vitA' || l.id === 'retinol') v = /carot/.test(form) ? undefined : l.amount * 0.3;
    else if (l.id === 'vitE') v = l.amount * (/\bdl\b|dl-|synthetic/.test(form) ? 0.45 : 0.67);
  } else if (MASS[unit] && MASS[def.unit]) v = (l.amount * MASS[unit]) / MASS[def.unit];
  else if (unit === def.unit) v = l.amount;
  if (v === undefined || !Number.isFinite(v)) return [];
  const out: [string, number][] = [[l.id, v]];
  if (l.id === 'vitA' && !/carot/.test((l.form ?? '').toLowerCase())) out.push(['retinol', v]);
  return out;
}

const round = (v: number) => (v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100);

/** Amounts per serving (supplements) or per 100 g (food), in our units. */
export function amountsFrom(reading: LabelReading, basis: 'serving' | '100g'): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of reading.lines) {
    let scale = 1;
    if (l.basis !== basis) {
      if (!reading.servingGrams) continue;
      scale = basis === '100g' ? 100 / reading.servingGrams : reading.servingGrams / 100;
    }
    for (const [id, v] of convertLine(l)) if (!(id in out)) out[id] = round(v * scale);
  }
  return out;
}

export async function readLabel(key: string, base64Jpeg: string, kind: LabelKind): Promise<LabelReading> {
  return generateJson(key, [{ inline_data: { mime_type: 'image/jpeg', data: base64Jpeg } }, { text: prompt(kind) }], true, 'Gemini declined to read this photo.', SCHEMA, parseLabel);
}
