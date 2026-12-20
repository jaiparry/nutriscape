/**
 * Reads a supplement's nutrition table from a photo with Gemini (the person's
 * own free key, same as photo logging). Gemini only transcribes what's printed;
 * the unit maths is done here (units.ts), and anything that can't be converted
 * safely is handed back for the person to check rather than guessed.
 */
import { NUTRIENT_BY_ID, NUTRIENTS } from '../nutrition/nutrients.ts';
import { matchLabelUnit, toStored } from '../nutrition/units.ts';
import { GeminiFailure, generateStructured } from './gemini.ts';

export interface LabelAmount {
  /** The number as printed, in `unit`. */
  value: number;
  /** One of unitOptions(id). */
  unit: string;
}

export interface SupplementLabel {
  name: string;
  /** Which column the amounts are for, as printed ("Two gummies provide"). */
  serving?: string;
  servingsPerDay: number;
  amounts: Record<string, LabelAmount>;
  /** Printed lines that couldn't be turned into an amount safely, for the person to check. */
  check: string[];
  /** Listed but not tracked by the app (e.g. L-theanine, ashwagandha). */
  untracked: string[];
  note?: string;
  model: string;
}

const IDS = NUTRIENTS.filter((n) => !n.hidden).map((n) => n.id);
const UNITS = ['µg', 'mg', 'g', 'IU', 'kcal', 'kJ', 'ml'];

const PROMPT = `You are reading the nutrition table on a UK food supplement (tablets, capsules, gummies, powder or liquid) from a photo.
Copy the amounts exactly as printed. Do not estimate, round or add anything that is not printed.
- Use the column for one serving or the daily amount (e.g. "per tablet", "two gummies provide", "per 5 ml"). Ignore "per 100 g" columns and ignore %NRV / %RI numbers.
- If an amount is printed in two units (e.g. "25 µg (1000 IU)"), give the µg or mg figure.
- For minerals, give the elemental amount when both are shown (e.g. "Magnesium 180 mg (from 2000 mg magnesium citrate)" is 180 mg).
- Map each line to one of these ids, or "other" if it is not in the list. Folic acid is folate. EPA and DHA each get their own line, both with id omega3EPADHA. Niacin or nicotinamide is niacin.
${IDS.map((id) => `  ${id}: ${NUTRIENT_BY_ID[id].name}`).join('\n')}
- For vitamin E in IU, set vitaminEForm from the ingredients: "natural" for d-alpha-tocopherol, "synthetic" for dl-alpha-tocopherol, otherwise "unknown".
- servingsPerDay: how many of that serving the directions say to take each day (e.g. column "per gummy", directions "chew two gummies daily" is 2). Use 1 if the column is already the daily amount or the directions don't say.
- name: brand and product name as printed on the pack.
If the photo shows no supplement nutrition table, return an empty nutrients list and say what you see in note.`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    name: { type: 'STRING' },
    serving: { type: 'STRING', description: 'Header of the column used, as printed' },
    servingsPerDay: { type: 'NUMBER' },
    note: { type: 'STRING' },
    nutrients: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING', enum: [...IDS, 'other'] },
          label: { type: 'STRING', description: 'The line as printed, e.g. "Vitamin D3 (cholecalciferol)"' },
          amount: { type: 'NUMBER' },
          unit: { type: 'STRING', enum: UNITS },
          vitaminEForm: { type: 'STRING', enum: ['natural', 'synthetic', 'unknown'] },
        },
        required: ['id', 'label', 'amount', 'unit'],
      },
    },
  },
  required: ['name', 'nutrients'],
};

const fmt = (n: number) => +n.toPrecision(4);

/** Validate Gemini's JSON and turn it into amounts the editor can show. Exported for tests. */
export function parseSupplementLabel(text: string, model: string): SupplementLabel {
  let raw: { name?: unknown; serving?: unknown; servingsPerDay?: unknown; note?: unknown; nutrients?: unknown[] };
  try {
    raw = JSON.parse(text.replace(/^```(json)?\s*|\s*```$/g, ''));
  } catch {
    throw new GeminiFailure({ kind: 'other', message: 'Gemini replied in an unexpected format. Try again.' });
  }
  const amounts: Record<string, LabelAmount> = {};
  const check: string[] = [];
  const untracked: string[] = [];
  for (const x of (Array.isArray(raw.nutrients) ? raw.nutrients : []) as Record<string, unknown>[]) {
    const label = typeof x.label === 'string' ? x.label.trim() : '';
    const amount = typeof x.amount === 'number' ? x.amount : parseFloat(String(x.amount));
    const unit = typeof x.unit === 'string' ? x.unit : '';
    const id = typeof x.id === 'string' ? x.id : 'other';
    if (!label || !Number.isFinite(amount) || amount <= 0) continue;
    const printed = `${label} ${fmt(amount)} ${unit}`.trim();
    if (id === 'other' || !NUTRIENT_BY_ID[id]) { untracked.push(printed); continue; }
    const form = x.vitaminEForm === 'natural' || x.vitaminEForm === 'synthetic' ? x.vitaminEForm : undefined;
    const u = matchLabelUnit(id, unit, form);
    if (!u) { check.push(printed); continue; }
    const prev = amounts[id];
    if (!prev) amounts[id] = { value: fmt(amount), unit: u.id };
    else if (prev.unit === u.id) prev.value = fmt(prev.value + amount); // EPA + DHA
    else amounts[id] = { value: fmt(toStored(id, prev.value, prev.unit) + toStored(id, amount, u.id)), unit: NUTRIENT_BY_ID[id].unit };
  }
  const note = typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim() : undefined;
  if (!Object.keys(amounts).length && !check.length) {
    throw new GeminiFailure({ kind: 'other', message: note ? `Couldn’t find a nutrition table: ${note}` : 'Couldn’t find a nutrition table in that photo. Get the table that lists the amounts in shot, flat and in focus.' });
  }
  const spd = typeof raw.servingsPerDay === 'number' ? raw.servingsPerDay : parseFloat(String(raw.servingsPerDay));
  return {
    name: typeof raw.name === 'string' ? raw.name.trim().slice(0, 80) : '',
    serving: typeof raw.serving === 'string' && raw.serving.trim() ? raw.serving.trim() : undefined,
    servingsPerDay: Number.isFinite(spd) ? Math.min(10, Math.max(1, Math.round(spd))) : 1,
    amounts, check, untracked, note, model,
  };
}

export function readSupplementLabel(key: string, base64Jpeg: string, opts: { careful?: boolean } = {}): Promise<SupplementLabel> {
  return generateStructured(key, [{ inline_data: { mime_type: 'image/jpeg', data: base64Jpeg } }, { text: PROMPT }], {
    careful: opts.careful,
    blockedMessage: 'Gemini declined to look at this photo.',
    schema: SCHEMA,
    parse: parseSupplementLabel,
  });
}
