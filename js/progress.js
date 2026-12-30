// Данные для истории и графиков. Здесь только расчёты, без экранов.
import { isoDay } from './session.js';

const sameLoad = (set, load) => set.kg === load.kg && set.band === load.band;

/** Тренировки одного упражнения от старых к новым: с чем делали и сколько повторов в среднем. */
export function exercisePoints(profile, exId) {
  return profile.history.flatMap((w) => w.entries.filter((e) => e.ex === exId && e.sets.length).map((e) => {
    // Подобранный вес мог так и не пойти в дело: показываем только то, что реально сделано.
    const load = e.sets.some((s) => sameLoad(s, e)) ? e : e.sets.at(-1);
    const work = e.sets.filter((s) => sameLoad(s, load));
    return {
      t: w.id, date: w.date, kg: load.kg, band: load.band, sets: e.sets, reps: work.map((s) => s.reps),
      average: Math.round((work.reduce((n, s) => n + s.reps, 0) / work.length) * 10) / 10,
    };
  })).sort((a, b) => a.t - b.t);
}

/** Упражнения, которые уже делали. Последние сверху. */
export function doneExercises(profile) {
  const last = new Map();
  for (const w of profile.history) for (const e of w.entries) last.set(e.ex, w.id);
  return [...last].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** Сколько тренировок было на неделе, которая началась в понедельник. */
export function thisWeek(profile, now) {
  const d = new Date(now);
  const monday = isoDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime());
  return profile.history.filter((w) => w.date >= monday && w.date <= isoDay(now)).length;
}

export const MEASURES = {
  weight: { name: 'Вес', unit: 'кг', min: 30, max: 250 },
  waist: { name: 'Талия', unit: 'см', min: 40, max: 200 },
  hips: { name: 'Бёдра', unit: 'см', min: 50, max: 200 },
  chest: { name: 'Грудь', unit: 'см', min: 50, max: 200 },
  thigh: { name: 'Бедро', unit: 'см', min: 25, max: 120 },
  arm: { name: 'Рука', unit: 'см', min: 15, max: 80 },
};

export const measurePoints = (profile, id) => profile.measures.filter((m) => m[id] !== undefined)
  .map((m) => ({ date: m.date, t: new Date(`${m.date}T12:00`).getTime(), v: m[id] }));

// Вес тела нужен советчику: в выпадах и приседаниях он тоже нагрузка.
function syncBodyKg(profile) {
  const last = measurePoints(profile, 'weight').at(-1);
  if (last) profile.bodyKg = last.v;
  else delete profile.bodyKg;
}

/** Разбирает введённые строки. Возвращает { values } или { error }. */
export function parseMeasures(raw) {
  const values = {};
  for (const [id, m] of Object.entries(MEASURES)) {
    const text = String(raw[id] ?? '').trim().replace(',', '.');
    if (!text) continue;
    const n = Math.round(Number(text) * 10) / 10;
    if (!(n >= m.min && n <= m.max)) return { error: `${m.name}: нужно число от ${m.min} до ${m.max} ${m.unit}` };
    values[id] = n;
  }
  return Object.keys(values).length ? { values } : { error: 'Впиши хотя бы одно число' };
}

/** Замер за тот же день не дублируется, а исправляется. */
export function addMeasures(profile, date, values) {
  const same = profile.measures.find((m) => m.date === date);
  if (same) Object.assign(same, values);
  else profile.measures.push({ date, ...values });
  profile.measures.sort((a, b) => (a.date < b.date ? -1 : 1));
  syncBodyKg(profile);
}

export function removeMeasure(profile, date, id) {
  const m = profile.measures.find((x) => x.date === date);
  if (m) delete m[id];
  profile.measures = profile.measures.filter((x) => Object.keys(x).length > 1);
  syncBodyKg(profile);
}
