/**
 * Units a supplement label might use, and how each converts to the nutrient's
 * one stored unit (see nutrients.ts). Everything is saved in the stored unit;
 * the chosen label unit is only remembered so the editor shows what you typed.
 *
 * International Units (IU) are not a fixed weight: each vitamin has its own
 * factor (NIH Office of Dietary Supplements fact sheets):
 *  - Vitamin D: 40 IU = 1 µg ("Reference Intakes" section).
 *  - Vitamin A: 1 IU retinol = 0.3 µg, and 1 IU supplemental beta-carotene = 0.3 µg
 *    ("Recommended Intakes" section). Beta-carotene from food is different, but
 *    supplement labels mean the supplement form.
 *  - Vitamin E: 1 IU natural (d-alpha-tocopherol) = 0.67 mg; 1 IU synthetic
 *    (dl-alpha-tocopherol) = 0.45 mg ("International Units and Milligrams").
 */
import { NUTRIENT_BY_ID } from './nutrients.ts';

export interface UnitOption {
  id: string;
  /** Short text for the unit button. */
  short: string;
  /** Longer text for the choices, where it needs explaining. */
  label: string;
  /** How many of the nutrient's stored unit one of this unit is. */
  factor: number;
}

const MASS: Record<string, number> = { g: 1e6, mg: 1e3, 'µg': 1 }; // in µg

function mass(id: 'g' | 'mg' | 'µg', stored: 'g' | 'mg' | 'µg'): UnitOption {
  return { id, short: id, label: id, factor: MASS[id] / MASS[stored] };
}

/** IU options per nutrient, as stored-unit amounts per IU. */
const IU: Record<string, UnitOption[]> = {
  vitD: [{ id: 'iu', short: 'IU', label: 'IU', factor: 1 / 40 }],
  vitA: [{ id: 'iu', short: 'IU', label: 'IU (retinol or supplement beta-carotene)', factor: 0.3 }],
  retinol: [{ id: 'iu', short: 'IU', label: 'IU', factor: 0.3 }],
  vitE: [
    { id: 'iu-natural', short: 'IU nat.', label: 'IU, natural (d-alpha-tocopherol)', factor: 0.67 },
    { id: 'iu-synthetic', short: 'IU syn.', label: 'IU, synthetic (dl-alpha-tocopherol)', factor: 0.45 },
  ],
};

/** The units offered for a nutrient, its stored unit first. */
export function unitOptions(nutrientId: string): UnitOption[] {
  const def = NUTRIENT_BY_ID[nutrientId];
  if (!def) return [];
  switch (def.unit) {
    case 'µg': return [mass('µg', 'µg'), mass('mg', 'µg'), ...(IU[nutrientId] ?? [])];
    case 'mg': return [mass('mg', 'mg'), mass('µg', 'mg'), mass('g', 'mg'), ...(IU[nutrientId] ?? [])];
    case 'g': return [mass('g', 'g'), mass('mg', 'g')];
    case 'kcal': return [{ id: 'kcal', short: 'kcal', label: 'kcal', factor: 1 }, { id: 'kJ', short: 'kJ', label: 'kJ', factor: 1 / 4.184 }];
    case 'ml': return [{ id: 'ml', short: 'ml', label: 'ml', factor: 1 }];
  }
}

export function unitOption(nutrientId: string, unitId: string | undefined): UnitOption | undefined {
  const opts = unitOptions(nutrientId);
  return opts.find((o) => o.id === unitId) ?? opts[0];
}

/** Rounds away floating-point noise (25 / 0.025 → 1000, not 1000.0000000000001). */
const tidy = (n: number) => +n.toPrecision(10);

export function toStored(nutrientId: string, amount: number, unitId: string | undefined): number {
  const u = unitOption(nutrientId, unitId);
  return tidy(amount * (u?.factor ?? 1));
}

export function fromStored(nutrientId: string, stored: number, unitId: string | undefined): number {
  const u = unitOption(nutrientId, unitId);
  return tidy(stored / (u?.factor ?? 1));
}

/**
 * Matches a unit as printed on a label ("mcg", "μg", "ug", "mg", "IU", "kJ"…)
 * to one of the nutrient's options. Vitamin E in IU needs the form (natural or
 * synthetic), so plain "IU" for vitamin E returns undefined unless `form` says which.
 */
export function matchLabelUnit(nutrientId: string, printed: string, form?: 'natural' | 'synthetic'): UnitOption | undefined {
  const p = printed.trim().toLowerCase().replace(/\s+/g, '').replace('μ', 'µ');
  const opts = unitOptions(nutrientId);
  const id =
    p === 'µg' || p === 'mcg' || p === 'ug' || p === 'microgram' || p === 'micrograms' ? 'µg'
      : p === 'mg' || p === 'milligram' || p === 'milligrams' ? 'mg'
        : p === 'g' || p === 'gram' || p === 'grams' ? 'g'
          : p === 'kcal' || p === 'calories' ? 'kcal'
            : p === 'kj' ? 'kJ'
              : p === 'ml' ? 'ml'
                : p === 'iu' || p === 'i.u.' ? (nutrientId === 'vitE' ? (form ? `iu-${form}` : '') : 'iu')
                  : '';
  return opts.find((o) => o.id === id);
}
