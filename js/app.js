import { load, save, currentProfile } from './store.js';
import { unlockSound, signal, keepAwake, keepData } from './device.js';
import { calcScreen } from './screens/calc.js';
import { inventoryScreen } from './screens/inventory.js';
import { onboardingScreen } from './screens/onboarding.js';
import { todayScreen } from './screens/today.js';
import { programScreen } from './screens/program.js';
import { workoutScreen } from './screens/workout.js';
import { settingsScreen } from './screens/settings.js';
import { cardScreen } from './screens/card.js';
import { progressScreen, statsScreen } from './screens/progress.js';
import { measuresScreen } from './screens/measures.js';
import { scheduleScreen } from './screens/schedule.js';
import { watchCharts } from './chart.js';
import { watchInstall } from './install.js';

const app = document.getElementById('app');
const tabs = document.querySelector('.tabs');
const toastBox = document.getElementById('toast');
const dialog = document.getElementById('dialog');
const state = load();
const screens = {
  today: todayScreen, program: programScreen, calc: calcScreen, settings: settingsScreen,
  inventory: inventoryScreen, onboarding: onboardingScreen, workout: workoutScreen,
  card: cardScreen, progress: progressScreen, stats: statsScreen, measures: measuresScreen,
  schedule: scheduleScreen,
};
const FULL = ['onboarding', 'workout']; // без нижнего меню
const TAB_OF = { inventory: 'settings', card: 'program', stats: 'progress', measures: 'progress', schedule: 'today' };
let toastTimer;
let shown;

function toast(text) {
  toastBox.textContent = text;
  toastBox.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBox.classList.remove('on'), 2500);
}

/** Вопрос с кнопками. Возвращает value выбранной кнопки или null. */
function ask(title, text, buttons) {
  dialog.innerHTML = '<h2></h2><p></p><div class="answers"></div>';
  dialog.querySelector('h2').textContent = title;
  dialog.querySelector('p').textContent = text;
  return new Promise((done) => {
    const finish = (value) => {
      dialog.oncancel = null;
      dialog.close();
      done(value || null);
    };
    for (const [value, label, look = 'plain'] of buttons) {
      const b = document.createElement('button');
      Object.assign(b, { value, textContent: label, className: look, onclick: () => finish(value) });
      dialog.querySelector('.answers').append(b);
    }
    dialog.oncancel = (e) => { e.preventDefault(); finish(null); }; // «Назад» или Esc
    dialog.showModal();
  });
}

// Сколько карточек открыто подряд: кнопка «Назад» возвращает туда, откуда их открыли.
let cardDepth = 0;
function back(fallback) {
  const depth = cardDepth;
  cardDepth = 0;
  if (depth) history.go(-depth);
  else location.hash = fallback;
}

const ctx = { ask, toast, back, go: (name) => { location.hash = name; } };
const route = () => location.hash.slice(1).split('/');

function screenName() {
  const [want, param] = route();
  if (state.draft || !currentProfile(state)) return 'onboarding';
  if (want === 'onboarding' || !screens[want]) return 'today';
  if (want === 'card' && !cardScreen.valid(param)) return 'program';
  if (want === 'stats' && !statsScreen.valid(state, param)) return 'progress';
  if (want === 'workout' && !currentProfile(state).active) return 'today';
  return want;
}

// Меняем всё вокруг ползунка, но не его самого: иначе палец «теряет» его при движении.
function renderAround(input, markup) {
  const next = document.createElement('template');
  next.innerHTML = markup;
  const twin = next.content.querySelector(`[data-key="${input.dataset.key}"]`);
  if (!twin || twin.parentNode !== next.content) return false;
  input.setAttribute('aria-valuetext', twin.getAttribute('aria-valuetext'));
  while (input.previousSibling) input.previousSibling.remove();
  while (input.nextSibling) input.nextSibling.remove();
  while (next.content.firstChild !== twin) input.before(next.content.firstChild);
  while (twin.nextSibling) app.append(twin.nextSibling);
  return true;
}

function render(dragged) {
  const name = screenName();
  const [, param] = route();
  const markup = screens[name].html(state, param);
  if (dragged && shown?.name === name && renderAround(dragged, markup)) return;
  // После перерисовки возвращаем фокус на ту же кнопку.
  const focused = document.activeElement?.dataset?.key;
  app.innerHTML = markup;
  if (focused) app.querySelector(`[data-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });

  tabs.hidden = FULL.includes(name) || (name === 'card' && Boolean(currentProfile(state).active));
  document.body.classList.toggle('full', tabs.hidden);
  for (const a of tabs.querySelectorAll('a')) {
    if (a.hash === `#${TAB_OF[name] ?? name}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  // Новый экран или новый шаг начинаем сверху.
  const step = screens[name].step?.(state) ?? param ?? '';
  if (shown?.name !== name || shown.step !== step) window.scrollTo(0, 0);
  shown = { name, step };
  keepAwake(Boolean(currentProfile(state)?.active) && ['workout', 'card'].includes(name));
}

async function act(name, value, dragged, silent) {
  const message = await screens[shown.name].actions[name]?.(state, value, ctx);
  const saved = save(state);
  if (!silent) render(dragged);
  if (!saved) toast('Телефон не дал сохранить изменения');
  else if (typeof message === 'string') toast(message);
}

document.addEventListener('click', unlockSound);
let byLink = false; // переход по ссылке, а не системной кнопкой «Назад»
app.addEventListener('click', (e) => {
  if (e.target.closest('a[href^="#card/"]')) byLink = true;
  const button = e.target.closest('button[data-act]');
  if (button) act(button.dataset.act, button.dataset.value);
});
app.addEventListener('input', (e) => {
  const { act: name, silent } = e.target.dataset;
  if (e.target.matches('input[data-act]')) act(name, e.target.value, e.target, silent !== undefined);
});
app.addEventListener('submit', (e) => {
  e.preventDefault();
  act(e.target.dataset.act);
});
window.addEventListener('hashchange', (e) => {
  const isCard = (url) => new URL(url).hash.startsWith('#card/');
  if (!isCard(e.newURL)) cardDepth = 0;
  else if (byLink) cardDepth++;
  else if (cardDepth) cardDepth--;
  byLink = false;
  render();
});

watchCharts(app);

function tick() {
  if (!shown || dialog.open) return;
  // Отдых идёт и сигналит, даже если открыта карточка упражнения.
  if (!['workout', 'card'].includes(shown.name)) return;
  if (workoutScreen.tick(state, app)) {
    signal();
    save(state);
    if (shown.name === 'workout') render();
    else toast('Отдых закончился');
  }
}
setInterval(tick, 250);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (['workout', 'card'].includes(shown?.name)) keepAwake(Boolean(currentProfile(state)?.active));
  tick();
});

if (state.profiles.length) keepData();
watchInstall(() => { if (['onboarding', 'settings'].includes(shown?.name)) render(); });

// Страницу случайно закрыли посреди тренировки: возвращаемся туда же.
const active = currentProfile(state)?.active;
if (active && Date.now() - active.touchedAt < 3 * 3600000) history.replaceState(null, '', '#workout');
render();
