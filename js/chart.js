// Простой график-линия. Касание или стрелки показывают значение в любой точке.
import { esc, kg } from './ui.js';

const W = 320;
const H = 170;
const BOX = { top: 12, bottom: 142, right: 308 };

/** Круглые деления, от 2 до 4 штук, внутри которых помещаются все значения. */
export function niceTicks(lo, hi) {
  if (lo === hi) { lo -= 1; hi += 1; }
  for (let power = Math.floor(Math.log10(hi - lo)) - 1; ; power++) {
    for (const base of [1, 2, 2.5, 5]) {
      const step = base * 10 ** power;
      const from = Math.floor(lo / step + 1e-9);
      const to = Math.ceil(hi / step - 1e-9);
      if (to - from <= 3) {
        return Array.from({ length: to - from + 1 }, (_, i) => Math.round((from + i) * step * 1000) / 1000);
      }
    }
  }
}

export const shortDate = (t) => {
  const d = new Date(t);
  const year = d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year });
};

/**
 * points: [{ t, v, text }] от старых к новым, text - что написать про точку.
 * ticks: [{ v, name }], если деления не числовые (резинки).
 */
export function lineChart({ title, points, ticks }) {
  const values = points.map((p) => p.v);
  const marks = ticks ?? niceTicks(Math.max(Math.min(...values), 0), Math.max(...values)).map((v) => ({ v, name: kg(v) }));
  const left = 12 + Math.max(...marks.map((m) => m.name.length)) * 7.5;
  const lo = marks[0].v;
  const span = marks.at(-1).v - lo || 1;
  const t0 = points[0].t;
  const time = points.at(-1).t - t0 || 1;
  const x = (p) => Math.round((left + 6 + ((p.t - t0) / time) * (BOX.right - left - 6)) * 10) / 10;
  const y = (v) => Math.round((BOX.bottom - ((v - lo) / span) * (BOX.bottom - BOX.top)) * 10) / 10;
  const spots = points.map((p) => [x(p), y(p.v)]);
  const dots = points.length <= 16 ? spots : [spots.at(-1)];
  const last = points.at(-1);
  const data = esc(JSON.stringify(points.map((p, i) => [...spots[i], p.text, shortDate(p.t)])));
  return `<div class="chart" tabindex="0" role="group" aria-label="${esc(title)}: график, ${points.length} точек. Стрелки влево и вправо показывают значения." data-points="${data}">
    <p class="readout" aria-live="polite"><strong>${esc(last.text)}</strong> <span class="muted">${shortDate(last.t)}</span></p>
    <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      ${marks.map((m) => `<line class="grid" x1="${left}" x2="${BOX.right + 6}" y1="${y(m.v)}" y2="${y(m.v)}"/>
        <text x="${left - 6}" y="${y(m.v) + 4}" text-anchor="end">${esc(m.name)}</text>`).join('')}
      <line class="cross" y1="${BOX.top - 6}" y2="${BOX.bottom}" x1="0" x2="0" visibility="hidden"/>
      <polyline points="${spots.map((s) => s.join(',')).join(' ')}"/>
      ${dots.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="4.5"/>`).join('')}
      <circle class="pick" r="6.5" visibility="hidden"/>
      <text x="${left}" y="${H - 6}">${shortDate(t0)}</text>
      <text x="${BOX.right + 6}" y="${H - 6}" text-anchor="end">${shortDate(last.t)}</text>
    </svg></div>`;
}

function pick(chart, i) {
  const points = JSON.parse(chart.dataset.points);
  const at = Math.min(Math.max(i, 0), points.length - 1);
  const [cx, cy, text, date] = points[at];
  chart.dataset.at = at;
  const cross = chart.querySelector('.cross');
  const dot = chart.querySelector('.pick');
  for (const [node, attrs] of [[cross, { x1: cx, x2: cx }], [dot, { cx, cy }]]) {
    for (const [k, v] of Object.entries({ ...attrs, visibility: 'visible' })) node.setAttribute(k, v);
  }
  chart.querySelector('.readout strong').textContent = text;
  chart.querySelector('.readout span').textContent = date;
}

function follow(e) {
  const chart = e.target.closest?.('.chart');
  if (!chart) return;
  const box = chart.querySelector('svg').getBoundingClientRect();
  const x = ((e.clientX - box.left) / box.width) * W;
  const points = JSON.parse(chart.dataset.points);
  pick(chart, points.reduce((best, p, i) => (Math.abs(p[0] - x) <= Math.abs(points[best][0] - x) ? i : best), 0));
}

/** Один раз на всё приложение: графики перерисовываются, а слушатель остаётся. */
export function watchCharts(root) {
  root.addEventListener('pointerdown', follow);
  root.addEventListener('pointermove', follow);
  root.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step || !e.target.matches('.chart')) return;
    e.preventDefault();
    const n = JSON.parse(e.target.dataset.points).length;
    pick(e.target, Number(e.target.dataset.at ?? n - 1) + step);
  });
}
