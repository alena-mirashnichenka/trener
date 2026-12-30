// Ход тренировки. Здесь только данные и правила, без экранов.
//
// active = {
//   day, startedAt, phase: 'warmup' | 'work' | 'rest' | 'cooldown' | 'summary',
//   index,                     какое упражнение сейчас или следующее
//   items: [{ ex, role, sets, load, reps, target, reason, first, settled, tempo, log }],
//   last: { item } | null      последний записанный подход, его можно оценить или отменить
//   rest: { endsAt, total }, guide: { i, endsAt }
// }
import { EXERCISES, WARMUP, COOLDOWN, adapt } from './exercises.js';
import { recommend, calibrate } from './progression.js';
import { prescription, alternatives } from './program.js';

export const isoDay = (ms) => {
  const d = new Date(ms);
  const two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

/** История одного упражнения в виде, понятном советчику. */
export function exerciseHistory(profile, exId) {
  return profile.history.flatMap((w) =>
    w.entries.filter((e) => e.ex === exId).map((e) => ({ date: w.date, ...e })));
}

export function advise(profile, inventory, exId, role, now) {
  const ex = prescription(exId, role, profile.goal);
  const history = exerciseHistory(profile, exId);
  const known = profile.startKg?.[exId];
  const r = recommend({
    exercise: ex, inventory, history, today: isoDay(now), bodyKg: profile.bodyKg,
    startKg: known ?? ex.start?.[profile.level - 1],
  });
  if (history.length === 0 && ex.kind === 'load' && known == null) {
    r.reason = 'Первый раз: начнём осторожно. После подхода отметь, легко или тяжело, и вес подстроится.';
  }
  return { ex, r, first: history.length === 0 };
}

function makeItem(profile, inventory, slot, now) {
  const { r, first } = advise(profile, inventory, slot.ex, slot.role, now);
  const load = r.band !== undefined ? { band: r.band } : r.kg !== undefined ? { kg: r.kg } : {};
  return {
    ex: slot.ex, role: slot.role, sets: slot.sets, load, reps: r.reps[0], target: r.reps,
    reason: r.reason, action: r.action, first, settled: false, tempo: Boolean(r.tempo), log: [],
  };
}

export function startWorkout(profile, inventory, day, now) {
  profile.active = {
    day, startedAt: now, touchedAt: now, phase: 'warmup', index: 0, last: null, rest: null,
    guide: { i: 0, endsAt: null },
    items: profile.program[day].slots.map((s) => makeItem(profile, inventory, s, now)),
  };
}

export const guideList = (profile) =>
  adapt(profile.active.phase === 'cooldown' ? COOLDOWN : WARMUP, profile.limits);

export function startGuide(profile, now) {
  const { guide } = profile.active;
  guide.endsAt = now + guideList(profile)[guide.i].sec * 1000;
}

export function nextGuide(profile, now) {
  const a = profile.active;
  a.guide.i++;
  if (a.guide.i < guideList(profile).length) {
    a.guide.endsAt = now + guideList(profile)[a.guide.i].sec * 1000;
  } else {
    skipGuide(profile);
  }
}

export function skipGuide(profile) {
  const a = profile.active;
  a.phase = a.phase === 'cooldown' ? 'summary' : 'work';
  a.guide = null;
}

export const currentItem = (a) => a.items[a.index];

// Следующее упражнение, в котором ещё есть что делать.
function advance(a) {
  while (a.index < a.items.length && a.items[a.index].log.length >= a.items[a.index].sets) a.index++;
}

function toCooldown(a) {
  a.phase = 'cooldown';
  a.rest = null;
  a.guide = { i: 0, endsAt: null };
}

/** Кнопка «Готово»: записываем подход и включаем отдых. */
export function finishSet(profile, now) {
  const a = profile.active;
  const item = currentItem(a);
  a.touchedAt = now;
  item.log.push({ ...item.load, reps: item.reps, effort: null, settled: item.settled });
  a.last = { item: a.index };
  advance(a);
  if (a.index >= a.items.length) {
    toCooldown(a);
    return;
  }
  const { rest } = prescription(item.ex, item.role, profile.goal);
  a.phase = 'rest';
  a.rest = { endsAt: now + rest * 1000, total: rest };
}

export function endRest(a) {
  a.phase = 'work';
  a.rest = null;
}

/** Оценка последнего подхода. На первой тренировке по ней подбирается вес. */
export function rateLast(profile, inventory, effort) {
  const a = profile.active;
  if (!a.last) return null;
  const item = a.items[a.last.item];
  const set = item.log.at(-1);
  set.effort = effort;
  const ex = prescription(item.ex, item.role, profile.goal);
  if (!item.first || set.settled || ex.kind === 'body') return null;
  const { settled, effort: _, reps, ...load } = set;
  const r = calibrate({ exercise: ex, inventory, load, reps, effort });
  item.load = r.load;
  item.settled = r.done;
  item.reason = r.reason;
  item.reps = r.done ? reps : ex.repMin;
  return r.reason;
}

/** Отменить последний подход, если «Готово» нажали случайно. */
export function undoSet(a) {
  if (!a.last) return;
  const item = a.items[a.last.item];
  const { settled, effort, reps, ...load } = item.log.pop();
  Object.assign(item, { load, reps, settled });
  a.index = a.last.item;
  a.last = null;
  a.phase = 'work';
  a.rest = null;
  a.guide = null;
}

export function skipExercise(a) {
  currentItem(a).sets = currentItem(a).log.length;
  a.last = null;
  advance(a);
  if (a.index >= a.items.length) toCooldown(a);
}

/** Замена на похожее в одно нажатие. Возвращает id нового упражнения или null. */
export function swapExercise(profile, inventory, dayIndex, slotIndex, now) {
  const slot = profile.program[dayIndex].slots[slotIndex];
  const [next] = alternatives(slot.ex, profile.program[dayIndex], inventory, profile.limits);
  if (!next) return null;
  slot.ex = next;
  const a = profile.active;
  if (a?.day === dayIndex && a.items[slotIndex]?.log.length === 0) {
    a.items[slotIndex] = makeItem(profile, inventory, slot, now);
  }
  return next;
}

// Рабочий вес тренировки: на первой он подобран, дальше - тот, с которым сделано больше подходов.
function workingLoad(item) {
  if (item.first) return item.load;
  const count = new Map();
  for (const { kg, band } of item.log) {
    const key = JSON.stringify({ kg, band });
    count.set(key, (count.get(key) ?? 0) + 1);
  }
  return JSON.parse([...count].reduce((best, c) => (c[1] >= best[1] ? c : best))[0]);
}

export const doneSets = (a) => a.items.reduce((s, i) => s + i.log.length, 0);

/** Записывает тренировку в историю. Пустую не записываем. */
export function saveWorkout(profile, now) {
  const a = profile.active;
  profile.active = null;
  if (!a || doneSets(a) === 0) return null;
  const workout = {
    id: a.startedAt,
    date: isoDay(a.startedAt),
    day: profile.program[a.day]?.name ?? '',
    minutes: Math.max(1, Math.round((now - a.startedAt) / 60000)),
    entries: a.items.filter((i) => i.log.length).map((i) => ({
      ex: i.ex, ...workingLoad(i), ...(i.tempo && { tempo: true }),
      sets: i.log.map(({ settled, ...s }) => s),
    })),
  };
  profile.history.push(workout);
  profile.nextDay = (a.day + 1) % profile.program.length;
  return workout;
}

export const exerciseName = (id) => EXERCISES[id]?.name ?? 'Упражнение';
