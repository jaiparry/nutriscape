#!/usr/bin/env python3
"""
Builds Nutriscape's offline food database from USDA FoodData Central.

    python3 scripts/build_foods.py <sr_legacy_dir> <foundation_dir> [out.json]

Inputs are the unzipped CSV releases:
  * SR Legacy (2018-04): ~7,800 foods with the broadest nutrient coverage.
  * Foundation Foods (2026-04-30): ~400 foods with modern, lab-analysed profiles.

What this script does, in order:
  1. Maps USDA nutrient ids onto Nutriscape's nutrient ids and canonical units.
  2. Resolves alternatives (e.g. Atwater energy when classic energy is absent).
  3. Derives values that are calculated rather than measured
     (niacin equivalents, EPA+DHA, chloride from salt, free sugars).
  4. Fills nutrients a food is missing by borrowing from the most similar food
     in the same category that *was* measured, scaled by dry matter so that
     cooked/raw and wet/dry differences are respected. Amino acids are filled
     per gram of protein instead, because a protein's amino acid make-up is
     largely fixed by its source.
  5. Flags every derived or borrowed value as estimated.

Missing means "absent from the dataset"; a measured zero stays zero.
"""
import csv
import glob
import json
import math
import os
import re
import statistics
import sys
from collections import defaultdict

csv.field_size_limit(10**8)
sys.path.insert(0, os.path.dirname(__file__))
from uk_foods import UK, RECIPES  # noqa: E402
from uk_meals import MEALS  # noqa: E402

# Nutriscape id -> list of (USDA nutrient id, multiplier to canonical unit), in priority order.
MAP = {
    'energy': [(1008, 1), (2048, 1), (2047, 1)],
    'protein': [(1003, 1)],
    'carbs': [(1005, 1), (1050, 1)],
    'fibre': [(1079, 1)],
    'sugars': [(2000, 1), (1063, 1)],
    'fat': [(1004, 1), (1085, 1)],
    'satFat': [(1258, 1)],
    'monoFat': [(1292, 1)],
    'polyFat': [(1293, 1)],
    'transFat': [(1257, 1)],
    'omega3ALA': [(1404, 1), (1270, 1)],
    'omega6LA': [(1316, 1), (1269, 1)],
    'cholesterol': [(1253, 1)],
    'vitA': [(1106, 1)],
    'retinol': [(1105, 1)],
    'vitD': [(1114, 1), (1110, 0.025)],  # IU -> µg
    'vitE': [(1109, 1)],
    'vitK': [(1185, 1)],
    'vitC': [(1162, 1)],
    'thiamin': [(1165, 1)],
    'riboflavin': [(1166, 1)],
    'niacin': [(1167, 1)],  # preformed; tryptophan/60 added below
    'pantothenic': [(1170, 1)],
    'vitB6': [(1175, 1)],
    'biotin': [(1176, 1)],
    'folate': [(1177, 1)],
    'vitB12': [(1178, 1)],
    'choline': [(1180, 1)],
    'calcium': [(1087, 1)],
    'phosphorus': [(1091, 1)],
    'magnesium': [(1090, 1)],
    'sodium': [(1093, 1)],
    'potassium': [(1092, 1)],
    'chloride': [(1088, 1)],
    'iron': [(1089, 1)],
    'zinc': [(1095, 1)],
    'copper': [(1098, 1)],
    'selenium': [(1103, 1)],
    'iodine': [(1100, 1)],
    'manganese': [(1101, 1)],
    'chromium': [(1096, 1)],
    'molybdenum': [(1102, 1)],
    'fluoride': [(1099, 0.001)],  # µg -> mg
    'histidine': [(1221, 1000)],  # g -> mg
    'isoleucine': [(1212, 1000)],
    'leucine': [(1213, 1000)],
    'lysine': [(1214, 1000)],
    'methionine': [(1215, 1000)],
    'cysteine': [(1216, 1000)],
    'phenylalanine': [(1217, 1000)],
    'tyrosine': [(1218, 1000)],
    'threonine': [(1211, 1000)],
    'tryptophan': [(1210, 1000)],
    'valine': [(1219, 1000)],
    'arginine': [(1220, 1000)],
    'glycine': [(1225, 1000)],
    'proline': [(1226, 1000)],
    'alanine': [(1222, 1000)],
    'asparticAcid': [(1223, 1000)],
    'glutamicAcid': [(1224, 1000)],
    'serine': [(1227, 1000)],
    'water': [(1051, 1)],
    'caffeine': [(1057, 1)],
    'alcohol': [(1018, 1)],
}
EPA, DHA = 1278, 1272

