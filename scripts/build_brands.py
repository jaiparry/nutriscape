#!/usr/bin/env python3
"""
Builds src/data/brands.json: the most-scanned UK branded products from the
Open Food Facts data export (ODbL, https://world.openfoodfacts.org).

Input is a JSON-lines file of UK products with complete macros, one object per
line with the export's columns (see the filter in the README of this script's
commit). Only values that UK labels must show are kept; the export also mixes
in Open Food Facts' own estimates (e.g. added sugars), which we don't want to
present as label data. The app estimates everything else from the closest
generic food and marks it as estimated.

usage: build_brands.py uk.jsonl out.json [max_products]
"""
import json
import re
import sys

# OFF field -> our id. Salt is converted to sodium.
LABEL = [('energy-kcal', 'energy'), ('fat', 'fat'), ('saturated-fat', 'satFat'), ('carbohydrates', 'carbs'),
         ('sugars', 'sugars'), ('fiber', 'fibre'), ('proteins', 'protein'), ('alcohol', 'alcohol')]
KEYS = [k for _, k in LABEL] + ['sodium']
IMAGE_BASE = 'https://images.openfoodfacts.org/images/products/'
DRINK = re.compile(r'^en:(beverages|drinks|waters|sodas|juices|milks|beers|wines|ciders|spirits|teas|coffees|[a-z-]+-(drinks|juices|milks|beverages|sodas|waters))$')


def num(v):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if x >= 0 else None


def label_values(n):
    out = {}
    for field, key in LABEL:
        v = num(n.get(field))
        if v is not None:
            out[key] = v
    salt, sodium = num(n.get('salt')), num(n.get('sodium'))
    if salt is not None:
        out['sodium'] = salt / 2.5 * 1000  # mg
    elif sodium is not None:
        out['sodium'] = sodium * 1000
    e, p, c, f = out.get('energy'), out.get('protein'), out.get('carbs'), out.get('fat')
    if None in (e, p, c, f):
        return None
    # Reject impossible panels: more than 100 g of nutrients in 100 g, or energy that
    # doesn't fit the macros (typos like kJ entered as kcal).
    if p + c + f > 101 or e > 950:
        return None
    expected = 4 * p + 4 * c + 9 * f + 7 * out.get('alcohol', 0)
    if expected > 20 and not (0.6 < e / expected < 1.5):
        return None
    return out


def grams(text):
    m = re.search(r'(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l)\b', text or '', re.I)
    if not m:
        return None
    v = float(m.group(1).replace(',', '.'))
    return v * {'kg': 1000, 'g': 1, 'ml': 1, 'cl': 10, 'l': 1000}[m.group(2).lower()]


def serving_label(text, sq, unit):
    """"2 biscuits (25 g)" stays descriptive; "30g", "1 serving (30 g)" or "100 portion" become "Serving (30 g)"."""
    desc = re.sub(r'\(.*?\)', ' ', tidy(text))
    desc = re.sub(r'\d+(?:[.,]\d+)?\s*(kg|g|ml|cl|l)\b', ' ', desc, flags=re.I)
    desc = tidy(re.sub(r'\b(serving|servings|portion|portions|per|approx\.?|about|of|e)\b', ' ', desc, flags=re.I))
    if not re.search(r'[a-z]{3,}', desc, re.I):
        return f'Serving ({sq:g} {unit})'
    desc = desc[0].upper() + desc[1:]
    return f'{desc} ({sq:g} {unit})'[:48]


def tidy(s):
    return re.sub(r'\s+', ' ', s or '').strip()


def main(src, dst, limit):
    rows = [json.loads(line) for line in open(src)]
    rows.sort(key=lambda r: int(r.get('unique_scans_n') or 0), reverse=True)
    seen, out = set(), []
    for r in rows:
        name = tidy(r['product_name'])
        brand = tidy((r.get('brands') or '').split(',')[0])
        if len(name) < 3 or '??' in name or '\ufffd' in name:
            continue
        key = (re.sub(r'[^a-z0-9]', '', brand.lower()), re.sub(r'[^a-z0-9]', '', name.lower()))
        if key in seen:
            continue
        lab = label_values(r['n'])
        if not lab:
            continue
        seen.add(key)
        tags = [t for t in (r.get('categories_tags') or '').split(',') if t.startswith('en:')]
        qty = r.get('quantity') or ''
        liquid = any(DRINK.match(t) and not t.endswith('-and-beverages') for t in tags) or (
            re.search(r'\d\s*(ml|cl|l)\b', f"{qty} {r.get('serving_size') or ''}", re.I) and not re.search(r'\d\s*(g|kg)\b', qty, re.I))
        unit = 'ml' if liquid else 'g'
        servings = []
        sq = num(r.get('serving_quantity'))
        if sq and 0 < sq < 2000:
            servings.append([serving_label(r.get('serving_size'), sq, unit), round(sq, 1)])
        pq = grams(qty)
        if pq and 0 < pq <= 1500 and pq != sq:
            servings.append([f'Whole pack ({pq:g} {unit})', round(pq, 1)])
            if sq and pq / sq >= 3:
                servings.append([f'Half pack ({round(pq / 2):g} {unit})', round(pq / 2)])
        cats = '|'.join(t[3:].replace('-', ' ') for t in tags[-3:])
        img = r.get('image_small_url') or ''
        img = img[len(IMAGE_BASE):] if img.startswith(IMAGE_BASE) else ''
        vals = [round(lab[k], 2) if k in lab else None for k in KEYS]
        out.append([r['code'], name, brand, vals, servings, 1 if liquid else 0, cats, img])
        if len(out) >= limit:
            break
    data = {'source': 'Open Food Facts (ODbL), UK products, most scanned', 'keys': KEYS, 'imageBase': IMAGE_BASE, 'rows': out}
    with open(dst, 'w') as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(out)} products written to {dst}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 25000)
