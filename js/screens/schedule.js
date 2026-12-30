import { currentProfile } from '../store.js';
import { DAYS, calendarPlan, googleUrl, loginUrl, mark, parseKey, scheduleText, seriesText, usualSlots } from '../schedule.js';
import { plural } from '../progression.js';
import { esc } from '../ui.js';

const FULL_DAYS = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
const CALENDAR = 'https://calendar.google.com/calendar/r';
let draft = null; // { owner, slots, split } - расписание, пока его меняют

function draftOf(p) {
  if (draft?.owner !== p.id) draft = null;
  if (!draft && !p.schedule) {
    draft = { owner: p.id, slots: usualSlots(p.days), split: false };
  }
  return draft;
}

// Соседние дни, с учётом того, что после воскресенья идёт понедельник.
const hasNeighbours = (slots) => slots.some((s) => slots.some((o) => o.day === (s.day % 7) + 1));

const timeInput = (id, label, time) => `<label class="row"><span>${label}</span>
  <input class="text time" type="time" required value="${time}" data-act="${id}" data-silent data-key="${id}"></label>`;

function editHtml(p, d) {
  const n = d.slots.length;
  const notes = [
    n !== p.days && n > 0 ? `Программа рассчитана на ${p.days} ${plural(p.days, 'тренировку', 'тренировки', 'тренировок')} в неделю. Можно и так: они просто идут по очереди.` : '',
    p.days < 4 && hasNeighbours(d.slots) ? 'Между тренировками на всё тело лучше оставить день отдыха.' : '',
  ].filter(Boolean);
  return `<section class="card"><h2>Дни</h2>
      <div class="week">${DAYS.map((name, i) => `<button data-act="day" data-key="d${i + 1}" data-value="${i + 1}"
        aria-label="${FULL_DAYS[i]}" aria-pressed="${d.slots.some((s) => s.day === i + 1)}">${name}</button>`).join('')}</div>
      ${notes.map((t) => `<p class="muted">${t}</p>`).join('')}
    </section>
    ${n ? `<section class="card"><h2>Время</h2>
      ${d.split ? d.slots.map((s) => timeInput(`time${s.day}`, FULL_DAYS[s.day - 1], s.time)).join('')
    : timeInput('time', 'Начало', d.slots[0].time)}
      ${n > 1 ? `<button class="link start" data-act="split" data-key="split">${d.split ? 'Сделать одно время для всех дней' : 'В разные дни разное время'}</button>` : ''}
    </section>` : ''}
    <button class="primary" data-act="save" data-key="save" ${n ? '' : 'disabled'}>Сохранить расписание</button>
    ${p.schedule ? '<button class="link" data-act="cancel" data-key="cancel">Отмена</button>' : ''}`;
}