AMINO = ['histidine', 'isoleucine', 'leucine', 'lysine', 'methionine', 'cysteine', 'phenylalanine', 'tyrosine',
         'threonine', 'tryptophan', 'valine', 'arginine', 'glycine', 'proline', 'alanine', 'asparticAcid',
         'glutamicAcid', 'serine']
FAT_PARTS = ['satFat', 'monoFat', 'polyFat', 'transFat', 'omega3ALA', 'omega6LA', 'omega3EPADHA']
# Filled by similarity. Chromium, molybdenum and fluoride are too rarely measured to fill credibly.
FILL = ['fibre', 'sugars', 'vitA', 'retinol', 'vitD', 'vitE', 'vitK', 'vitC', 'thiamin', 'riboflavin', 'niacin',
        'pantothenic', 'vitB6', 'biotin', 'folate', 'vitB12', 'choline', 'calcium', 'phosphorus', 'magnesium',
        'sodium', 'potassium', 'iron', 'zinc', 'copper', 'selenium', 'iodine', 'manganese', 'cholesterol'] + FAT_PARTS

DROP_CATEGORIES = {'Baby Foods', 'American Indian/Alaska Native Foods', 'Quality Control Materials', 'Branded Food Products Database'}
PLANT_CATEGORIES = {'Spices and Herbs', 'Fruits and Fruit Juices', 'Vegetables and Vegetable Products', 'Nut and Seed Products',
                    'Legumes and Legume Products', 'Cereal Grains and Pasta', 'Breakfast Cereals'}
ANIMAL_ONLY = {'vitB12', 'retinol', 'vitD', 'cholesterol', 'omega3EPADHA'}


def read(path):
    with open(path, newline='', encoding='utf-8') as f:
        yield from csv.DictReader(f)


def tokens(name):
    return set(t for t in re.split(r'[^a-z0-9]+', name.lower()) if len(t) > 1)


def sig(x, digits=3):
    if x is None:
        return None
    if x == 0:
        return 0
    return float(f'{x:.{digits}g}')


def clean_name(n):
    n = re.sub(r'\s*\(Includes foods for USDA.*?\)', '', n)
    n = n.replace('broilers or fryers, ', '').replace(', NFS', '').replace(' NFS', '')
    n = re.sub(r'\s+', ' ', n).strip(' ,')
    return n


def load(dirpath, data_type):
    cats = {r['id']: r['description'] for r in read(os.path.join(dirpath, 'food_category.csv'))}
    foods = {}
    for r in read(os.path.join(dirpath, 'food.csv')):
        if r['data_type'] != data_type:
            continue
        cat = cats.get(r['food_category_id'], 'Other')
        if cat in DROP_CATEGORIES:
            continue
        foods[r['fdc_id']] = {'id': r['fdc_id'], 'name': clean_name(r['description']), 'cat': cat, 'raw': {}, 'portions': []}
    for r in read(os.path.join(dirpath, 'food_nutrient.csv')):
        f = foods.get(r['fdc_id'])
        if f is None or r['amount'] == '':
            continue
        f['raw'][int(r['nutrient_id'])] = float(r['amount'])
    units = {r['id']: r['name'] for r in read(os.path.join(dirpath, 'measure_unit.csv'))}
    for r in read(os.path.join(dirpath, 'food_portion.csv')):
        f = foods.get(r['fdc_id'])
        if f is None or not r['gram_weight']:
            continue
        g = float(r['gram_weight'])
        if g <= 0:
            continue
        amount = r['amount'] or '1'
        amount = amount[:-2] if amount.endswith('.0') else amount
        unit = units.get(r['measure_unit_id'], '')
        unit = '' if unit in ('undetermined', '') else unit
        desc = ' '.join(x for x in [unit, r['portion_description'], r['modifier']] if x and x != 'undetermined').strip()
        desc = re.sub(r'\s+', ' ', desc)
        if not desc:
            continue
        label = f'{amount} {desc}'.strip()
        if all(label != p[0] for p in f['portions']):
            f['portions'].append((label[:48], round(g, 1)))
    return foods


