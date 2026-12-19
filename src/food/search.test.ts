/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDb } from './db.ts';
import type { RawDb } from './db.ts';

const db = buildDb(JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url), 'utf8')) as RawDb);
const top = (q: string, n = 3) => db.search(q, n).map((f) => f.name);

test('everyday UK searches put the obvious food first', () => {
  const cases: [string, RegExp][] = [
    ['oats', /porridge oats/i],
    ['banana', /^banana$/i],
    ['semi skimmed milk', /semi-skimmed milk/i],
    ['egg', /^boiled egg$/i],
    ['chicken breast', /chicken breast/i],
    ['baked beans', /baked beans/i],
    ['crisps', /crisps/i],
    ['courgette', /courgette|zucchini/i],
    ['aubergine', /aubergine|eggplant/i],
    ['beef mince', /mince|ground/i],
    ['prawns', /prawn|shrimp/i],
    ['brown rice', /brown rice/i],
    ['wholemeal bread', /wholemeal bread/i],
    ['greek yoghurt', /greek yoghurt/i],
    ['salmon', /salmon/i],
    ['apple', /^apple$/i],
    ['tea', /tea/i],
    ['milk', /^semi-skimmed milk$/i],
    ['pint of beer', /beer|lager/i],
    ['beef', /beef mince/i],
    ['steak', /sirloin/i],
    ['pancake', /^pancakes, plain/i],
  ];
  for (const [q, re] of cases) {
    const got = top(q, 1)[0];
    assert.ok(got && re.test(got), `"${q}" → ${JSON.stringify(top(q))}`);
  }
});

test('meals and dishes are found by everyday names', () => {
  const cases: [string, RegExp][] = [
    ['ham and cheese toastie', /ham and cheese toastie/i],
    ['cheese and ham toasty', /ham and cheese toastie/i],
    ['full english', /full english/i],
    ['fry up', /full english/i],
    ['fish and chips', /fish and chips/i],
    ['spag bol', /spaghetti bolognese/i],
    ['chicken tikka masala', /chicken tikka masala/i],
    ['lasagne', /lasagne/i],
    ['bacon butty', /bacon (sandwich|butty|roll)/i],
    ['chilli', /chilli con carne/i],
    ['curry', /curry/i],
    ['pad thai', /pad thai/i],
  ];
  for (const [q, re] of cases) {
    const got = top(q, 1)[0];
    assert.ok(got && re.test(got), `"${q}" → ${JSON.stringify(top(q))}`);
  }
});

test('every result matches all query words (or a synonym)', () => {
  for (const f of db.search('cheddar cheese', 20)) assert.match(`${f.name} ${f.words}`, /cheddar/i);
});

test('database is complete for headline nutrients', () => {
  const egg = db.search('boiled egg', 1)[0];
  assert.ok(egg.per100.protein! > 10 && egg.per100.protein! < 15);
  assert.ok(egg.per100.leucine! > 800);
  assert.ok(egg.servings.length > 0);
  assert.ok(db.all.length > 7000);
});