function eventUrl(p, key) {
  const { protocol, origin, pathname } = window.location;
  return googleUrl(parseKey(key), {
    minutes: p.minutes, now: Date.now(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    appUrl: protocol === 'https:' ? origin + pathname : '',
  });
}

function calendarHtml(p) {
  const { ask, stale, add, done } = calendarPlan(p);
  const open = `<a class="plain" href="${CALENDAR}" target="_blank" rel="noopener noreferrer">Открыть Google Календарь</a>`;
  if (ask.length) {
    const [s] = ask;
    return `<h2>Получилось сохранить?</h2>
      <p>В Google Календаре нужно было нажать «Сохранить»: ${seriesText(s)}.</p>
      <button class="primary" data-act="saved" data-key="saved" data-value="${s.key}">Да, сохранено</button>
      <button class="plain" data-act="unsaved" data-key="unsaved" data-value="${s.key}">Нет, не сохранилось</button>
      <p class="muted">Вместо записи открылась реклама Календаря? Значит, в браузере нет входа в Google.
        <a href="${esc(loginUrl(eventUrl(p, s.key)))}" target="_blank" rel="noopener noreferrer">Войти и открыть запись</a></p>`;
  }
  if (stale.length) {
    const [s] = stale;
    return `<h2>Сначала удали старое расписание</h2>
      <p>В календаре осталось: <b>${seriesText(s)}</b>. Если не удалить, тренировки там задвоятся.</p>
      <ol class="list"><li>Открой любую старую «Тренировку» в календаре.</li><li>Нажми «Удалить».</li><li>Выбери «Все мероприятия».</li></ol>
      ${open}<button class="primary" data-act="removed" data-key="removed" data-value="${s.key}">Старое удалено</button>`;
  }
  if (add.length) {
    return `<h2>Добавь в календарь</h2>
      <p>Откроется Google Календарь с готовой записью. Проверь там уведомление и нажми «Сохранить».</p>
      ${add.map((s) => `<button class="primary" data-act="add" data-key="add${s.key}" data-value="${s.key}">Добавить: ${seriesText(s)}</button>`).join('')}
      ${done.length ? `<p class="muted">Уже добавлено: ${done.map(seriesText).join('; ')}</p>` : ''}`;
  }
  return `<h2>Тренировки в календаре</h2><p>Повторяются каждую неделю, добавлять их снова не нужно.</p>${open}
    <button class="link start" data-act="again" data-key="again">В календаре их нет</button>`;
}

function html(state) {
  const p = currentProfile(state);
  const d = draftOf(p);
  const top = '<a class="back" href="#today">‹ Сегодня</a><h1>Расписание</h1>';
  if (d) return top + editHtml(p, d);
  return `${top}
    <section class="card"><p class="big"><b>${scheduleText(p.schedule)}</b></p>
      <button class="plain" data-act="edit" data-key="edit">Изменить</button></section>
    <section class="card">${calendarHtml(p)}</section>
    <details class="card"><summary>Что важно знать</summary>
      <p><b>Напоминание.</b> Его присылает Google Календарь. Когда именно, видно в записи, в строке «Уведомление».</p>
      <p><b>Перенос.</b> Передвинь тренировку в календаре и выбери «Только это мероприятие». Приложение о переносе не узнает, но программа не собьётся: следующая тренировка ждёт, пока ты её не сделаешь.</p>
      <p><b>Другие дни.</b> Если поменять расписание здесь, старые записи в календаре сами не исчезнут. Приложение подскажет, как их удалить.</p></details>`;
}

const edit = (p) => {
  const slots = p.schedule.slots.map((s) => ({ ...s }));
  draft = { owner: p.id, slots, split: new Set(slots.map((s) => s.time)).size > 1 };
};

const actions = {
  edit: (state) => edit(currentProfile(state)),
  cancel: () => { draft = null; },
  day: (_, value) => {
    const day = Number(value);
    const has = draft.slots.some((s) => s.day === day);
    draft.time = draft.slots[0]?.time ?? draft.time ?? '19:00';
    draft.slots = has ? draft.slots.filter((s) => s.day !== day) : [...draft.slots, { day, time: draft.time }];
    draft.slots.sort((a, b) => a.day - b.day);
  },
  time: (_, value) => { draft.slots.forEach((s) => { s.time = value; }); },
  split: () => {
    draft.split = !draft.split;
    if (!draft.split) draft.slots.forEach((s) => { s.time = draft.slots[0].time; });
  },
  save: (state) => {
    if (draft.slots.some((s) => !/^\d\d:\d\d$/.test(s.time))) return 'Укажи время';
    currentProfile(state).schedule = { slots: draft.slots };
    draft = null;
    return 'Расписание сохранено';
  },
  add: (state, key) => {
    const p = currentProfile(state);
    window.open(eventUrl(p, key), '_blank', 'noopener');
    mark(p, key, 'opened');
  },
  saved: (state, key) => { mark(currentProfile(state), key, 'added'); return 'Отлично, тренировки в календаре'; },
  unsaved: (state, key) => { mark(currentProfile(state), key, null); },
  removed: (state, key) => { mark(currentProfile(state), key, null); },
  again: async (state, _, { ask }) => {
    if (await ask('Добавить ещё раз?', 'Сначала проверь в календаре: если записи там есть, тренировки задвоятся.',
      [['yes', 'Их точно нет, добавить', 'plain'], ['', 'Не надо', 'primary']]) === 'yes') currentProfile(state).calendar = [];
  },
};
for (const i of [1, 2, 3, 4, 5, 6, 7]) {
  actions[`time${i}`] = (_, value) => { draft.slots.find((s) => s.day === i).time = value; };
}

export const scheduleScreen = { html, actions };
