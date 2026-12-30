import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultInventory } from '../js/inventory.js';
import { listWeights, solve } from '../js/plates.js';
import { recommend, calibrate, repsNeeded, plural } from '../js/progression.js';

const inventory = defaultInventory();
const row = { kind: 'load', mode: 'barbell', repMin: 8, repMax: 12 };
const press = { kind: 'load', mode: 'pair', repMin: 8, repMax: 12 };
const lunge = { kind: 'load', mode: 'single', repMin: 8, repMax: 12, bodyShare: 0.8 };
const pull = { kind: 'band', bandSet: 'longBands', repMin: 10, repMax: 15 };
const pushup = { kind: 'body', repMin: 6, repMax: 12 };

const session = (date, load, reps, effort = 'ok') =>
  ({ date, ...load, sets: reps.map((r) => ({ reps: r, effort })) });
const ask = (exercise, history, extra = {}) =>
  recommend({ exercise, inventory, history, today: '2026-01-08', ...extra });

test('сначала растут повторы', () => {
  const r = ask(row, [session('2026-01-05', { kg: 30 }, [10, 9, 9])]);
  assert.equal(r.action, 'reps');
  assert.equal(r.kg, 30);
  assert.deepEqual(r.reps, [10, 12]);
});

test('на верхней границе вес растёт на минимальный шаг', () => {
  const r = ask(row, [session('2026-01-05', { kg: 30 }, [12, 12, 12])]);
  assert.equal(r.action, 'increase');
  assert.equal(r.kg, 32.5);
  assert.deepEqual(r.reps, [8, 12]);
});

test('один слабый подход: вес не растёт', () => {
  assert.equal(ask(row, [session('2026-01-05', { kg: 30 }, [12, 12, 11])]).action, 'reps');
});

test('верхняя граница далась тяжело: сначала закрепляем', () => {
  const r = ask(row, [session('2026-01-05', { kg: 30 }, [12, 12, 12], 'hard')]);
  assert.equal(r.action, 'confirm');
  assert.equal(r.kg, 30);
});

test('слишком большой шаг: больше повторов, затем медленный темп, затем вес', () => {
  assert.ok(repsNeeded(7.5, 10, 8) > 12);
  let r = ask(press, [session('2026-01-05', { kg: 7.5 }, [12, 12, 12])]);
  assert.equal(r.action, 'more-reps');
  assert.equal(r.kg, 7.5);
  assert.match(r.reason, /10 кг/);
  r = ask(press, [session('2026-01-05', { kg: 7.5 }, [20, 20, 20])]);
  assert.equal(r.action, 'tempo');
  r = ask(press, [session('2026-01-05', { kg: 7.5, tempo: true }, [12, 12, 12])]);
  assert.equal(r.action, 'increase');
  assert.equal(r.kg, 10);
});

test('в выпаде учитывается вес тела: 10 -> 12,5 кг это небольшой шаг', () => {
  const r = ask(lunge, [session('2026-01-05', { kg: 10 }, [12, 12, 12])], { bodyKg: 60 });
  assert.equal(r.action, 'increase');
  assert.equal(r.kg, 12.5);
});

test('неудача один раз: повторяем, два раза подряд: снижаем', () => {
  const a = session('2026-01-02', { kg: 30 }, [8, 7, 6]);
  const b = session('2026-01-05', { kg: 30 }, [8, 7, 7]);
  assert.equal(ask(row, [b]).action, 'repeat');
  const r = ask(row, [a, b]);
  assert.equal(r.action, 'drop');
  assert.equal(r.kg, 25);
});

test('неудачи с разными весами не складываются', () => {
  const r = ask(row, [session('2026-01-02', { kg: 32.5 }, [6]), session('2026-01-05', { kg: 30 }, [7])]);
  assert.equal(r.action, 'repeat');
});

test('легче некуда: предлагаем более лёгкий вариант', () => {
  const h = ['2026-01-02', '2026-01-05'].map((d) => session(d, { kg: 7.5 }, [5, 5]));
  assert.equal(ask(row, h).action, 'easier');
});

test('после перерыва вес ниже', () => {
  const h = [session('2026-01-05', { kg: 30 }, [12, 12, 12])];
  assert.equal(ask(row, h, { today: '2026-01-15' }).action, 'increase'); // ровно 10 дней
  assert.deepEqual([ask(row, h, { today: '2026-01-16' })].map((r) => [r.action, r.kg]), [['return', 25]]);
  assert.equal(ask(row, h, { today: '2026-03-01' }).kg, 22.5);
});

test('максимум блинов: дальше растут повторы', () => {
  const r = ask(row, [session('2026-01-05', { kg: 65 }, [12, 12])]);
  assert.equal(r.action, 'more-reps');
  assert.equal(r.kg, 65);
});