def resolve(f):
    raw = f['raw']
    v = {}
    for key, options in MAP.items():
        for nid, mult in options:
            if nid in raw:
                v[key] = raw[nid] * mult
                break
    if EPA in raw or DHA in raw:
        v['omega3EPADHA'] = raw.get(EPA, 0) + raw.get(DHA, 0)
    f['v'] = v
    f['est'] = set()


def derive(f):
    v, est, cat, name = f['v'], f['est'], f['cat'], f['name'].lower()
    if 'energy' not in v and all(k in v for k in ('protein', 'carbs', 'fat')):
        v['energy'] = 4 * v['protein'] + 4 * v['carbs'] + 9 * v['fat'] + 7 * v.get('alcohol', 0)
        est.add('energy')
    # Things that are genuinely absent from whole categories are zero, not unknown.
    if cat in PLANT_CATEGORIES:
        for k in ANIMAL_ONLY:
            if k not in v:
                v[k] = 0
    if 'alcohol' not in v:
        v['alcohol'] = 0
    if 'caffeine' not in v and not re.search(r'coffee|tea\b|cola|chocolate|cocoa|energy drink|guarana', name):
        v['caffeine'] = 0
    if v.get('fat', None) == 0:
        for k in FAT_PARTS:
            v.setdefault(k, 0)
    if v.get('protein', None) == 0:
        for k in AMINO:
            v.setdefault(k, 0)


def finish(f):
    v, est, cat, name = f['v'], f['est'], f['cat'], f['name'].lower()
    # Niacin equivalents (UK DRVs are set in NE): preformed niacin + tryptophan/60.
    if 'niacin' in v and 'tryptophan' in v:
        v['niacin'] = v['niacin'] + v['tryptophan'] / 1000 * 1000 / 60
        if 'tryptophan' in est:
            est.add('niacin')
    if 'chloride' not in v and 'sodium' in v:
        v['chloride'] = v['sodium'] * 1.54
        est.add('chloride')
    # Free sugars (WHO/SACN definition) estimated from the food type.
    sugars = v.get('sugars')
    if sugars is not None:
        if cat in ('Sweets', 'Baked Products', 'Snacks', 'Fast Foods', 'Restaurant Foods', 'Breakfast Cereals',
                   'Soups, Sauces, and Gravies', 'Meals, Entrees, and Side Dishes', 'Alcoholic Beverages'):
            frac = 0.9
        elif cat == 'Beverages':
            frac = 0.0 if re.search(r'\bmilk\b|water, |coffee, brewed|tea, brewed', name) else 1.0
        elif cat == 'Fruits and Fruit Juices':
            frac = 1.0 if re.search(r'juice|nectar|syrup|sweetened|canned.*heavy|candied|smoothie', name) else 0.0
        elif cat == 'Dairy and Egg Products':
            frac = 0.6 if re.search(r'sweetened|flavou?red|chocolate|fruit|ice cream|dessert|frozen yogurt|custard|pudding', name) else 0.0
        elif cat == 'Vegetables and Vegetable Products':
            frac = 0.0
        else:
            frac = 0.5 if re.search(r'sweet|sugar|honey|glaze|syrup|candied', name) else 0.1
        v['freeSugars'] = sugars * frac
        est.add('freeSugars')


