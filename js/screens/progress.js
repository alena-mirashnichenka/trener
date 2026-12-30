import { currentProfile } from '../store.js';
import { EXERCISES } from '../exercises.js';
import { doneExercises, exercisePoints, measurePoints, thisWeek } from '../progress.js';
import { lineChart, shortDate } from '../chart.js';
import { exerciseName } from '../session.js';
import { plural } from '../progression.js';
import { esc, kg } from '../ui.js';
import { loadText } from './workout.js';

const SHOW = 10; // остальное под «Показать раньше»
const dateOf = (iso) => shortDate(new Date(`${iso}T12:00`).getTime());

function setsText(state, exId, sets) {
  const ex = EXERCISES[exId];
  // Подходы подряд с одинаковым весом собираем вместе: «10 кг × 12, 11; 12,5 кг × 9».
  const groups = [];
  for (const s of sets) {
    const load = loadText(state, ex, s);
    if (groups.at(-1)?.load === load) groups.at(-1).reps.push(s.reps);
    else groups.push({ load, reps: [s.reps] });
  }
  return groups.map((g) => `${g.load ? `${g.load} × ` : ''}${g.reps.join(', ')}`).join('; ') + (ex.unit === 'sec' ? ' сек' : '');
}

const folded = (rows) => rows.slice(0, SHOW).join('') + (rows.length > SHOW
  ? `<details><summary>Показать раньше</summary><div class="stack">${rows.slice(SHOW).join('')}</div></details>` : '');

function workoutRow(state, w) {
  const n = w.entries.reduce((s, e) => s + e.sets.length, 0);
  return `<details class="fold"><summary>${dateOf(w.date)}${w.day ? `, тренировка ${esc(w.day)}` : ''}
      <small>${w.minutes} мин, ${n} ${plural(n, 'подход', 'подхода', 'подходов')}</small></summary>
    ${w.entries.map((e) => `<p>${exerciseName(e.ex)}<small>${setsText(state, e.ex, e.sets)}</small></p>`).join('')}
    <button class="link danger start" data-act="remove" data-key="rm${w.id}" data-value="${w.id}">Удалить эту запись</button></details>`;
}

function html(state) {
  const p = currentProfile(state);
  const weight = measurePoints(p, 'weight').at(-1);
  const measures = `<a class="option" href="#measures"><span>Замеры тела<small>${weight ? `вес ${kg(weight.v)} кг, ${shortDate(weight.t)}` : 'вес, талия, бёдра и другие'}</small></span><span aria-hidden="true">›</span></a>`;
  if (!p.history.length) {
    return `<h1>Прогресс</h1><section class="card"><p>После первой тренировки здесь появится история, а после второй графики по упражнениям.</p></section>${measures}`;
  }
  const total = p.history.length;
  return `<h1>Прогресс</h1>
    <section class="card tiles">
      <p><span class="muted">На этой неделе</span><strong>${thisWeek(p, Date.now())} из ${p.days}</strong></p>
      <p><span class="muted">Всего</span><strong>${total}</strong><span class="muted">${plural(total, 'тренировка', 'тренировки', 'тренировок')}</span></p>
    </section>
    <section class="card"><h2>По упражнениям</h2>
      ${doneExercises(p).map((id) => `<a class="row" href="#stats/${id}"><div>${exerciseName(id)}
        <small>${setsText(state, id, exercisePoints(p, id).at(-1).sets)}</small></div><span aria-hidden="true">›</span></a>`).join('')}
    </section>
    ${measures}
    <section class="card"><h2>История</h2>${folded(p.history.toReversed().map((w) => workoutRow(state, w)))}</section>`;
}

const actions = {
  remove: async (state, id, { ask }) => {
    const p = currentProfile(state);
    const w = p.history.find((x) => String(x.id) === id);
    if (await ask('Удалить запись о тренировке?', `${dateOf(w.date)}, ${w.minutes} мин. Советы по весу пересчитаются без неё. Вернуть запись будет нельзя.`,
      [['yes', 'Удалить', 'plain danger'], ['', 'Оставить', 'primary']]) !== 'yes') return undefined;
    p.history = p.history.filter((x) => x !== w);
    return 'Запись удалена';
  },
};

export const progressScreen = { html, actions };

// Экран одного упражнения.
function statsHtml(state, id) {
  const p = currentProfile(state);
  const ex = EXERCISES[id];
  const points = exercisePoints(p, id);
  const unit = ex.unit === 'sec' ? 'Секунды в подходе, в среднем' : 'Повторы в подходе, в среднем';
  const charts = [];
  if (points.length > 1) {
    if (ex.kind === 'load') {
      charts.push([{ barbell: 'Вес вместе с грифом', single: 'Вес гантели', pair: 'Вес каждой гантели' }[ex.mode],
        { points: points.map((x) => ({ t: x.t, v: x.kg, text: `${kg(x.kg)} кг` })) }]);
    }
    const bands = state.inventory[ex.bandSet] ?? [];
    const level = (x) => bands.findIndex((b) => b.id === x.band);
    if (ex.kind === 'band' && points.every((x) => level(x) >= 0)) {
      const used = points.map(level);
      const ticks = bands.map((b, v) => ({ v, name: b.name })).slice(Math.min(...used), Math.max(...used) + 1);
      charts.push(['Резинка', { ticks, points: points.map((x) => ({ t: x.t, v: level(x), text: bands[level(x)].name })) }]);
    }
    charts.push([unit, { points: points.map((x) => ({ t: x.t, v: x.average, text: kg(x.average) })) }]);
  }
  return `<a class="back" href="#progress">‹ Прогресс</a>
    <div><h1>${ex.name}</h1><a class="link" href="#card/${id}">Мышцы и техника ›</a></div>
    ${charts.map(([title, c]) => `<section class="card"><h2>${title}</h2>${lineChart({ title, ...c })}</section>`).join('')
      || '<section class="card"><p>График появится после второй тренировки с этим упражнением.</p></section>'}
    ${charts.length > 1 ? '<p class="muted">Сначала растут повторы. Когда их хватает, вес растёт, а повторы ненадолго падают: так и должно быть.</p>' : ''}
    <section class="card"><h2>Все подходы</h2>${folded(points.toReversed().map((x) =>
    `<div class="row"><div>${setsText(state, id, x.sets)}</div><span class="muted">${shortDate(x.t)}</span></div>`))}</section>`;
}

export const statsScreen = {
  html: statsHtml, actions: {},
  valid: (state, id) => Boolean(EXERCISES[id]) && exercisePoints(currentProfile(state), id).length > 0,
};
