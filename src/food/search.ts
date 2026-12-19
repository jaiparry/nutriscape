/**
 * Food search: tokenised prefix matching with British-English synonyms and
 * ranking that favours everyday foods over obscure or branded US entries.
 * Pure and synchronous so it is easy to test and fast on a phone (~7.5k foods).
 */

export interface Searchable {
  id: string;
  name: string;
  /** Extra words that should match (aliases, original USDA name). */
  words?: string;
  /** Hand-picked synonyms; these rank like words in the name itself. */
  aliases?: string;
  category: string;
  uk?: boolean;
  foundation?: boolean;
}

/** British word → words that USDA uses for the same thing. */
export const SYNONYMS: Record<string, string[]> = {
  courgette: ['zucchini'], courgettes: ['zucchini'],
  aubergine: ['eggplant'], aubergines: ['eggplant'],
  mince: ['ground'], minced: ['ground'],
  prawn: ['shrimp'], prawns: ['shrimp'],
  coriander: ['cilantro'],
  rocket: ['arugula'],
  swede: ['rutabaga'],
  yoghurt: ['yogurt'], yoghurts: ['yogurt'],
  biscuit: ['cookies', 'cookie'], biscuits: ['cookies', 'cookie'],
  crisps: ['potato chips', 'chips'], crisp: ['potato chips', 'chips'],
  chips: ['french fried', 'fries'],
  jam: ['preserves', 'jams'],
  sweets: ['candies'], sweet: ['candies', 'sweet'],
  porridge: ['oats', 'oatmeal'],
  wholemeal: ['whole-wheat', 'whole wheat'],
  'semi-skimmed': ['2%', 'reduced fat'], semi: ['2%', 'reduced'],
  skimmed: ['nonfat', 'skim'],
  fizzy: ['carbonated'],
  tinned: ['canned'], tin: ['canned'],
  mangetout: ['snow peas', 'snowpeas'],
  beetroot: ['beets'],
  chickpea: ['garbanzo', 'chickpeas'], chickpeas: ['garbanzo'],
  jacket: ['baked'],
  gammon: ['ham'],
  sultana: ['raisins'], sultanas: ['raisins'],
  treacle: ['molasses'],
  icing: ['powdered'],
  'double': ['heavy'],
  single: ['light'],
  spring: ['scallions'],
  aubergene: ['eggplant'],
  houmous: ['hummus'], humous: ['hummus'],
  mash: ['mashed'],
  takeaway: ['fast foods', 'restaurant'],
  squash: ['squash'],
  coke: ['cola'],
  lager: ['beer'],
  rashers: ['bacon'], rasher: ['bacon'],
  banger: ['sausage'], bangers: ['sausage'],
  muesli: ['granola'],
  oats: ['oats'],
  pepper: ['peppers'],
  peppers: ['peppers'],
  flapjack: ['granola bar', 'oats'],
  chocolate: ['chocolate', 'candies'],
};

/** When a one-word query is ambiguous, these are what a UK user most likely means. */
const DEFAULT_PICK: Record<string, string> = {
  milk: 'semi-skimmed milk',
  bread: 'white bread',
  pasta: 'pasta, cooked',
  spaghetti: 'pasta, cooked',
  rice: 'white rice, cooked',
  tea: 'tea, black (no milk)',
  coffee: 'coffee, black',
  salmon: 'salmon fillet, cooked',
  chicken: 'chicken breast, roasted',
  beans: 'baked beans',
  potato: 'boiled potatoes',
  potatoes: 'boiled potatoes',
  egg: 'boiled egg',
  eggs: 'boiled egg',
  chilli: 'chilli con carne with rice',
  curry: 'chicken curry with rice',
  oats: 'porridge oats (dry)',
  beef: 'beef mince, cooked',
  steak: 'sirloin steak, grilled',
  fish: 'cod, cooked',
  toast: 'bread, white, commercially prepared, toasted',
  pancake: 'pancakes, plain, prepared from recipe',
  pancakes: 'pancakes, plain, prepared from recipe',
};