def fill_gaps(foods):
    by_cat = defaultdict(list)
    for f in foods:
        by_cat[f['cat']].append(f)
    for f in foods:
        f['tok'] = tokens(f['name'])

    def dry(x):
        return max(100 - x['v'].get('water', 75), 3)

    filled = defaultdict(int)
    # Amino acid profiles per gram of protein, by category, from measured foods.
    aa_profile = {}
    for cat, members in list(by_cat.items()) + [('*', foods)]:
        prof = {}
        for a in AMINO:
            ratios = [m['v'][a] / m['v']['protein'] for m in members
                      if a in m['v'] and a not in m['est'] and m['v'].get('protein', 0) > 1]
            if len(ratios) >= 3:
                prof[a] = statistics.median(ratios)
        aa_profile[cat] = prof

    for f in foods:
        cands = [m for m in by_cat[f['cat']] if m is not f]
        scored = sorted(
            ((len(f['tok'] & m['tok']) / (len(f['tok'] | m['tok']) or 1), m) for m in cands),
            key=lambda x: -x[0],
        )[:40]
        v = f['v']
        protein = v.get('protein', 0)

        # Amino acids: nearest similar food's profile per g protein, else category profile.
        if protein > 0:
            donors = [(s, m) for s, m in scored if s >= 0.25 and m['v'].get('protein', 0) > 1 and all(a in m['v'] and a not in m['est'] for a in ('leucine', 'lysine'))]
            for a in AMINO:
                if a in v:
                    continue
                ratio = None
                for s, m in donors:
                    if a in m['v'] and a not in m['est']:
                        ratio = m['v'][a] / m['v']['protein']
                        break
                if ratio is None:
                    ratio = aa_profile.get(f['cat'], {}).get(a) or aa_profile['*'].get(a)
                if ratio is not None:
                    v[a] = ratio * protein
                    f['est'].add(a)
                    filled[a] += 1

        # Everything else: borrow from the most similar measured food, scaled by dry matter.
        for k in FILL:
            if k in v:
                continue
            donor = None
            for s, m in scored:
                if s < 0.2:
                    break
                if k in m['v'] and k not in m['est']:
                    donor = m
                    break
            if k in FAT_PARTS:
                # Fat sub-types scale with total fat rather than dry matter.
                if 'fat' not in v:
                    continue
                if donor and donor['v'].get('fat', 0) > 0:
                    v[k] = donor['v'][k] / donor['v']['fat'] * v['fat']
                else:
                    ratios = [m['v'][k] / m['v']['fat'] for m in by_cat[f['cat']] if k in m['v'] and k not in m['est'] and m['v'].get('fat', 0) > 0.5]
                    if len(ratios) < 3:
                        continue
                    v[k] = statistics.median(ratios) * v['fat']
            else:
                if donor:
                    v[k] = donor['v'][k] * dry(f) / dry(donor)
                else:
                    vals = [m['v'][k] / dry(m) for m in by_cat[f['cat']] if k in m['v'] and k not in m['est']]
                    # Iodine and biotin are rarely analysed; accept a smaller sample for them.
                    if len(vals) < (3 if k in ('iodine', 'biotin') else 5):
                        continue
                    v[k] = statistics.median(vals) * dry(f)
            f['est'].add(k)
            filled[k] += 1
    return filled


DRINK_NOUN = re.compile(r'\b(milk|juice|water|tea|coffee|espresso|cola|red bull|beer|lager|wine|spirits|latte|cappuccino|flat white|smoothie)$')


def is_liquid(name):
    """A drink if its head noun (end of the first part, parentheses removed) is a drink word."""
    head = re.sub(r'\(.*?\)', '', name).split(',')[0].strip().lower()
    return bool(DRINK_NOUN.search(head)) and not head.startswith(('porridge', 'rice pudding'))


