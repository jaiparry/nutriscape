#!/usr/bin/env python3
# Filters the Open Food Facts CSV export (stdin) to UK products with complete macros, as JSON lines.
# curl -s https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz | gunzip | python3 scripts/off_uk_filter.py uk.jsonl
import csv, sys, json
csv.field_size_limit(10**9)
r = csv.reader(sys.stdin, delimiter='\t', quoting=csv.QUOTE_NONE)
head = next(r); ix = {h: i for i, h in enumerate(head)}
want_n = [h for h in head if h.endswith('_100g')]
keep = ['code', 'product_name', 'brands', 'quantity', 'serving_size', 'serving_quantity', 'unique_scans_n', 'categories_tags', 'image_small_url', 'last_modified_t']
out = open(sys.argv[1], 'w'); n = kept = 0
for row in r:
    n += 1
    if len(row) != len(head): continue
    if 'en:united-kingdom' not in row[ix['countries_tags']]: continue
    def g(k): return row[ix[k]]
    if not g('product_name').strip() or not g('energy-kcal_100g') or not g('proteins_100g') or not g('carbohydrates_100g') or not g('fat_100g'): continue
    d = {k: g(k) for k in keep}
    d['n'] = {h[:-5]: row[ix[h]] for h in want_n if row[ix[h]]}
    out.write(json.dumps(d) + '\n'); kept += 1
    if kept % 20000 == 0: print(n, kept, file=sys.stderr, flush=True)
print('done', n, kept, file=sys.stderr)
