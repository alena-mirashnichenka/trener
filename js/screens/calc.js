import { listWeights, solve, weightAtMost, weightAbove, weightBelow, emptyRack, BAR_KEYS } from '../plates.js';
import { kg, barCards, changeLists } from '../ui.js';

const MODES = [['pair', 'Две гантели'], ['single', 'Гантель'], ['barbell', 'Гриф']];
const NOTE = { pair: 'кг каждая', single: 'кг', barbell: 'кг вместе с грифом' };

// Инвентарь мог измениться, поэтому показываем только вес, который можно собрать.
const currentKg = ({ calc, inventory }) => weightAtMost(calc.mode, inventory, calc.kg[calc.mode]);
const setKg = (state, value) => { state.calc.kg[state.calc.mode] = value; };

function html(state) {
  const { calc, inventory, rack } = state;
  const all = listWeights(calc.mode, inventory);
  const now = currentKg(state);
  const plan = solve(calc.mode, inventory, now, rack);
  const i = all.indexOf(now);
  const loaded = BAR_KEYS.some((k) => rack[k].length);

  const limit = i === all.length - 1 ? 'Это максимум из твоих блинов' : `Следующий вес: ${kg(all[i + 1])} кг`;
  return `
    <h1>Какие блины повесить</h1>
    <div class="segments" role="group" aria-label="Снаряд">
      ${MODES.map(([id, name]) => `<button data-act="mode" data-key="mode-${id}" data-value="${id}"
        aria-pressed="${id === calc.mode}">${name}</button>`).join('')}
    </div>
    <div class="weight">
      <button class="round" data-act="down" data-key="down" aria-label="Легче" ${i <= 0 ? 'disabled' : ''}>−</button>
      <output aria-live="polite"><strong>${kg(now)}</strong>${NOTE[calc.mode]}</output>
      <button class="round" data-act="up" data-key="up" aria-label="Тяжелее" ${i >= all.length - 1 ? 'disabled' : ''}>+</button>
    </div>
    <input type="range" min="0" max="${all.length - 1}" value="${i}" data-act="slide" data-key="slide"
      aria-label="Вес" aria-valuetext="${kg(now)} кг">
    <p class="muted limit">${limit}</p>
    ${barCards(plan)}
    ${loaded && plan.changes.length ? `<section class="card"><h2>Что изменить сейчас</h2>${changeLists(plan.changes)}</section>` : ''}
    <button class="primary" data-act="done" data-key="done" ${plan.changes.length ? '' : 'disabled'}>
      ${plan.changes.length ? 'Готово, блины висят' : 'Блины уже висят'}</button>
    ${loaded ? '<button class="plain" data-act="clear" data-key="clear">Все грифы сейчас пустые</button>' : ''}
  `;
}

const actions = {
  mode: (state, value) => { state.calc.mode = value; },
  down: (state) => setKg(state, weightBelow(state.calc.mode, state.inventory, currentKg(state)) ?? currentKg(state)),
  up: (state) => setKg(state, weightAbove(state.calc.mode, state.inventory, currentKg(state)) ?? currentKg(state)),
  slide: (state, value) => setKg(state, listWeights(state.calc.mode, state.inventory)[Number(value)]),
  done: (state) => {
    state.rack = solve(state.calc.mode, state.inventory, currentKg(state), state.rack).rack;
    return 'Запомнили, что висит на грифах';
  },
  clear: (state) => { state.rack = emptyRack(); },
};

export const calcScreen = { html, actions };
