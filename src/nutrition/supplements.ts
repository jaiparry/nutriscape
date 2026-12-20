import type { NutrientAmounts } from './nutrients.ts';

/**
 * Common UK supplements as starting points. Amounts are per dose and typical
 * of products on UK shelves; the editor lets you match your exact label.
 */
export const SUPPLEMENT_PRESETS: { name: string; perDose: NutrientAmounts; note?: string; when?: 'training' }[] = [
  { name: 'Vitamin D3 10 µg (400 IU)', perDose: { vitD: 10 }, note: 'The NHS-recommended dose for autumn and winter.' },
  { name: 'Vitamin D3 25 µg (1,000 IU)', perDose: { vitD: 25 } },
  {
    name: 'Multivitamin (typical A–Z)',
    note: 'A typical UK A–Z. Check your label and edit to match.',
    perDose: {
      vitA: 800, retinol: 400, vitD: 10, vitE: 12, vitK: 75, vitC: 80, thiamin: 1.1, riboflavin: 1.4, niacin: 16,
      vitB6: 1.4, folate: 200, vitB12: 2.5, biotin: 50, pantothenic: 6, calcium: 120, magnesium: 57, iron: 14,
      zinc: 10, copper: 1, manganese: 2, selenium: 55, iodine: 150, chromium: 40, molybdenum: 50,
    },
  },
  { name: 'Omega-3 fish oil 1,000 mg', perDose: { omega3EPADHA: 0.3, fat: 1, polyFat: 0.5, energy: 9 }, note: 'Typically 180 mg EPA + 120 mg DHA per capsule.' },
  { name: 'Algae omega-3 (vegan)', perDose: { omega3EPADHA: 0.25, fat: 0.5, energy: 5 } },
  { name: 'Magnesium 375 mg', perDose: { magnesium: 375 } },
  { name: 'Zinc 15 mg', perDose: { zinc: 15 } },
  { name: 'Iron 14 mg', perDose: { iron: 14 } },
  { name: 'Vitamin B12 1,000 µg', perDose: { vitB12: 1000 } },
  { name: 'Vitamin C 1,000 mg', perDose: { vitC: 1000 } },
  { name: 'Folic acid 400 µg', perDose: { folate: 400 }, note: 'Advised for anyone who could become pregnant.' },
  { name: 'Calcium 600 mg + vitamin D 10 µg', perDose: { calcium: 600, vitD: 10 } },
  { name: 'Iodine 150 µg', perDose: { iodine: 150 } },
  { name: 'Creatine monohydrate 5 g', perDose: { creatine: 5 }, note: 'Counted against the ISSN 3–5 g a day; up to about 0.1 g per kg for heavier lifters.' },
  { name: 'Electrolyte tablet (typical)', perDose: { sodium: 300, potassium: 150, magnesium: 25, calcium: 15 }, note: 'For long or sweaty sessions. Brands vary a lot: edit to match your label.', when: 'training' },
  { name: 'Rehydration sachet (e.g. Dioralyte)', perDose: { sodium: 276, potassium: 156, chloride: 355, carbs: 3.6, sugars: 3.6, energy: 15 }, note: 'For diarrhoea or vomiting. One sachet in 200 ml water.' },
  { name: 'High-sodium electrolyte mix (1 g sodium)', perDose: { sodium: 1000, potassium: 200, magnesium: 60 }, note: 'For long, hot or very sweaty sessions only. Too much salt for a rest day.', when: 'training' },
  { name: 'Whey protein (1 scoop, 30 g)', perDose: { energy: 120, protein: 24, carbs: 2, sugars: 2, fat: 1.5, calcium: 130, leucine: 2600 }, note: 'Better logged as food if amounts vary.' },
];
