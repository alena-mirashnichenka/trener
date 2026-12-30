// Карточка упражнения: мышцы, рисунок движения, техника, ошибки, варианты.
import { EXERCISES, GROUPS } from '../exercises.js';
import { TECHNIQUE } from '../technique.js';
import { figure } from '../figures.js';
import { bodyMap, names } from '../body.js';
import { currentProfile } from '../store.js';
import { isAvailable } from '../program.js';

const videoUrl = (ex) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ex.name} техника выполнения`)}`;

function variant(state, title, value) {
  const ex = EXERCISES[value];
  if (!ex) return `<div class="row"><div><small>${title}</small>${value}</div></div>`;
  const p = currentProfile(state);
  const fits = isAvailable(ex, state.inventory, p.limits);
  return `<a class="row" href="#card/${ex.id}"><div><small>${title}</small>${ex.name}
    ${fits ? '' : '<small>сейчас не подходит к твоему инвентарю или ограничениям</small>'}</div><span aria-hidden="true">›</span></a>`;
}

function html(state, id) {
  const ex = EXERCISES[id];
  const tech = TECHNIQUE[id];
  const back = currentProfile(state).active ? 'К тренировке' : 'Назад';
  const [start, end] = figure(id);
  return `<button class="link start" data-act="back" data-key="back">‹ ${back}</button>
    <div><p class="muted">${GROUPS[ex.group]}</p><h1>${ex.name}</h1></div>
    <section class="card frames" aria-label="Как выглядит движение">
      <figure>${start}<figcaption>Начало</figcaption></figure>
      <figure>${end}<figcaption>${ex.unit === 'sec' ? 'Удержание' : 'Конец'}</figcaption></figure>
    </section>
    <section class="card"><h2>Какие мышцы работают</h2>
      ${bodyMap(ex)}
      <p><i class="dot main"></i><b>Основные:</b> ${names(ex.main)}</p>
      ${ex.help.length ? `<p><i class="dot help"></i><b>Помогают:</b> ${names(ex.help)}</p>` : ''}
    </section>
    <section class="card"><h2>Как делать</h2><ol class="list">${tech.steps.map((s) => `<li>${s}</li>`).join('')}</ol></section>
    <section class="card"><h2>Частые ошибки</h2><ul class="list">${tech.mistakes.map((s) => `<li>${s}</li>`).join('')}</ul></section>
    <section class="card"><h2>Варианты</h2>${variant(state, 'Легче', tech.easier)}${variant(state, 'Сложнее', tech.harder)}</section>
    <a class="option" href="${videoUrl(ex)}" target="_blank" rel="noopener noreferrer"><span>Найти видео на YouTube
      <small>откроется поиск, нужен интернет</small></span></a>
    <p class="muted">При острой боли остановись и обратись к врачу.</p>`;
}

const actions = {
  back: (state, _, { back }) => back(currentProfile(state).active ? 'workout' : 'program'),
};

export const cardScreen = { html, actions, valid: (id) => Boolean(EXERCISES[id] && TECHNIQUE[id]) };
