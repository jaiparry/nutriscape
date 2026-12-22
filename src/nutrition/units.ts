/**
 * Units you can type a supplement amount in, converted to the nutrient's own unit.
 * IU conversions: vitamin D 1 IU = 0.025 µg; vitamin A (retinol) 1 IU = 0.3 µg;
 * vitamin E 1 IU = 0.67 mg natural (d-alpha) or 0.45 mg synthetic (dl-alpha)
 * (US Institute of Medicine DRI reports, as used on supplement labels).
 */
import { NUTRIENT_BY_ID } from './nutrients.ts';

export type InputUnit = 'g' | 'mg' | 'µg' | 'IU' | 'IU natural' | 'IU synthetic' | 'kcal' | 'ml';

const MASS: Record<string, number> = { g: 1e6, mg: 1e3, 'µg': 1 };

export function unitOptions(id: string): InputUnit[] {
  const def = NUTRIENT_BY_ID[id];
  if (!def) return [];
  if (!(def.unit in MASS)) return [def.unit as InputUnit];
  const order: InputUnit[] = def.unit === 'g' ? ['g', 'mg'] : def.unit === 'mg' ? ['mg', 'g', 'µg'] : ['µg', 'mg'];
  if (id === 'vitD' || id === 'vitA' || id === 'retinol') order.push('IU');
  if (id === 'vitE') order.push('IU natural', 'IU synthetic');
  return order;
}

/** An amount typed in `unit`, in the nutrient's own unit (undefined if that unit doesn't apply). */
export function toNutrientUnit(id: string, value: number, unit: InputUnit): number | undefined {
  const def = NUTRIENT_BY_ID[id];
  if (!def || !Number.isFinite(value)) return undefined;
  if (unit === def.unit) return value;
  if (unit === 'IU') {
    if (id === 'vitD') return value * 0.025;
    if (id === 'vitA' || id === 'retinol') return value * 0.3;
    return undefined;
  }
  if (unit === 'IU natural' || unit === 'IU synthetic') return id === 'vitE' ? value * (unit === 'IU natural' ? 0.67 : 0.45) : undefined;
  if (MASS[unit] && MASS[def.unit]) return (value * MASS[unit]) / MASS[def.unit];
  return undefined;
}

/** The reverse: an amount in the nutrient's own unit, shown in `unit`. */
export function fromNutrientUnit(id: string, value: number, unit: InputUnit): number | undefined {
  const one = toNutrientUnit(id, 1, unit);
  if (!one) return undefined;
  const v = value / one;
  return Math.round(v * 1e4) / 1e4;
}
