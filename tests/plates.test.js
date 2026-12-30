import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultInventory } from '../js/inventory.js';
import {
  listWeights, maxWeight, solve, emptyRack, isRackPossible,
  weightAbove, weightBelow, weightAtMost,
} from '../js/plates.js';

const withShort = (maxPerSide, barKg = 0) => {
  const inv = defaultInventory();
  inv.shortBars.forEach((b) => { b.maxPerSide = maxPerSide; b.kg = barKg; });
  return inv;
};
const sum = (a) => a.reduce((x, y) => x + y, 0);
const barKg = (inv, key) => (key === 'long' ? inv.longBar.kg : inv.shortBars[key === 'short0' ? 0 : 1].kg);

test('максимум на грифе 65 кг', () => {
  assert.equal(maxWeight('barbell', defaultInventory()), 65);
});

test('две гантели: 27,5 кг, если влезает 4 блина на сторону', () => {
  assert.equal(maxWeight('pair', withShort(4)), 27.5);
});

test('две гантели: 25 кг, если влезает 3 блина на сторону', () => {
  assert.equal(maxWeight('pair', withShort(3)), 25);
});

test('две гантели по 20 кг: одна 2 × 10, вторая 4 × 5', () => {
  const { rack } = solve('pair', defaultInventory(), 20);
  assert.deepEqual([rack.short0, rack.short1].sort((a, b) => a.length - b.length), [[10], [5, 5]]);
});

test('вес короткого грифа прибавляется', () => {
  assert.equal(maxWeight('pair', withShort(4, 1)), 28.5);
  assert.equal(listWeights('single', withShort(3, 1.5))[0], 1.5);
});

test('список весов совпадает с независимым полным перебором', () => {
  // Считаем иначе, чем в приложении: простыми вложенными циклами.
  const sides = [];
  for (let a = 0; a <= 1; a++) for (let b = 0; b <= 2; b++)
    for (let c = 0; c <= 2; c++) for (let d = 0; d <= 3; d++) sides.push([a, b, c, d]);
  const w = ([a, b, c, d]) => 2 * (10 * a + 5 * b + 2.5 * c + 1.25 * d);
  const n = (v) => sum(v);
  const uniq = (list) => [...new Set(list)].sort((x, y) => x - y);

  assert.deepEqual(listWeights('barbell', defaultInventory()), uniq(sides.map((s) => 7.5 + w(s))));
  for (const max of [2, 3, 4]) {
    const fit = sides.filter((s) => n(s) <= max);
    assert.deepEqual(listWeights('single', withShort(max)), uniq(fit.map(w)));
    const pairs = [];
    for (const x of fit) for (const y of fit) {
      const ok = x[0] + y[0] <= 1 && x[1] + y[1] <= 2 && x[2] + y[2] <= 2 && x[3] + y[3] <= 3;
      if (ok && w(x) === w(y)) pairs.push(w(x));
    }
    assert.deepEqual(listWeights('pair', withShort(max)), uniq(pairs));
  }
});

test('любой переход между любыми весами даёт правильный и возможный набор', () => {
  for (const inv of [withShort(3), withShort(4, 0.75)]) {
    const all = ['barbell', 'single', 'pair'].flatMap((m) => listWeights(m, inv).map((kg) => [m, kg]));
    for (const [m1, kg1] of all) {
      const first = solve(m1, inv, kg1).rack;
      for (const [m2, kg2] of all) {
        const s = solve(m2, inv, kg2, first);
        assert.ok(isRackPossible(s.rack, inv), `${m1} ${kg1} -> ${m2} ${kg2}`);
        assert.equal(s.bars.length, m2 === 'pair' ? 2 : 1);
        for (const key of s.bars) {
          assert.equal(barKg(inv, key) + 2 * sum(s.rack[key]), kg2);
        }
      }
    }
  }
});

test('вес, который не собрать, не предлагается', () => {
  const inv = defaultInventory();
  assert.equal(solve('barbell', inv, 21), null);
  assert.equal(solve('pair', inv, 27.5), null);
  assert.equal(weightAtMost('barbell', inv, 21), 20);
  assert.equal(weightAbove('barbell', inv, 20), 22.5);
  assert.equal(weightBelow('barbell', inv, 20), 17.5);
  assert.equal(weightAbove('barbell', inv, 65), null);
  assert.equal(weightBelow('barbell', inv, 7.5), null);
});

test('лишнего не перевешиваем', () => {
  const inv = defaultInventory();
  const rack = { ...emptyRack(), short0: [5] };
  const s = solve('single', inv, 15, rack);
  assert.deepEqual(s.rack.short0, [5, 2.5]);
  assert.equal(s.moves, 2);
  assert.deepEqual(s.changes, [{ bar: 'short0', remove: [], add: [2.5] }]);
  // Тот же вес ещё раз: ничего делать не нужно.
  assert.equal(solve('single', inv, 15, s.rack).moves, 0);
});

test('одна гантель: вес меняем на той же, а готовую вторую просто берём', () => {
  const inv = defaultInventory();
  const rack = { ...emptyRack(), short0: [2.5, 1.25] };
  assert.deepEqual(solve('single', inv, 10, rack).bars, ['short0']);
  const ready = solve('single', inv, 10, { ...rack, short1: [5] });
  assert.deepEqual([ready.bars, ready.moves], [['short1'], 0]);
});

test('с ненужного грифа снимаем только то, чего не хватает', () => {
  const inv = defaultInventory();
  const rack = { ...emptyRack(), long: [10, 1.25] };
  assert.deepEqual(solve('single', inv, 10, rack).rack.long, [10, 1.25]);
  const heavy = solve('single', inv, 40, rack);
  assert.deepEqual(heavy.rack.long, []);
});

test('невозможное старое состояние (инвентарь изменили) не ломает расчёт', () => {
  const inv = defaultInventory();
  inv.plates = [{ kg: 5, count: 2 }];
  const s = solve('single', inv, 10, { long: [10, 10], short0: [], short1: [] });
  assert.deepEqual(s.rack, { long: [], short0: [5], short1: [] });
});

test('без блинов остаются пустые грифы', () => {
  const inv = defaultInventory();
  inv.plates = [];
  assert.deepEqual(listWeights('barbell', inv), [7.5]);
  assert.deepEqual(listWeights('pair', inv), [0]);
});
