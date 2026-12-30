import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultInventory } from '../js/inventory.js';
import { buildProgram, isAvailable } from '../js/program.js';
import { EXERCISES } from '../js/exercises.js';
import { newProfileParts, upgrade, VERSION } from '../js/store.js';
import * as C from '../js/schedule.js';
import * as P from '../js/progress.js';
import { makeBackup, readBackup } from '../js/backup.js';
import { niceTicks, lineChart } from '../js/chart.js';

const inventory = defaultInventory();
const at = (...a) => new Date(...a).getTime();

function person(id, name, more = {}) {
  const p = { id, name, createdAt: 1, goal: 'muscle', level: 2, days: 3, minutes: 45, limits: [], startKg: {}, ...newProfileParts(), ...more };
  p.program = buildProgram(p, inventory);
  return p;
}
const workout = (id, ex, load, reps) => ({
  id, date: '2026-01-05', day: 'A', minutes: 40, entries: [{ ex, ...load, sets: reps.map((r) => ({ ...load, reps: r, effort: 'ok' })) }],
});

// --- Расписание
const three = { slots: [1, 3, 5].map((day) => ({ day, time: '19:00' })) };

test('ближайшая тренировка: сегодня, если время не прошло, иначе следующая', () => {
  const [s] = C.seriesOf(three);
  assert.equal(C.nextDate(s, at(2026, 0, 5, 18, 59)).getTime(), at(2026, 0, 5, 19)); // понедельник
  assert.equal(C.nextDate(s, at(2026, 0, 5, 19)).getTime(), at(2026, 0, 7, 19));
  assert.equal(C.nextDate(s, at(2026, 0, 9, 20)).getTime(), at(2026, 0, 12, 19));
  assert.equal(C.nextDate({ days: [7], time: '10:00' }, at(2026, 0, 11, 11)).getTime(), at(2026, 0, 18, 10));
});