test('резинки: повторы, затем следующий цвет, без килограммов', () => {
  assert.equal(ask(pull, [session('2026-01-05', { band: 'long-1' }, [12, 12])]).action, 'reps');
  const r = ask(pull, [session('2026-01-05', { band: 'long-1' }, [15, 15])]);
  assert.equal(r.band, 'long-2');
  assert.equal(r.kg, undefined);
  assert.match(r.reason, /Красная/);
});

test('тугая резинка не пошла: возвращаемся и набираем больше повторов', () => {
  const h = [
    session('2026-01-01', { band: 'long-2' }, [6, 5]),
    session('2026-01-03', { band: 'long-2' }, [7, 6]),
  ];
  assert.equal(ask(pull, h).band, 'long-1');
  h.push(session('2026-01-05', { band: 'long-1' }, [15, 15]));
  const r = ask(pull, h);
  assert.equal(r.action, 'more-reps');
  assert.deepEqual(r.reps, [16, 20]);
});

test('без отягощения: повторы, затем вариант сложнее', () => {
  assert.equal(ask(pushup, [session('2026-01-05', {}, [12, 12])]).action, 'more-reps');
  assert.equal(ask(pushup, [session('2026-01-05', {}, [20, 20])]).action, 'harder');
});

test('первый раз: известный вес или самый лёгкий', () => {
  assert.equal(ask(lunge, [], { startKg: 10 }).kg, 10);
  assert.equal(ask(lunge, [], { startKg: 11 }).kg, 10);
  assert.equal(ask(row, []).kg, 7.5);
});

test('подбор веса на первой тренировке', () => {
  const c = (effort, reps = 10, kg = 10) => {
    const r = calibrate({ exercise: press, inventory, load: { kg }, reps, effort });
    return { kg: r.load.kg, done: r.done };
  };
  assert.deepEqual([c('easy').kg, c('easy').done], [12.5, false]);
  assert.deepEqual([c('ok').kg, c('ok').done], [10, true]);
  assert.deepEqual([c('hard').kg, c('hard').done], [7.5, true]);
  assert.equal(c('ok', 5).kg, 7.5);
  assert.equal(c('easy', 10, 25).kg, 25);
  const b = (effort, band) => calibrate({ exercise: pull, inventory, load: { band }, reps: 12, effort }).load.band;
  assert.equal(b('easy', 'long-1'), 'long-2');
  assert.equal(b('hard', 'long-2'), 'long-1');
  assert.equal(b('hard', 'long-1'), 'long-1');
});

test('пробные подходы с другим весом не считаются', () => {
  const s = { date: '2026-01-05', kg: 30, sets: [{ kg: 20, reps: 5 }, { kg: 30, reps: 12 }, { kg: 30, reps: 12 }] };
  assert.equal(ask(row, [s]).action, 'increase');
  const none = { date: '2026-01-05', kg: 32.5, sets: [{ kg: 30, reps: 12 }] };
  assert.deepEqual([ask(row, [none])].map((r) => [r.action, r.kg]), [['start', 32.5]]);
});

test('планка считается в секундах', () => {
  const plank = { kind: 'body', unit: 'sec', repMin: 20, repMax: 60 };
  const r = ask(plank, [session('2026-01-05', {}, [30, 30])]);
  assert.deepEqual(r.reps, [35, 60]);
  assert.match(r.reason, /35 секунд/);
  assert.equal(ask(plank, [session('2026-01-05', {}, [60, 60])]).action, 'harder');
});

test('инвентарь уменьшился: берём ближайший собираемый вес', () => {
  const small = defaultInventory();
  small.plates = small.plates.filter((p) => p.kg !== 1.25);
  const r = recommend({
    exercise: row, inventory: small, today: '2026-01-08',
    history: [session('2026-01-05', { kg: 30 }, [12])],
  });
  assert.equal(r.action, 'adjust');
  assert.ok(solve('barbell', small, r.kg));
});

test('любой совет можно собрать, и у него есть причина', () => {
  for (const ex of [row, press, lunge, { ...press, mode: 'single' }]) {
    for (const kg of listWeights(ex.mode, inventory)) {
      for (const reps of [3, 8, 11, 12, 15, 20, 25]) {
        for (const effort of ['easy', 'ok', 'hard']) {
          for (const today of ['2026-01-08', '2026-01-20', '2026-06-01']) {
            const s = session('2026-01-05', { kg }, [reps, reps], effort);
            for (const h of [[s], [{ ...s, date: '2026-01-02' }, s]]) {
              const r = ask(ex, h, { today });
              assert.ok(solve(ex.mode, inventory, r.kg), `${ex.mode} ${kg} -> ${r.kg}`);
              assert.ok(r.reason.length > 10);
              assert.ok(r.reps[0] <= r.reps[1], JSON.stringify(r));
            }
          }
        }
      }
    }
  }
});

test('склонения', () => {
  const f = (n) => plural(n, 'повтор', 'повтора', 'повторов');
  assert.deepEqual([1, 2, 5, 11, 12, 21, 22].map(f),
    ['повтор', 'повтора', 'повторов', 'повторов', 'повторов', 'повтор', 'повтора']);
});
