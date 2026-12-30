import { currentProfile } from '../store.js';
import { alternatives, dayMinutes, prescription } from '../program.js';
import { swapExercise, exerciseName } from '../session.js';
import { todayScreen } from './today.js';

export const repsText = (p) => `${p.repMin}–${p.repMax}${p.unit === 'sec' ? ' сек' : ''}${p.each ? ' на сторону' : ''}`;

function html(state) {
  const p = currentProfile(state);
  return `<h1>Программа</h1>
    ${p.active ? '<p class="muted">Менять упражнения можно после текущей тренировки.</p>' : ''}
    ${p.program.map((day, d) => `<section class="card">
      <div><h2>Тренировка ${day.name}</h2><p class="muted">Около ${dayMinutes(day, p.goal)} минут</p></div>
      ${day.slots.map((s, i) => {
    const ex = prescription(s.ex, s.role, p.goal);
    const can = !p.active && alternatives(s.ex, day, state.inventory, p.limits).length;
    return `<div class="row"><a class="name" href="#card/${ex.id}">${ex.name}<small>${s.sets} × ${repsText(ex)}</small></a>
          ${can ? `<button class="small" data-act="swap" data-key="s${d}-${i}" data-value="${d}:${i}"
            aria-label="Заменить: ${ex.name}">Заменить</button>` : ''}</div>`;
  }).join('')}
      ${p.active ? '' : `<button class="plain" data-act="start" data-key="go${d}" data-value="${d}">Начать эту</button>`}
    </section>`).join('')}`;
}

const actions = {
  swap: (state, value) => {
    const [d, i] = value.split(':').map(Number);
    const next = swapExercise(currentProfile(state), state.inventory, d, i, Date.now());
    return next ? `Теперь: ${exerciseName(next)}` : 'Похожих упражнений нет';
  },
  start: todayScreen.actions.start,
};

export const programScreen = { html, actions };
