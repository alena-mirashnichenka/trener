// Анкета: один вопрос на экран, большинство ответов в одно нажатие.
import { buildProgram, dayMinutes, prescription } from '../program.js';
import { listWeights, weightAtMost } from '../plates.js';
import { EXERCISES } from '../exercises.js';
import { currentProfile, newProfileParts } from '../store.js';
import { restore } from './backup.js';
import { install, installCard } from '../install.js';
import { equipmentToggles, inventoryChanged } from './inventory.js';
import { esc, kg, stepper, toggle } from '../ui.js';

export const CHOICES = {
  goal: { title: 'Какая у тебя цель?', options: [
    ['muscle', 'Мышцы и рельеф', '8–12 повторов'],
    ['strength', 'Сила', 'меньше повторов, больше вес'],
    ['fatloss', 'Снижение веса', 'короткий отдых, больше повторов'],
    ['health', 'Тонус и здоровье', 'умеренная нагрузка'],
  ] },
  level: { title: 'Какой у тебя опыт?', options: [
    [1, 'Начинаю или был перерыв', 'меньше полугода занятий'],
    [2, 'Средний', 'от полугода до 2 лет'],
    [3, 'Опытный', 'больше 2 лет'],
  ] },
  days: { title: 'Сколько тренировок в неделю?', options: [
    [2, '2 тренировки', 'всё тело'], [3, '3 тренировки', 'всё тело'], [4, '4 тренировки', 'ноги и верх по очереди'],
  ] },
  minutes: { title: 'Сколько времени на тренировку?', options: [
    [30, '30 минут', 'только главное'], [45, '45 минут', '5–6 упражнений'], [60, '60 минут', 'до 7 упражнений'],
  ] },
};
export const LIMIT_NAMES = { back: 'Спина или шея', knee: 'Колени или таз', shoulder: 'Плечи, локти или кисти' };

const STEPS = ['name', 'goal', 'level', 'days', 'minutes', 'limits', 'equipment', 'ready'];

export const newDraft = (profile) => ({
  step: 0,
  id: profile?.id ?? null,
  answers: profile
    ? { name: profile.name, goal: profile.goal, level: profile.level, days: profile.days, minutes: profile.minutes, limits: [...profile.limits], startKg: { ...profile.startKg } }
    : { name: '', limits: [], startKg: {} },
});

const draftOf = (state) => (state.draft ??= newDraft());

function finishProgram(state) {
  const d = draftOf(state);
  d.program = buildProgram(d.answers, state.inventory);
}

// Упражнения с блинами, для которых можно указать известный вес.
const weighted = (d) => [...new Set(d.program.flatMap((day) => day.slots.map((s) => s.ex)))]
  .filter((id) => EXERCISES[id].kind === 'load');

function readyHtml(state, d) {
  const { answers } = d;
  return `
    <h1>Программа готова</h1>
    <p>${d.program.length} тренировки в неделю, примерно по ${Math.max(...d.program.map((x) => dayMinutes(x, answers.goal)))} минут. Вес подберём на первой тренировке.</p>
    ${d.program.map((day) => `<section class="card"><h2>Тренировка ${day.name}</h2>
      <p>${day.slots.map((s) => EXERCISES[s.ex].name).join('<br>')}</p></section>`).join('')}
    <details class="card" ${d.open ? 'open' : ''}><summary data-key="known">Я знаю свои рабочие веса</summary>
      <p class="muted">Необязательно. Укажи только те, в которых есть уверенность. Для двух гантелей это вес одной.</p>
      ${weighted(d).map((id) => {
    const v = answers.startKg[id];
    return `<div class="row"><div>${EXERCISES[id].name}</div>
          ${stepper(id, EXERCISES[id].name, v == null ? 'подбор' : kg(v), { down: v != null })}</div>`;
  }).join('')}
    </details>
    <div class="dock"><button class="primary" data-act="finish" data-key="finish">${d.id ? 'Сохранить' : 'К первой тренировке'}</button></div>`;
}

