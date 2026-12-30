import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultInventory } from '../js/inventory.js';
import { EXERCISES, WARMUP, COOLDOWN, adapt } from '../js/exercises.js';
import { listWeights } from '../js/plates.js';
import { recommend } from '../js/progression.js';
import {
  buildProgram, isAvailable, alternatives, repairProgram, dayMinutes, prescription, isSimilar, GUIDE_SECONDS,
} from '../js/program.js';

const inventory = defaultInventory();
const profile = (more) => ({ goal: 'muscle', level: 2, days: 3, minutes: 45, limits: [], ...more });
const MUSCLES = ['chest', 'front-delts', 'side-delts', 'rear-delts', 'triceps', 'biceps', 'forearms', 'lats',
  'upper-back', 'traps', 'lower-back', 'abs', 'obliques', 'glutes', 'abductors', 'quads', 'hamstrings', 'adductors', 'calves'];

test('база заполнена правильно', () => {
  for (const ex of Object.values(EXERCISES)) {
    assert.ok(ex.name && ex.cue, ex.id);
    assert.ok(ex.main.length, ex.id);
    for (const mus of [...ex.main, ...ex.help]) assert.ok(MUSCLES.includes(mus), `${ex.id}: ${mus}`);
    assert.ok(!ex.main.some((mus) => ex.help.includes(mus)), ex.id);
    for (const need of ex.needs) for (const n of need.split('|')) assert.ok(n in inventory, `${ex.id}: ${n}`);
    if (ex.kind === 'load') {
      assert.equal(ex.start.length, 3);
      for (const kg of ex.start) assert.ok(listWeights(ex.mode, inventory).includes(kg), `${ex.id}: ${kg}`);
    }
  }
});

test('программа для 3 дней по 45 минут: 5-6 упражнений и болгарский выпад', () => {
  const p = buildProgram(profile(), inventory);
  assert.equal(p.length, 3);
  for (const d of p) assert.ok(d.slots.length >= 5 && d.slots.length <= 6, `${d.name}: ${d.slots.length}`);
  assert.equal(p[0].slots[0].ex, 'bulgarian');
});

test('любая анкета: только доступные упражнения, без повторов в дне, в пределах времени', () => {
  const kits = [
    inventory,
    { ...inventory, doorAnchor: true },
    { ...inventory, chair: false, sofa: false, step: false },
    { ...inventory, hasLongBands: false, hasShortBands: false },
    { ...inventory, plates: inventory.plates.map((p) => ({ ...p, count: 0 })) },
  ];
  for (const kit of kits) for (const goal of ['muscle', 'strength', 'fatloss', 'health'])
    for (const level of [1, 2, 3]) for (const days of [2, 3, 4]) for (const minutes of [30, 45, 60])
      for (const limits of [[], ['back'], ['knee'], ['shoulder'], ['back', 'knee', 'shoulder']]) {
        const pr = profile({ goal, level, days, minutes, limits });
        const program = buildProgram(pr, kit);
        const label = JSON.stringify({ goal, level, days, minutes, limits });
        assert.equal(program.length, days);
        for (const day of program) {
          assert.ok(day.slots.length >= 2, label + day.name + day.slots.length);
          assert.equal(new Set(day.slots.map((s) => s.ex)).size, day.slots.length, label);
          for (const s of day.slots) assert.ok(isAvailable(EXERCISES[s.ex], kit, limits), `${label} ${s.ex}`);
          assert.ok(dayMinutes(day, goal) <= minutes + 5, `${label} ${day.name}: ${dayMinutes(day, goal)} мин`);
        }
      }
});

test('ограничения убирают рискованные упражнения', () => {
  const ids = buildProgram(profile({ limits: ['back'] }), inventory).flatMap((d) => d.slots.map((s) => s.ex));
  assert.ok(!ids.includes('rdl-bar') && !ids.includes('row-bar'));
});

test('замена: похожее, доступное и не повторяет день', () => {
  const p = buildProgram(profile(), inventory);
  for (const day of p) for (const s of day.slots) {
    for (const id of alternatives(s.ex, day, inventory, [])) {
      assert.ok(isSimilar(EXERCISES[id].group, EXERCISES[s.ex].group));
      assert.ok(!day.slots.some((o) => o.ex === id));
    }
  }
  assert.ok(alternatives('bulgarian', p[0], inventory, []).length >= 3);
});

test('каждое упражнение программы можно заменить', () => {
  for (const day of buildProgram(profile(), inventory)) {
    for (const s of day.slots) assert.ok(alternatives(s.ex, day, inventory, []).length > 0, s.ex);
  }
});

test('убрали резинки: программа чинится сама', () => {
  const pr = profile();
  pr.program = buildProgram(pr, inventory);
  const kit = { ...inventory, hasLongBands: false, hasShortBands: false };
  repairProgram(pr, kit);
  for (const d of pr.program) for (const s of d.slots) assert.ok(isAvailable(EXERCISES[s.ex], kit));
});

test('начальный вес каждого упражнения можно собрать', () => {
  for (const day of buildProgram(profile({ level: 1 }), inventory)) for (const s of day.slots) {
    const ex = prescription(s.ex, s.role, 'muscle');
    if (ex.kind !== 'load') continue;
    const r = recommend({ exercise: ex, inventory, startKg: ex.start[0] });
    assert.ok(listWeights(ex.mode, inventory).includes(r.kg));
  }
});

test('разминка и заминка укладываются в отведённое время и щадят колени', () => {
  const total = [...WARMUP, ...COOLDOWN].reduce((s, i) => s + i.sec, 0);
  assert.ok(Math.abs(total - GUIDE_SECONDS) <= 20, String(total));
  assert.ok(!adapt(WARMUP, ['knee']).some((i) => /Присед/.test(i.name)));
});
