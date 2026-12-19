/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseAnalysis, planModels, rankModels, GeminiFailure } from './gemini.ts';
import { buildDb } from '../food/db.ts';
import type { RawDb } from '../food/db.ts';
import { resolveSeen } from '../food/resolve.ts';

const db = buildDb(JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url), 'utf8')) as RawDb);

test('Gemini JSON is validated and clamped', () => {
  const a = parseAnalysis(JSON.stringify({ dish: 'Roast dinner', items: [
    { name: 'Roast chicken', search: 'chicken breast, roasted', grams: 150.4, liquid: false, confidence: 0.9, kcal: 250, protein: 45, carbs: 0, fat: 7 },
    { name: 'Gravy', search: 'gravy', grams: -5, liquid: true, confidence: 7, kcal: 20, protein: 0, carbs: 2, fat: 1 },
    { name: '', search: 'x', grams: 1 },
  ] }), 'gemini-x');
  assert.equal(a.items.length, 2);
  assert.equal(a.items[0].grams, 150);
  assert.equal(a.items[1].grams, 1);
  assert.equal(a.items[1].confidence, 1);
});

test('no food in the photo is a clear error, not an empty meal', () => {
  assert.throws(() => parseAnalysis('{"dish":"","items":[],"note":"This is a cat"}', 'm'), (e: unknown) => e instanceof GeminiFailure && e.detail.kind === 'not-food');
  assert.throws(() => parseAnalysis('not json', 'm'), GeminiFailure);
});

test('model ranking prefers the newest stable Flash and skips non-vision models', () => {
  const ranked = rankModels([
    { name: 'models/gemini-2.0-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-2.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-2.5-flash-preview-tts', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
  ]);
  assert.equal(ranked[0], 'gemini-2.5-flash');
  assert.ok(!ranked.some((m) => /tts|embedding/.test(m)));
  assert.ok(ranked.indexOf('gemini-2.5-flash-lite') < ranked.indexOf('gemini-2.5-pro'));
});

const seen = (name: string, search: string, grams: number, kcal: number, extra: Partial<{ liquid: boolean; confidence: number }> = {}) =>
  ({ name, search, grams, kcal, liquid: false, confidence: 0.85, protein: 0, carbs: 0, fat: 0, ...extra });

test('recognised items map to database foods with the photo’s grams', () => {
  const r = resolveSeen(seen('White rice', 'white rice, cooked', 200, 260), db);
  assert.match(r.food!.name, /rice/i);
  assert.equal(r.grams, 200);
  assert.ok(!r.food!.id.startsWith('ai:'));
});

test('a wildly different calorie match is skipped (cooked vs dry)', () => {
  const r = resolveSeen(seen('Rice', 'rice', 200, 260), db);
  const kcal = (r.food!.per100.energy! * 200) / 100;
  assert.ok(kcal < 260 * 2.2, `${r.food!.name} ${kcal}`);
});

test('unknown dishes fall back to Gemini’s own macro estimate, flagged', () => {
  const r = resolveSeen({ ...seen('Zxqv special', 'zxqv special', 300, 450), protein: 20, carbs: 50, fat: 18 }, db);
  assert.ok(r.food!.id.startsWith('ai:'));
  assert.equal(r.food!.per100.energy, 150);
  assert.ok(r.food!.estimated.includes('energy'));
});

test('quick mode uses Lite models first; careful mode uses full Flash', () => {
  const ranked = rankModels(['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-4-argon', 'gemini-3.1-flash-image', 'gemini-3.5-transcribe', 'gemini-flash-latest']
    .map((n) => ({ name: `models/${n}`, supportedGenerationMethods: ['generateContent'] })));
  assert.ok(!ranked.some((m) => /argon|image|transcribe/.test(m)));
  const plan = planModels(ranked);
  assert.deepEqual(plan.quick, ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash']);
  assert.deepEqual(plan.careful, ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash-lite']);
});
