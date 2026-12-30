import { currentProfile } from '../store.js';
import { MEASURES, addMeasures, measurePoints, parseMeasures, removeMeasure } from '../progress.js';
import { lineChart, shortDate } from '../chart.js';
import { isoDay } from '../session.js';
import { esc, kg } from '../ui.js';

const HOW = {
  weight: 'утром, до еды', waist: 'самое узкое место', hips: 'самое широкое место',
  chest: 'по самой выступающей линии', thigh: 'середина бедра, одна и та же нога', arm: 'середина плеча, рука опущена',
};
let typed = {}; // то, что вписано, но ещё не сохранено
let owner = null;

const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${kg(Math.abs(Math.round(n * 10) / 10))}`;

function html(state) {
  const p = currentProfile(state);
  if (owner !== p.id) { typed = {}; owner = p.id; }
  const all = Object.entries(MEASURES);
  return `<a class="back" href="#progress">‹ Прогресс</a>
    <h1>Замеры тела</h1>
    <form class="card" data-act="save">
      <p class="muted">Заполни любые поля. Удобно раз в две недели, в одинаковых условиях. За день вес может меняться на килограмм и больше: смотри на график, а не на одну цифру.</p>
      ${all.map(([id, m]) => {
    const last = measurePoints(p, id).at(-1);
    return `<label class="row"><span>${m.name}, ${m.unit}<small>${HOW[id]}</small></span>
        <input class="text number" data-act="in-${id}" data-silent data-key="in-${id}" inputmode="decimal" autocomplete="off" maxlength="6"
          value="${esc(typed[id] ?? '')}" placeholder="${last ? kg(last.v) : ''}"></label>`;
  }).join('')}
      <button class="primary" type="submit" data-key="save">Сохранить</button>
    </form>
    ${all.map(([id, m]) => {
    const points = measurePoints(p, id);
    if (!points.length) return '';
    const change = points.at(-1).v - points[0].v;
    return `<section class="card"><h2>${m.name}</h2>
        ${points.length > 1 ? lineChart({ title: m.name, points: points.map((x) => ({ ...x, text: `${kg(x.v)} ${m.unit}` })) })
      + `<p class="muted">С первого замера: ${signed(change)} ${m.unit}</p>`
      : `<p><b>${kg(points[0].v)} ${m.unit}</b> <span class="muted">${shortDate(points[0].t)}</span></p>`}
        <details class="fold"><summary>Все замеры</summary>${points.toReversed().map((x) => `<div class="row"><div>${kg(x.v)} ${m.unit}
          <small>${shortDate(x.t)}</small></div><button class="small" data-act="remove" data-value="${x.date}:${id}"
          data-key="rm${x.date}${id}" aria-label="Удалить: ${m.name}, ${shortDate(x.t)}">Удалить</button></div>`).join('')}</details></section>`;
  }).join('')}`;
}

const actions = {
  save: (state) => {
    const { values, error } = parseMeasures(typed);
    if (error) return error;
    addMeasures(currentProfile(state), isoDay(Date.now()), values);
    typed = {};
    return 'Замеры сохранены';
  },
  remove: async (state, value, { ask }) => {
    const [date, id] = value.split(':');
    const p = currentProfile(state);
    const was = p.measures.find((m) => m.date === date)?.[id];
    if (await ask('Удалить замер?', `${MEASURES[id].name}: ${kg(was)} ${MEASURES[id].unit}. Вернуть его будет нельзя.`,
      [['yes', 'Удалить', 'plain danger'], ['', 'Оставить', 'primary']]) !== 'yes') return undefined;
    removeMeasure(p, date, id);
    return 'Замер удалён';
  },
};
for (const id of Object.keys(MEASURES)) actions[`in-${id}`] = (_, value) => { typed[id] = value; };

export const measuresScreen = { html, actions };
