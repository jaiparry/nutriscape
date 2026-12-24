/**
 * Turn a described workout ("bench 4×8 80 kg, squats 5×5…", "BJJ: 20 min warm-up,
 * 30 min drilling, 5×5 min rounds") into Compendium activities with minutes.
 *
 * Gemini only chooses entries from the app's verified Compendium list and splits the
 * time you trained between them. Calories are then worked out by the app from those
 * entries' published MET values, exactly as for any other session: Gemini never
 * supplies a calorie number.
 */
import { ACTIVITIES, type Session } from '../nutrition/activity.ts';
import { GeminiFailure, generateJson } from './gemini.ts';

export interface WorkoutPart extends Session { note: string }
export interface WorkoutReading { title: string; parts: WorkoutPart[]; note?: string; model: string }

const LIST = Object.entries(ACTIVITIES).map(([k, a]) => `${k}: ${a.title} (${a.met} METs)`).join('\n');

function prompt(description: string, totalMinutes: number): string {
  return `A person describes a training session they did. It lasted ${totalMinutes} minutes in total.
Split those ${totalMinutes} minutes into parts, and for each part choose the ONE activity key from this list that best matches what they were doing:
${LIST}

Rules:
- The minutes of all parts must add up to exactly ${totalMinutes}.
- Rest between sets belongs to the lifting part it sits in (the Compendium values for weights already include normal rests).
- Use sets, reps, loads, rounds and rest times to judge effort: e.g. heavy compound lifts with long rests → weightsHeavy; supersets or short rests → circuitModerate or circuitVigorous; technique and drilling → martialPractice; live sparring or rolling → martialModerate (or a boxing entry for boxing).
- If time per part isn't given, estimate it from sets, reps and rests in the description.
- "title": a short name for the whole session (e.g. "Push day", "BJJ class").
- For each part, "note": a few words saying what it covered (e.g. "Bench 4×8, OHP 3×10").
- "note" at the top level: anything you had to guess, in one short sentence, or empty.
Description: `;
}

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    note: { type: 'STRING' },
    parts: { type: 'ARRAY', items: { type: 'OBJECT', properties: { activity: { type: 'STRING' }, minutes: { type: 'NUMBER' }, note: { type: 'STRING' } }, required: ['activity', 'minutes', 'note'] } },
  },
  required: ['title', 'parts'],
};

/** Keep only known activities and scale the minutes to the total you trained (whole minutes). */
export function parseWorkout(text: string, model: string, totalMinutes: number): WorkoutReading {
  let j: { title?: string; note?: string; parts?: { activity?: string; minutes?: number; note?: string }[] };
  try { j = JSON.parse(text); } catch { throw new GeminiFailure({ kind: 'other', message: 'Gemini gave an answer that could not be read. Try again.' }); }
  const raw = (j.parts ?? []).filter((p) => p && typeof p.activity === 'string' && ACTIVITIES[p.activity] && typeof p.minutes === 'number' && p.minutes > 0);
  if (!raw.length) throw new GeminiFailure({ kind: 'other', message: 'Gemini couldn’t match that to any activity. Add a bit more detail and try again.' });
  const sum = raw.reduce((a, p) => a + p.minutes!, 0);
  // Largest-remainder rounding so the parts add up to exactly the total.
  const exact = raw.map((p) => (p.minutes! / sum) * totalMinutes);
  const mins = exact.map(Math.floor);
  let left = totalMinutes - mins.reduce((a, b) => a + b, 0);
  exact.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { mins[i]++; left--; } });
  const title = String(j.title ?? '').trim().slice(0, 40) || 'Workout';
  const parts = raw
    .map((p, i) => ({ activity: p.activity!, minutes: mins[i], note: String(p.note ?? '').trim().slice(0, 80), from: title }))
    .filter((p) => p.minutes > 0);
  return { title, parts, note: j.note ? String(j.note).trim() || undefined : undefined, model };
}

export async function analyseWorkout(key: string, description: string, totalMinutes: number): Promise<WorkoutReading> {
  const d = description.trim().slice(0, 1500);
  if (!d) throw new GeminiFailure({ kind: 'other', message: 'Describe what you did first.' });
  if (!(totalMinutes >= 5 && totalMinutes <= 600)) throw new GeminiFailure({ kind: 'other', message: 'Enter how long the session lasted, in minutes.' });
  return generateJson(key, [{ text: prompt(d, totalMinutes) + JSON.stringify(d) }], false, 'Gemini declined to answer that.', SCHEMA,
    (text, model) => parseWorkout(text, model, totalMinutes));
}
