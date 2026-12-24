import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseWorkout } from './workout.ts';

test('parts are scaled to the session length and add up exactly', () => {
  const r = parseWorkout(JSON.stringify({ title: 'BJJ class', parts: [
    { activity: 'calisthenics', minutes: 20, note: 'Warm-up' },
    { activity: 'martialPractice', minutes: 30, note: 'Drilling' },
    { activity: 'martialModerate', minutes: 25, note: '5×5 min rounds' },
  ] }), 'm', 90);
  assert.equal(r.parts.reduce((a, p) => a + p.minutes, 0), 90);
  assert.deepEqual(r.parts.map((p) => p.activity), ['calisthenics', 'martialPractice', 'martialModerate']);
  assert.equal(r.parts[0].from, 'BJJ class');
});

test('unknown activities are dropped; nothing usable is an error', () => {
  const r = parseWorkout(JSON.stringify({ title: 'Push', parts: [{ activity: 'made-up', minutes: 10, note: '' }, { activity: 'weights', minutes: 50, note: 'Bench' }] }), 'm', 60);
  assert.deepEqual(r.parts.map((p) => [p.activity, p.minutes]), [['weights', 60]]);
  assert.throws(() => parseWorkout(JSON.stringify({ title: 'x', parts: [{ activity: 'nope', minutes: 5 }] }), 'm', 30));
});
