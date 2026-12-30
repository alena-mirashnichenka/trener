import { currentProfile } from '../store.js';
import { dayMinutes } from '../program.js';
import { startWorkout, saveWorkout, doneSets, exerciseName } from '../session.js';
import { inventoryChanged } from './inventory.js';
import { plural } from '../progression.js';
import { esc } from '../ui.js';
import { nextSession, calendarPlan } from '../schedule.js';
import { backup, needsBackup } from './backup.js';

const dayText = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });

const clockText = (d) => d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

function scheduleRow(p) {
  const next = nextSession(p.schedule, Date.now());
  if (!next) return '<a class="option" href="#schedule"><span>Выбрать дни и время<small>и добавить тренировки в календарь</small></span><span aria-hidden="true">›</span></a>';
  const { ask, stale, add } = calendarPlan(p);
  const note = ask.length || stale.length || add.length ? 'календарь ещё не настроен' : 'есть в календаре';
  const day = next.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  return `<a class="option" href="#schedule"><span>По расписанию: ${day}, ${clockText(next)}<small>${note}</small></span><span aria-hidden="true">›</span></a>`;
}

function html(state) {
  const p = currentProfile(state);
  const head = `<div class="topbar"><h1>Привет, ${esc(p.name)}!</h1>
    ${state.profiles.length > 1 ? '<a class="link" href="#settings">Сменить</a>' : ''}</div>`;
  if (p.active) {
    const n = doneSets(p.active);
    return `${head}<section class="card"><h2>Тренировка ${p.program[p.active.day]?.name ?? ''} не закончена</h2>
      <p>Сделано: ${n} ${plural(n, 'подход', 'подхода', 'подходов')}. Всё сохранено.</p></section>
      <button class="primary" data-act="resume" data-key="resume">Продолжить</button>
      <button class="plain" data-act="close" data-key="close">Закончить и сохранить</button>`;
  }
  const i = p.nextDay % p.program.length;
  const day = p.program[i];
  const last = p.history.at(-1);
  return `${head}
    <section class="card"><p class="muted">Следующая тренировка</p>
      <h2 class="big">Тренировка ${day.name}</h2>
      <p class="muted">Около ${dayMinutes(day, p.goal)} минут с разминкой</p>
      <ol class="list">${day.slots.map((s) => `<li><a class="name" href="#card/${s.ex}">${exerciseName(s.ex)}</a></li>`).join('')}</ol></section>
    <button class="primary" data-act="start" data-key="start">Начать</button>
    <p class="muted center">${last ? `Прошлая: ${dayText(last.date)}, ${last.minutes} мин` : 'Это твоя первая тренировка. Никуда не спеши.'}</p>
    ${scheduleRow(p)}
    ${needsBackup(state) ? `<section class="card"><h2>Сохрани копию данных</h2>
      <p>Если телефон потеряется, история останется с тобой.</p>
      <button class="plain" data-act="backup" data-key="backup">Сохранить копию</button></section>` : ''}`;
}

const actions = {
  backup,
  start: (state, value, { go }) => {
    inventoryChanged(state);
    const p = currentProfile(state);
    startWorkout(p, state.inventory, value === undefined ? p.nextDay % p.program.length : Number(value), Date.now());
    go('workout');
  },
  resume: (state, _, { go }) => { go('workout'); },
  close: (state) => {
    const p = currentProfile(state);
    const w = saveWorkout(p, p.active.touchedAt);
    inventoryChanged(state);
    return w ? 'Тренировка сохранена' : 'Подходов не было, поэтому записывать нечего';
  },
};

export const todayScreen = { html, actions };
