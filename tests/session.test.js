import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultInventory } from '../js/inventory.js';
import { buildProgram, prescription } from '../js/program.js';
import * as S from '../js/session.js';

const inventory = defaultInventory();
const T0 = new Date(2026, 0, 5, 19, 0).getTime();
const DAY = 86400000;

function person(more = {}) {
  const p = { goal: 'muscle', level: 2, days: 3, minutes: 45, limits: [], startKg: {}, history: [], nextDay: 0, active: null, ...more };
  p.program = buildProgram(p, inventory);
  return p;
}
function start(p, day = 0, now = T0) {
  S.startWorkout(p, inventory, day, now);
  S.skipGuide(p);
  return p.active;
}

test('тренировка от начала до конца попадает в историю', () => {
  const p = person();
  const a = start(p);
  let guard = 0;
  while (a.phase !== 'cooldown' && guard++ < 100) {
    if (a.phase === 'rest') S.endRest(a);
    else S.finishSet(p, T0);
  }
  S.skipGuide(p);
  assert.equal(a.phase, 'summary');
  const w = S.saveWorkout(p, T0 + 44 * 60000);
  assert.equal(w.entries.length, p.program[0].slots.length);
  assert.equal(w.minutes, 44);
  assert.equal(w.date, '2026-01-05');
  assert.equal(p.nextDay, 1);
  assert.equal(p.active, null);
});

test('отдых длится сколько положено, на другую сторону меньше', () => {
  const p = person();
  const a = start(p);
  S.finishSet(p, T0);
  assert.equal(a.phase, 'rest');
  assert.equal(a.rest.endsAt - T0, prescription('bulgarian', 'main', 'muscle').rest * 1000);
  assert.equal(a.rest.total, 60);
});

test('первая тренировка подбирает вес, и он сохраняется', () => {
  const p = person();
  const a = start(p);
  const item = a.items[0];
  const first = item.load.kg;
  S.finishSet(p, T0);
  S.rateLast(p, inventory, 'easy');
  assert.ok(item.load.kg > first);
  const found = item.load.kg;
  S.endRest(a);
  S.finishSet(p, T0);
  S.rateLast(p, inventory, 'ok');
  assert.equal(item.settled, true);
  S.endRest(a);
  S.finishSet(p, T0);
  S.rateLast(p, inventory, 'hard'); // вес уже подобран, усталость его не меняет
  assert.equal(item.load.kg, found);
  S.saveWorkout(p, T0);
  assert.equal(p.history[0].entries[0].kg, found);
  const next = S.advise(p, inventory, 'bulgarian', 'main', T0 + 2 * DAY).r;
  assert.equal(next.kg, found);
});

test('оценку можно исправить, вес пересчитывается заново', () => {
  const p = person();
  const a = start(p);
  const was = a.items[0].load.kg;
  S.finishSet(p, T0);
  S.rateLast(p, inventory, 'easy');
  S.rateLast(p, inventory, 'ok');
  assert.equal(a.items[0].load.kg, was);
});

test('отмена подхода возвращает всё как было', () => {
  const p = person();
  const a = start(p);
  const before = structuredClone(a.items[0].load);
  S.finishSet(p, T0);
  S.rateLast(p, inventory, 'easy');
  S.undoSet(a);
  assert.deepEqual(a.items[0].load, before);
  assert.equal(a.items[0].log.length, 0);
  assert.equal(a.phase, 'work');
  assert.equal(a.index, 0);
});

test('отмена последнего подхода возвращает из заминки', () => {
  const p = person();
  const a = start(p);
  while (a.phase !== 'cooldown') { if (a.phase === 'rest') S.endRest(a); else S.finishSet(p, T0); }
  S.undoSet(a);
  assert.equal(a.phase, 'work');
  assert.equal(a.index, a.items.length - 1);
});

test('пропуск: пустое упражнение не попадает в историю', () => {
  const p = person();
  const a = start(p);
  S.skipExercise(a);
  assert.equal(a.index, 1);
  S.finishSet(p, T0);
  S.saveWorkout(p, T0);
  assert.deepEqual(p.history[0].entries.map((e) => e.ex), [p.program[0].slots[1].ex]);
});

test('пустая тренировка не сохраняется и не сдвигает очередь', () => {
  const p = person();
  start(p);
  assert.equal(S.saveWorkout(p, T0), null);
  assert.equal(p.history.length, 0);
  assert.equal(p.nextDay, 0);
});

test('замена меняет и программу, и текущую тренировку', () => {
  const p = person();
  const a = start(p);
  const next = S.swapExercise(p, inventory, 0, 0, T0);
  assert.equal(p.program[0].slots[0].ex, next);
  assert.equal(a.items[0].ex, next);
  assert.notEqual(next, 'bulgarian');
});

test('известный вес берётся из анкеты, и у другого профиля его нет', () => {
  const one = person({ startKg: { bulgarian: 12.5 } });
  const two = person();
  assert.equal(start(one).items[0].load.kg, 12.5);
  assert.notEqual(start(two).items[0].load.kg, 12.5);
  S.finishSet(one, T0);
  S.saveWorkout(one, T0);
  assert.equal(two.history.length, 0);
});

test('после выполненной верхней границы вес растёт на следующей тренировке', () => {
  const p = person({ startKg: { bulgarian: 10 } });
  const a = start(p);
  for (let i = 0; i < 3; i++) {
    a.items[0].reps = 12;
    S.finishSet(p, T0);
    S.rateLast(p, inventory, 'ok');
    S.endRest(a);
  }
  S.saveWorkout(p, T0);
  const { r } = S.advise(p, inventory, 'bulgarian', 'main', T0 + 3 * DAY);
  assert.deepEqual([r.action, r.kg], ['increase', 12.5]);
});

test('тренировка переживает сохранение и восстановление', () => {
  const p = person();
  start(p);
  S.finishSet(p, T0);
  const copy = JSON.parse(JSON.stringify(p));
  assert.deepEqual(copy, p);
  S.endRest(copy.active);
  S.finishSet(copy, T0);
  assert.equal(copy.active.items[0].log.length, 2);
});
