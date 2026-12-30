import test from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES } from '../js/exercises.js';
import { TECHNIQUE } from '../js/technique.js';
import { figure } from '../js/figures.js';
import { MUSCLES, bodyMap, shownMuscles } from '../js/body.js';

const all = Object.values(EXERCISES);

test('у каждого упражнения есть полная карточка', () => {
  assert.deepEqual(Object.keys(TECHNIQUE).sort(), Object.keys(EXERCISES).sort());
  for (const ex of all) {
    const t = TECHNIQUE[ex.id];
    assert.ok(t.steps.length >= 3 && t.steps.length <= 4, ex.id);
    assert.ok(t.mistakes.length >= 2 && t.mistakes.length <= 3, ex.id);
    assert.ok(t.easier && t.harder, ex.id);
    assert.ok(t.easier !== ex.id && t.harder !== ex.id && t.easier !== t.harder, ex.id);
    // Короткое слово латиницей - это id, и такое упражнение должно существовать.
    for (const v of [t.easier, t.harder]) if (/^[a-z-]+$/.test(v)) assert.ok(EXERCISES[v], `${ex.id}: ${v}`);
  }
});

test('у каждого упражнения два кадра без ошибок в числах', () => {
  for (const ex of all) {
    const frames = figure(ex.id);
    assert.equal(frames.length, 2, ex.id);
    assert.notEqual(frames[0], frames[1], ex.id);
    for (const svg of frames) assert.ok(!/NaN|undefined|Infinity/.test(svg), ex.id);
  }
});

test('снаряд на рисунке соответствует упражнению', () => {
  for (const ex of all) {
    const svg = figure(ex.id).join('');
    assert.equal(svg.includes('--fig-band'), ex.kind === 'band', `${ex.id}: резинка`);
    assert.equal(svg.includes('--fig-gear)'), ex.kind === 'load', `${ex.id}: вес`);
    assert.equal(svg.includes('r="17"'), ex.mode === 'barbell', `${ex.id}: гриф`);
  }
});

test('на рисунке тела подсвечены ровно те мышцы, что в описании', () => {
  for (const m of Object.keys(MUSCLES)) assert.ok(shownMuscles.has(m), m);
  for (const ex of all) {
    const svg = bodyMap(ex);
    const lit = (look) => new Set([...svg.matchAll(new RegExp(`class="m-${look}" data-muscle="([a-z-]+)"`, 'g'))].map((x) => x[1]));
    assert.deepEqual([...lit('main')].sort(), [...ex.main].sort(), ex.id);
    assert.deepEqual([...lit('help')].sort(), [...ex.help].sort(), ex.id);
  }
});

test('упражнения от двери напоминают проверить крепёж', () => {
  for (const ex of all.filter((e) => e.needs.includes('doorAnchor'))) {
    assert.match(TECHNIQUE[ex.id].steps.join(' '), /проверь/, ex.id);
  }
});