test('ссылка: первая дата попадает на выбранный день, время местное, повтор по дням', () => {
  for (let day = 0; day < 370; day++) {
    const now = at(2026, 0, 1 + day, 12);
    const url = new URL(C.googleUrl(C.seriesOf(three)[0], { minutes: 45, now, zone: 'Europe/Berlin' }));
    const q = url.searchParams;
    assert.equal(url.origin + url.pathname, 'https://calendar.google.com/calendar/render');
    const [, y, m, d, time] = q.get('dates').match(/^(\d{4})(\d\d)(\d\d)T(\d{6})\/\d{8}T194500$/);
    assert.equal(time, '190000');
    assert.ok([1, 3, 5].includes(new Date(+y, m - 1, +d).getDay()));
    assert.equal(q.get('recur'), 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR');
    assert.equal(q.get('ctz'), 'Europe/Berlin');
  }
});

test('тренировка через полночь заканчивается на следующий день', () => {
  const url = new URL(C.googleUrl({ days: [1], time: '23:30' }, { minutes: 60, now: at(2026, 0, 5, 9), zone: 'UTC' }));
  assert.equal(url.searchParams.get('dates'), '20260105T233000/20260106T003000');
});

test('разное время превращается в отдельные серии', () => {
  const s = C.seriesOf({ slots: [{ day: 6, time: '10:00' }, { day: 3, time: '19:00' }, { day: 1, time: '19:00' }] });
  assert.deepEqual(s.map(C.seriesText), ['пн, ср в 19:00', 'сб в 10:00']);
  assert.deepEqual(C.parseKey(s[0].key), s[0]);
});

test('календарь не предлагает добавить второй раз и просит удалить старое', () => {
  const p = person('p1', 'Аня', { schedule: three });
  const [{ key }] = C.seriesOf(three);
  assert.equal(C.calendarPlan(p).add.length, 1);
  C.mark(p, key, 'opened');
  assert.equal(C.calendarPlan(p).ask.length, 1);
  assert.equal(C.calendarPlan(p).add.length, 0);
  C.mark(p, key, 'added');
  assert.deepEqual([C.calendarPlan(p).ask.length, C.calendarPlan(p).add.length, C.calendarPlan(p).done.length], [0, 0, 1]);
  p.schedule = { slots: [{ day: 2, time: '08:00' }] };
  assert.equal(C.calendarPlan(p).stale[0].key, key);
  C.mark(p, key, null);
  assert.deepEqual([C.calendarPlan(p).stale.length, C.calendarPlan(p).add.length], [0, 1]);
  p.schedule = three; // вернули старые дни: их снова можно добавить
  assert.equal(C.calendarPlan(p).add[0].key, key);
});

// --- Прогресс
test('на графике только то, что реально сделано', () => {
  const p = person('p1', 'Аня');
  p.history = [workout(1, 'curl', { kg: 5 }, [12, 10, 9])];
  p.history.push({ ...workout(2, 'curl', { kg: 5 }, [8]), entries: [{ ex: 'curl', kg: 10, sets: [{ kg: 5, reps: 12 }, { kg: 7.5, reps: 10 }] }] });
  const [a, b] = P.exercisePoints(p, 'curl');
  assert.deepEqual([a.kg, a.average], [5, 10.3]);
  assert.deepEqual([b.kg, b.average], [7.5, 10]); // 10 кг подобрали, но не поднимали
});

test('неделя начинается в понедельник', () => {
  const p = person('p1', 'Аня');
  p.history = ['2026-01-04', '2026-01-05', '2026-01-11'].map((date) => ({ date }));
  assert.equal(P.thisWeek(p, at(2026, 0, 11, 20)), 2);
  assert.equal(P.thisWeek(p, at(2026, 0, 12, 8)), 0);
});

test('замеры: запятая, границы, исправление за тот же день, вес идёт в советы', () => {
  assert.deepEqual(P.parseMeasures({ weight: '61,46', waist: ' ' }), { values: { weight: 61.5 } });
  assert.match(P.parseMeasures({ weight: '615' }).error, /Вес/);
  assert.match(P.parseMeasures({ waist: 'abc' }).error, /Талия/);
  assert.ok(P.parseMeasures({}).error);
  const p = person('p1', 'Аня');
  P.addMeasures(p, '2026-01-10', { weight: 61 });
  P.addMeasures(p, '2026-01-01', { weight: 62, waist: 70 });
  P.addMeasures(p, '2026-01-10', { weight: 60.5 });
  assert.equal(p.measures.length, 2);
  assert.equal(p.bodyKg, 60.5);
  P.removeMeasure(p, '2026-01-10', 'weight');
  assert.equal(p.bodyKg, 62);
  assert.equal(p.measures.length, 1);
  P.removeMeasure(p, '2026-01-01', 'weight');
  assert.equal(p.bodyKg, undefined);
  assert.deepEqual(p.measures, [{ date: '2026-01-01', waist: 70 }]);
});

test('деления графика круглые и охватывают все значения', () => {
  for (const [lo, hi] of [[5, 5], [0, 0], [10, 12.5], [60.4, 61.1], [8, 12.3], [2.5, 65], [0.1, 0.2], [100, 101]]) {
    const t = niceTicks(lo, hi);
    assert.ok(t.length >= 2 && t.length <= 4, `${lo}-${hi}: ${t}`);
    assert.ok(t[0] <= lo && t.at(-1) >= hi, `${lo}-${hi}: ${t}`);
  }
  const svg = lineChart({ title: 'Вес', points: [{ t: 1, v: 5, text: '5' }, { t: 1, v: 5, text: '<b>' }] });
  assert.ok(!/NaN|undefined|<b>/.test(svg));
});

// --- Резервная копия
function home() {
  const s = upgrade(null);
  const one = person('p1', 'Аня', { schedule: three, calendar: [{ key: '135@19:00', state: 'added' }], startKg: { curl: 5 }, nextDay: 2 });
  one.history = [workout(1000, 'curl', { kg: 5 }, [12, 10]), workout(2000, 'curl-band', { band: 'long-1' }, [15])];
  P.addMeasures(one, '2026-01-10', { weight: 61 });
  const two = person('p2', 'Игорь', { days: 4, level: 1 });
  two.history = [{ ...workout(3000, 'pushup', {}, [9]), day: two.program[0].name }];
  s.profiles = [one, two];
  s.current = 'p2';
  s.inventory.plates[0].count = 4;
  s.inventory.doorAnchor = true;
  s.rack = { long: [10], short0: [], short1: [] };
  s.backup = { at: 5, workouts: 3 };
  return s;
}

test('копия возвращает все данные без потерь', () => {
  const before = home();
  const { state, savedAt } = readBackup(makeBackup(before, 5));
  assert.equal(savedAt, 5);
  assert.deepEqual(state, before);
});

test('копия старой версии читается, более новой нет', () => {
  const file = JSON.parse(makeBackup(home(), 5));
  file.data.version = 2;
  for (const p of file.data.profiles) { delete p.measures; delete p.calendar; delete p.schedule; }
  const { state } = readBackup(JSON.stringify(file));
  assert.deepEqual([state.version, state.profiles[0].measures], [VERSION, []]);
  file.data.version = VERSION + 1;
  assert.match(readBackup(JSON.stringify(file)).error, /новой/);
});

test('чужой или испорченный файл не ломает приложение', () => {
  for (const text of ['', 'привет', '[]', 'null', '{"app":"personal-trainer"}', '{"app":"personal-trainer","data":{"version":3,"profiles":[]}}']) {
    assert.ok(readBackup(text).error, text);
  }
  const bad = JSON.parse(makeBackup(home(), 5));
  Object.assign(bad.data.profiles[0], { id: '"><img src=x>', goal: 'x', days: 99, program: [{ slots: [{ ex: 'nope' }] }], measures: 'x', limits: 5, startKg: null });
  bad.data.profiles[0].history.push({ id: 'x' }, { id: 5, date: '<b>', entries: [] }, null);
  bad.data.inventory.plates = [{ kg: 10, count: 1e9 }];
  bad.data.rack = 'x';
  const { state } = readBackup(JSON.stringify(bad));
  const [p] = state.profiles;
  assert.match(p.id, /^p\d+$/);
  assert.equal(p.history.length, 2);
  assert.ok(!JSON.stringify(state).includes('<'));
  for (const s of p.program.flatMap((d) => d.slots)) assert.ok(isAvailable(EXERCISES[s.ex], state.inventory, p.limits));
});