def main():
    sr_dir, fd_dir = sys.argv[1], sys.argv[2]
    out = sys.argv[3] if len(sys.argv) > 3 else 'src/data/foods.json'
    sr = load(sr_dir, 'sr_legacy_food')
    fd = load(fd_dir, 'foundation_food')
    for f in fd.values():
        f['foundation'] = True
    # Prefer the modern Foundation analysis when both datasets have the same food.
    fd_names = {}
    for f in sorted(fd.values(), key=lambda x: int(x['id'])):
        fd_names[f['name'].lower()] = f  # latest sampling wins
    fd = {f['id']: f for f in fd_names.values()}
    sr = {k: f for k, f in sr.items() if f['name'].lower() not in fd_names}
    seen = set()
    sr_unique = {}
    for k, f in sr.items():
        if f['name'].lower() in seen:
            continue
        seen.add(f['name'].lower())
        sr_unique[k] = f
    sr = sr_unique
    foods = list(fd.values()) + list(sr.values())
    foods = [f for f in foods if f['raw']]
    for f in foods:
        resolve(f)
        derive(f)
    foods = [f for f in foods if 'energy' in f['v'] and 'protein' in f['v']]
    filled = fill_gaps(foods)
    for f in foods:
        finish(f)

    # Curated UK foods are emitted as extra entries (same nutrients, British name and portions).
    all_by_id = {**{k: f for k, f in load(sr_dir, 'sr_legacy_food').items()}, **{k: f for k, f in load(fd_dir, 'foundation_food').items()}}
    by_id = {f['id']: f for f in foods}
    by_name = {f['name'].lower(): f for f in foods}
    uk_rows = []
    for name, fdc, words, portions in UK:
        base = by_id.get(str(fdc))
        if base is None and str(fdc) in all_by_id:
            base = by_name.get(all_by_id[str(fdc)]['name'].lower())  # deduplicated into another id
        if base is None:
            print(f'  !! UK food {name!r}: fdc {fdc} not found', file=sys.stderr)
            continue
        liquid = is_liquid(name)
        uk_rows.append({**base, 'id': f'uk{fdc}', 'name': name, 'words': words, 'portions': portions + base['portions'][:2], 'uk': True, 'liquid': liquid, 'base': base['name']})
    print(f'{len(uk_rows)} curated UK foods')

    uk_by_name = {r['name']: r for r in uk_rows}
    missing = []
    for name, words, parts, portions in RECIPES + MEALS:
        comps = []
        for ref, grams in parts:
            base = uk_by_name.get(ref) if isinstance(ref, str) else (by_id.get(str(ref)) or by_name.get(all_by_id.get(str(ref), {}).get('name', '').lower()))
            if base is None:
                missing.append((name, ref))
                continue
            comps.append((base, grams))
        if len(comps) < len(parts):
            continue
        total = sum(g for _, g in comps)
        v, est = {}, set()
        for k in MAP.keys() | {'omega3EPADHA', 'freeSugars'}:
            have = [(b, g) for b, g in comps if k in b['v']]
            if not have:
                continue
            v[k] = sum(b['v'][k] * g for b, g in have) / total
            if len(have) < len(comps) or any(k in b['est'] for b, _ in have):
                est.add(k)
        slug = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
        desc = ' + '.join(f"{g:g} g {b['name'].lower()}" for b, g in comps)
        uk_rows.append({'id': f'r-{slug}', 'name': name, 'cat': comps[0][0]['cat'], 'v': v, 'est': est, 'words': words,
                        'portions': portions, 'uk': True, 'liquid': is_liquid(name),
                        'base': f'Made from {desc}'})
    if missing:
        raise SystemExit('missing recipe components: ' + ', '.join(sorted({str(r) for _, r in missing})))
    print(f'{len(RECIPES) + len(MEALS)} combination foods and meals')

    keys = [k for k in MAP.keys()] + ['omega3EPADHA', 'freeSugars']
    cats = sorted({f['cat'] for f in foods})
    rows = []
    for f in uk_rows + sorted(foods, key=lambda x: x['name']):
        vals = [sig(f['v'].get(k)) for k in keys]
        # Estimated flags as a compact bitmask string over `keys`.
        est = ''.join('1' if k in f['est'] else '0' for k in keys).rstrip('0')
        portions = [[p[0], p[1]] for p in f['portions'][:6]]
        flags = (1 if f.get('foundation') else 0) | (2 if f.get('uk') else 0) | (4 if f.get('liquid') else 0)
        row = [f['id'], f['name'], cats.index(f['cat']), vals, est, portions, flags]
        if f.get('uk'):
            row += [f['words'], f['base']]
        rows.append(row)
    data = {'source': 'USDA FoodData Central: SR Legacy 2018-04, Foundation Foods 2026-04-30', 'keys': keys, 'cats': cats, 'foods': rows}
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w') as fh:
        json.dump(data, fh, separators=(',', ':'), ensure_ascii=False)

    # Report coverage so regressions are visible.
    n = len(foods)
    print(f'{n} foods ({len(fd)} foundation, {len(sr)} SR legacy) -> {out} ({os.path.getsize(out) / 1e6:.1f} MB)')
    for k in keys:
        have = sum(1 for f in foods if k in f['v'])
        est = sum(1 for f in foods if k in f['est'])
        print(f'  {k:14s} {have / n:6.1%} present   {est / n:6.1%} estimated')


if __name__ == '__main__':
    main()
