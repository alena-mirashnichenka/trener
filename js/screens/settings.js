import { currentProfile } from '../store.js';
import { CHOICES, LIMIT_NAMES, newDraft } from './onboarding.js';
import { plural } from '../progression.js';
import { esc } from '../ui.js';
import { backup, restore, backupText } from './backup.js';
import { install, installCard } from '../install.js';

const label = (key, value) => CHOICES[key].options.find(([v]) => v === value)?.[1] ?? '';

function html(state) {
  const p = currentProfile(state);
  return `<h1>Настройки</h1>
    <section class="card"><h2>${esc(p.name)}</h2>
      <p>${label('goal', p.goal)}<br>Опыт: ${label('level', p.level).toLowerCase()}<br>
        ${label('days', p.days)} в неделю по ${p.minutes} минут
        ${p.limits.length ? `<br>Бережём: ${p.limits.map((l) => LIMIT_NAMES[l].toLowerCase()).join('; ')}` : ''}</p>
      <button class="plain" data-act="edit" data-key="edit">Изменить анкету</button>
    </section>
    <a class="option" href="#inventory"><span>Инвентарь<small>блины, грифы, резинки, опоры</small></span></a>
    ${installCard()}
    <section class="card"><h2>Резервная копия</h2>
      <p>${backupText(state)}</p>
      <button class="plain" data-act="backup" data-key="backup">Сохранить копию</button>
      <button class="plain" data-act="restore" data-key="restore">Восстановить из копии</button>
      <p class="muted">Все профили хранятся только в этом телефоне. Если его потерять, стереть данные браузера или удалить приложение, вернуть их поможет только копия. Храни её не в телефоне: в почте или на Google Диске.</p>
    </section>
    <section class="card"><h2>Кто тренируется</h2>
      ${state.profiles.map((x) => `<div class="row"><div>${esc(x.name)}<small>${x.history.length}
        ${plural(x.history.length, 'тренировка', 'тренировки', 'тренировок')}</small></div>
        ${x.id === p.id ? '<span class="muted">сейчас</span>'
    : `<button class="small" data-act="switch" data-key="sw${x.id}" data-value="${x.id}">Выбрать</button>`}</div>`).join('')}
      <button class="plain" data-act="add" data-key="add">Добавить человека</button>
    </section>
    <button class="link danger" data-act="remove" data-key="remove">Удалить профиль «${esc(p.name)}»</button>`;
}

const actions = {
  backup,
  restore,
  install,
  edit: (state) => {
    const p = currentProfile(state);
    if (p.active) return 'Сначала закончи текущую тренировку';
    state.draft = newDraft(p);
    return undefined;
  },
  add: (state) => { state.draft = newDraft(); },
  switch: (state, id, { go }) => { state.current = id; go('today'); },
  remove: async (state, _, { ask, go }) => {
    const p = currentProfile(state);
    const n = p.history.length;
    const answer = await ask(`Удалить профиль «${p.name}»?`,
      `Пропадут программа, замеры, расписание и история: ${n} ${plural(n, 'тренировка', 'тренировки', 'тренировок')}. Вернуть их будет нельзя.`,
      [['yes', 'Удалить навсегда', 'plain danger'], ['', 'Оставить', 'primary']]);
    if (answer !== 'yes') return undefined;
    state.profiles = state.profiles.filter((x) => x.id !== p.id);
    state.current = state.profiles[0]?.id ?? null;
    go('today');
    return 'Профиль удалён';
  },
};

export const settingsScreen = { html, actions };