export function normalise(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9%\- ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(s: string): string[] {
  return normalise(s)
    .split(/[ \-]+/)
    .filter((t) => t.length > 0);
}

const STOP = new Set(['and', 'with', 'of', 'the', 'a', 'an', 'in', 'on', 'some']);

/** Singular/plural tolerance: "eggs" matches "egg", "berries" matches "berry". */
function stem(t: string): string {
  if (t.length > 4 && t.endsWith('ies')) return t.slice(0, -3) + 'y';
  if (t.length > 3 && t.endsWith('es') && /(ch|sh|x|o)es$/.test(t)) return t.slice(0, -2);
  if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) return t.slice(0, -1);
  return t;
}

interface Indexed<T> {
  item: T;
  head: string[]; // tokens of the first comma-separated part of the name
  alias: Set<string>; // hand-written search words of curated foods count like name words
  all: string[];
  len: number;
  branded: boolean;
  penalty: number;
}

const PENALISE = /\b(dry mix|baby|infant|formula|dehydrated|unprepared|powder|concentrate|frozen, unprepared|imitation)\b/i;

export class FoodIndex<T extends Searchable> {
  private items: Indexed<T>[];

  constructor(items: T[]) {
    this.items = items.map((item) => {
      const headPart = item.name.split(',')[0].replace(/\(.*?\)/g, ' ');
      const head = tokenize(headPart).map(stem);
      const all = Array.from(new Set([...tokenize(item.name), ...tokenize(item.words ?? ''), ...tokenize(item.category)].map(stem)));
      // Upper-case words in USDA names are brand names (e.g. "KELLOGG'S", "PIZZA HUT").
      const branded = /\b[A-Z]{3,}\b/.test(item.name.replace(/\b(NFS|USDA|UPC)\b/g, ''));
      const alias = new Set(tokenize(item.aliases ?? '').map(stem));
      return { item, head, alias, all, len: item.name.length, branded, penalty: PENALISE.test(item.name) ? 1 : 0 };
    });
  }

  search(query: string, limit = 40): T[] {
    const raw = tokenize(query).filter((t) => !STOP.has(t));
    if (raw.length === 0) return [];
    // Each query term matches itself or any synonym.
    const terms = raw.map((t) => {
      const alts = [stem(t), ...(SYNONYMS[t] ?? []).flatMap((x) => tokenize(x).map(stem))];
      return Array.from(new Set(alts));
    });
    const pick = DEFAULT_PICK[raw.join(' ')];
    const scored: { s: number; it: Indexed<T> }[] = [];
    for (const it of this.items) {
      let score = 0;
      let ok = true;
      for (let qi = 0; qi < terms.length; qi++) {
        const alts = terms[qi];
        let best = 0;
        for (const a of alts) {
          for (const tok of it.all) {
            if (tok === a) best = Math.max(best, 3);
            else if (tok.startsWith(a) && a.length >= 2) best = Math.max(best, a.length >= 4 ? 2 : 1.2);
          }
          if (it.head.includes(a) || it.alias.has(a)) best += 2;
          else if (it.head.some((h) => h.startsWith(a) && a.length >= 3)) best += 1;
          // The first query word matching the first word of the name is a strong signal.
          if (qi === 0 && it.head[0] && (it.head[0] === a || (a.length >= 3 && it.head[0].startsWith(a)))) best += 1.5;
        }
        if (best === 0) { ok = false; break; }
        score += best;
      }
      // The head noun is the last word of the name's first part ("oat MILK", "milk CHOCOLATE",
      // "MILK, reduced fat"). Matching it with the query's last word means it *is* that food.
      if (ok) {
        const noun = it.head[it.head.length - 1];
        if (noun && terms[terms.length - 1].includes(noun)) score += 2.5;
      }
      if (!ok) continue;
      if (it.item.uk) score += 4;
      if (it.item.foundation) score += 0.5;
      if (it.branded) score -= 1.5;
      score -= it.penalty * 1.5;
      score -= Math.min(it.len, 120) / 60; // prefer simpler, shorter names
      if (pick && it.item.name.toLowerCase() === pick) score += 20;
      scored.push({ s: score, it });
    }
    scored.sort((a, b) => b.s - a.s || a.it.len - b.it.len);
    return scored.slice(0, limit).map((x) => x.it.item);
  }
}
