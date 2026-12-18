/**
 * Understands typed meals such as:
 *   "2 eggs, 2 slices of wholemeal toast with butter and a flat white"
 *   "200g chicken breast and rice"
 *   "half a tin of baked beans"
 * into a list of { quantity, unit, food } phrases. Matching phrases to foods
 * and portions to grams happens in `resolve.ts`.
 */

export interface ParsedItem {
  text: string; // the original phrase
  food: string; // what to search for
  quantity: number; // count of `unit` (or of the food if no unit)
  unit?: Unit;
  /** Grams or ml when the person typed a weight/volume directly. */
  grams?: number;
}

export type Unit =
  | 'g' | 'kg' | 'ml' | 'l' | 'oz' | 'lb' | 'pint' | 'cup' | 'tbsp' | 'tsp' | 'slice' | 'piece' | 'can' | 'tin'
  | 'bowl' | 'handful' | 'glass' | 'mug' | 'scoop' | 'portion' | 'bar' | 'bag' | 'pot' | 'shot' | 'bottle' | 'rasher' | 'fillet' | 'square';

const UNIT_WORDS: Record<string, Unit> = {
  g: 'g', gram: 'g', grams: 'g', gr: 'g',
  kg: 'kg', kilo: 'kg', kilos: 'kg', kilogram: 'kg', kilograms: 'kg',
  ml: 'ml', millilitre: 'ml', millilitres: 'ml', milliliter: 'ml',
  l: 'l', litre: 'l', litres: 'l', liter: 'l', liters: 'l',
  oz: 'oz', ounce: 'oz', ounces: 'oz',
  lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb',
  pint: 'pint', pints: 'pint',
  cup: 'cup', cups: 'cup',
  tbsp: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp', tbs: 'tbsp',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  slice: 'slice', slices: 'slice',
  piece: 'piece', pieces: 'piece',
  can: 'can', cans: 'can',
  tin: 'tin', tins: 'tin',
  bowl: 'bowl', bowls: 'bowl', bowlful: 'bowl',
  handful: 'handful', handfuls: 'handful',
  glass: 'glass', glasses: 'glass',
  mug: 'mug', mugs: 'mug', cup_of: 'mug',
  scoop: 'scoop', scoops: 'scoop',
  portion: 'portion', portions: 'portion', serving: 'portion', servings: 'portion', helping: 'portion',
  bar: 'bar', bars: 'bar',
  bag: 'bag', bags: 'bag', packet: 'bag', packets: 'bag', pack: 'bag',
  pot: 'pot', pots: 'pot', tub: 'pot',
  shot: 'shot', shots: 'shot',
  bottle: 'bottle', bottles: 'bottle',
  rasher: 'rasher', rashers: 'rasher',
  fillet: 'fillet', fillets: 'fillet',
  square: 'square', squares: 'square',
};

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, half: 0.5, quarter: 0.25, couple: 2, few: 3, some: 1, dozen: 12, single: 1, double: 2,
};

/** Convert a weight/volume unit to grams (1 ml ≈ 1 g). */
export const UNIT_GRAMS: Partial<Record<Unit, number>> = {
  g: 1, kg: 1000, ml: 1, l: 1000, oz: 28.35, lb: 453.6, pint: 568,
};

/** Dish names that contain "and"/"with" but are one food. */
const COMPOUNDS = [
  'salt and vinegar', 'cheese and onion', 'mac and cheese', 'macaroni and cheese', 'sweet and sour', 'fish and chips',
  'bread and butter', 'ham and cheese', 'peanut butter and jelly', 'pb and j', 'beans on toast', 'surf and turf',
  'strawberries and cream', 'bangers and mash', 'pie and mash', 'cookies and cream', 'chilli con carne', 'salt and pepper',
];

/** Split a sentence into food phrases. "with" and "and" separate foods. */
export function splitPhrases(input: string): string[] {
  let text = input;
  COMPOUNDS.forEach((c, i) => { text = text.replace(new RegExp(`\\b${c}\\b`, 'gi'), `§${i}§`); });
  return text
    .replace(/\n/g, ',')
    .split(/,|;|\+|\band then\b|\bplus\b|\bwith\b|\band\b|&/i)
    .map((s) => s.replace(/§(\d+)§/g, (_, i) => COMPOUNDS[+i]).trim())
    .filter(Boolean);
}

function parseNumber(tok: string): number | undefined {
  if (/^\d+(\.\d+)?$/.test(tok)) return parseFloat(tok);
  if (/^\d+\/\d+$/.test(tok)) {
    const [a, b] = tok.split('/').map(Number);
    return b ? a / b : undefined;
  }
  if (tok === '½') return 0.5;
  if (tok === '¼') return 0.25;
  return NUMBER_WORDS[tok];
}

export function parsePhrase(phrase: string): ParsedItem | null {
  let s = phrase.toLowerCase().trim();
  // "200g" → "200 g", "1.5kg" → "1.5 kg", "2x" → "2"
  s = s.replace(/(\d)\s*x\b/g, '$1').replace(/(\d)([a-z]+)/g, '$1 $2').replace(/\s+/g, ' ');
  let toks = s.split(' ').filter(Boolean);
  if (toks.length === 0) return null;

  let quantity: number | undefined;
  let unit: Unit | undefined;

  // Leading quantity: "2", "two", "a", "half a", "1 1/2", "a couple of"
  const first = parseNumber(toks[0]);
  if (first !== undefined) {
    quantity = first;
    toks = toks.slice(1);
    const second = toks[0] ? parseNumber(toks[0]) : undefined;
    if (second !== undefined && second < 1 && quantity >= 1) { quantity += second; toks = toks.slice(1); }
    else if (first === 0.5 && (toks[0] === 'a' || toks[0] === 'an')) toks = toks.slice(1); // "half a"
    else if ((toks[0] === 'couple' || toks[0] === 'few') && toks[1] === 'of') { quantity = NUMBER_WORDS[toks[0]]; toks = toks.slice(2); }
  }
  if (toks[0] === 'of') toks = toks.slice(1);
  // Unit word, optionally followed by "of"
  if (toks[0] && UNIT_WORDS[toks[0]]) {
    unit = UNIT_WORDS[toks[0]];
    toks = toks.slice(1);
    if (toks[0] === 'of') toks = toks.slice(1);
  } else if (toks[0] === 'cup' && toks[1] === 'of') {
    unit = 'mug';
    toks = toks.slice(2);
  }
  // Trailing weight: "chicken 200g"
  const tail = toks.length >= 2 ? toks.slice(-2) : [];
  if (!unit && tail.length === 2 && parseNumber(tail[0]) !== undefined && UNIT_WORDS[tail[1]] && UNIT_GRAMS[UNIT_WORDS[tail[1]]]) {
    quantity = parseNumber(tail[0]);
    unit = UNIT_WORDS[tail[1]];
    toks = toks.slice(0, -2);
  }
  const food = toks.join(' ').replace(/^(of|the|some|my)\s+/, '').trim();
  if (!food) return null;
  const q = quantity ?? 1;
  const grams = unit && UNIT_GRAMS[unit] ? q * UNIT_GRAMS[unit]! : undefined;
  return { text: phrase.trim(), food, quantity: q, unit, grams };
}

export function parseMeal(input: string): ParsedItem[] {
  return splitPhrases(input).map(parsePhrase).filter((x): x is ParsedItem => x !== null);
}