function html(state) {
  const d = draftOf(state);
  const step = STEPS[d.step];
  const top = `<div class="topbar">
    ${d.step > 0 || state.profiles.length ? `<button class="link" data-act="back" data-key="back">‹ ${d.step ? 'Назад' : 'Отмена'}</button>` : '<span></span>'}
    <span class="muted">${d.step + 1} из ${STEPS.length}</span></div>
    <progress max="${STEPS.length}" value="${d.step + 1}" aria-label="Анкета"></progress>`;

  if (step === 'name') {
    return `${top}${state.profiles.length ? '' : installCard()}<h1>Как тебя зовут?</h1>
      <p class="muted">Короткая анкета, и программа готова. Ответы хранятся только в этом телефоне.</p>
      <form data-act="next" class="stack">
        <input class="text" data-act="name" data-silent data-key="name" value="${esc(d.answers.name)}" maxlength="30"
          autocomplete="given-name" aria-label="Имя" enterkeyhint="next">
        <button class="primary" type="submit" data-key="next">Дальше</button>
      </form>
      ${state.profiles.length ? '' : '<button class="link" data-act="restore" data-key="restore">У меня есть резервная копия</button>'}`;
  }
  if (CHOICES[step]) {
    return `${top}<h1>${CHOICES[step].title}</h1><div class="options">
      ${CHOICES[step].options.map(([value, title, note]) => `<button class="option" data-act="choose" data-key="${value}"
        data-value="${value}" aria-pressed="${d.answers[step] === value}"><span>${title}<small>${note}</small></span></button>`).join('')}
    </div>`;
  }
  if (step === 'limits') {
    return `${top}<h1>Есть боли или ограничения?</h1>
      <p class="muted">Отметь, и мы уберём рискованные упражнения. Если ничего нет, просто нажми «Дальше».</p>
      <div class="options">${Object.entries(LIMIT_NAMES).map(([id, t]) => toggle(id, t, '', d.answers.limits.includes(id))).join('')}</div>
      <p class="muted">Приложение не заменяет врача. Если врач что-то запретил или боль свежая, сначала посоветуйся с ним.</p>
      <div class="dock"><button class="primary" data-act="next" data-key="next">Дальше</button></div>`;
  }
  if (step === 'equipment') {
    const inv = state.inventory;
    return `${top}<h1>Что есть дома?</h1>
      <p class="muted">Гриф, гантели и блины уже записаны: ${inv.plates.filter((p) => p.count).map((p) => `${p.count} × ${kg(p.kg)}`).join(', ')} кг. Изменить их можно в настройках.</p>
      <div class="options">${equipmentToggles(inv)}</div>
      <div class="dock"><button class="primary" data-act="next" data-key="next">Составить программу</button></div>`;
  }
  return top + readyHtml(state, d);
}

const actions = {
  name: (state, value) => { draftOf(state).answers.name = value; },
  choose: (state, value) => {
    const d = draftOf(state);
    d.answers[STEPS[d.step]] = STEPS[d.step] === 'goal' ? value : Number(value);
    d.step++;
  },
  toggle: (state, id) => {
    const d = draftOf(state);
    if (STEPS[d.step] === 'equipment') {
      state.inventory[id] = !state.inventory[id];
      return inventoryChanged(state);
    }
    const { limits } = d.answers;
    d.answers.limits = limits.includes(id) ? limits.filter((x) => x !== id) : [...limits, id];
    return undefined;
  },
  next: (state) => {
    const d = draftOf(state);
    if (STEPS[d.step] === 'name') {
      d.answers.name = d.answers.name.trim();
      if (!d.answers.name) return 'Напиши имя, чтобы не перепутать профили';
    }
    if (STEPS[d.step] === 'equipment') finishProgram(state);
    d.step++;
    return undefined;
  },
  back: (state, _, { go }) => {
    if (state.draft.step > 0) state.draft.step--;
    else { state.draft = null; go('settings'); }
  },
  step: (state, value) => {
    const d = draftOf(state);
    const [id, dir] = value.split(':');
    const ex = prescription(id, 'main', d.answers.goal);
    const all = listWeights(ex.mode, state.inventory);
    const now = d.answers.startKg[id];
    d.open = true;
    if (now == null) {
      d.answers.startKg[id] = weightAtMost(ex.mode, state.inventory, ex.start[d.answers.level - 1]);
      return;
    }
    const next = all[all.indexOf(weightAtMost(ex.mode, state.inventory, now)) + Number(dir)];
    if (next !== undefined) d.answers.startKg[id] = next;
    else if (dir === '-1') delete d.answers.startKg[id];
  },
  restore,
  install,
  finish: (state, _, { go }) => {
    const { id, answers, program } = state.draft;
    const old = state.profiles.find((p) => p.id === id);
    if (old) {
      Object.assign(old, answers, { program, nextDay: 0 });
    } else {
      state.profiles.push({ id: `p${Date.now()}`, createdAt: Date.now(), ...answers, program, ...newProfileParts() });
      state.current = state.profiles.at(-1).id;
    }
    state.draft = null;
    go('today');
    return old ? `Готово, ${currentProfile(state).name}. История на месте` : undefined;
  },
};

export const onboardingScreen = { html, actions, step: (state) => draftOf(state).step };
