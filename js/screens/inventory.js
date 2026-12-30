import { defaultInventory, LIMITS } from '../inventory.js';
import { emptyRack, isRackPossible, maxWeight } from '../plates.js';
import { repairProgram, buildProgram } from '../program.js';
import { kg, stepper, toggle } from '../ui.js';

const FIELDS = {
  longKg: { get: (v) => v.longBar.kg, set: (v, n) => { v.longBar.kg = n; }, step: 0.5, max: LIMITS.barKg },
  longMax: { get: (v) => v.longBar.maxPerSide, set: (v, n) => { v.longBar.maxPerSide = n; }, step: 1, max: LIMITS.longPerSide },
  shortKg: { get: (v) => v.shortBars[0].kg, set: (v, n) => v.shortBars.forEach((b) => { b.kg = n; }), step: 0.25, max: LIMITS.barKg },
  shortMax: { get: (v) => v.shortBars[0].maxPerSide, set: (v, n) => v.shortBars.forEach((b) => { b.maxPerSide = n; }), step: 1, max: LIMITS.shortPerSide },
};

function field(id, inventory) {
  if (FIELDS[id]) return FIELDS[id];
  const plate = inventory.plates[Number(id.slice(5))]; // plate0, plate1...
  return { get: () => plate.count, set: (v, n) => { plate.count = n; }, step: 1, max: LIMITS.plateCount };
}

function row(id, inventory, title, note = '') {
  const f = field(id, inventory);
  const n = f.get(inventory);
  return `<div class="row"><div>${title}${note ? `<small>${note}</small>` : ''}</div>
    ${stepper(id, title, kg(n), { down: n > 0, up: n < f.max })}</div>`;
}

const range = (bands) => bands.map((b) => b.name + (b.range ? ` ${b.range}` : '')).join(', ');

export const equipmentToggles = (inv) => [
  toggle('hasLongBands', 'Длинные резинки', range(inv.longBands), inv.hasLongBands),
  toggle('hasShortBands', 'Короткие резинки', '4 штуки, №1–4', inv.hasShortBands),
  toggle('sofa', 'Диван', 'опора для спины и ног', inv.sofa),
  toggle('chair', 'Устойчивый стул', 'ставь его к стене', inv.chair),
  toggle('step', 'Широкая ступенька', 'сухая и не шатается', inv.step),
  toggle('doorAnchor', 'Крепёж для двери', 'включай, если дверь закрывается на тебя и держит рывок', inv.doorAnchor),
].join('');

/** После изменения инвентаря всё, что предлагает приложение, должно остаться выполнимым. */
export function inventoryChanged(state) {
  if (!isRackPossible(state.rack, state.inventory)) state.rack = emptyRack();
  let swaps = 0;
  for (const p of state.profiles) {
    if (p.active) continue; // начатую тренировку не трогаем, проверим после неё
    swaps += repairProgram(p, state.inventory);
    if (p.program.some((d) => d.slots.length < 2)) p.program = buildProgram(p, state.inventory);
  }
  return swaps ? 'Заменили упражнения, которые больше не сделать' : undefined;
}

function html({ inventory: inv }) {
  const best = (mode) => kg(maxWeight(mode, inv) ?? 0);
  return `
    <a class="back" href="#settings">‹ Настройки</a>
    <h1>Инвентарь</h1>
    <section class="card"><h2>Блины, сколько штук</h2>
      ${inv.plates.map((p, i) => row(`plate${i}`, inv, `${kg(p.kg)} кг`,
    p.count % 2 ? 'Один без пары не используем' : '')).join('')}
    </section>
    <section class="card"><h2>Длинный гриф</h2>
      ${row('longKg', inv, 'Вес грифа', 'в килограммах')}
      ${row('longMax', inv, 'Блинов на сторону', 'сколько помещается с замком')}
    </section>
    <section class="card"><h2>Гантельные грифы, 2 штуки</h2>
      ${row('shortKg', inv, 'Вес одного грифа', 'в килограммах')}
      ${row('shortMax', inv, 'Блинов на сторону', 'сколько помещается с замком')}
    </section>
    <section class="card"><h2>Можно собрать до</h2>
      <p>Гриф: <b>${best('barbell')} кг</b><br>Одна гантель: <b>${best('single')} кг</b><br>
        Две одинаковые гантели: <b>по ${best('pair')} кг</b></p>
    </section>
    <h2>Что ещё есть дома</h2>
    <div class="options">${equipmentToggles(inv)}</div>
    <button class="plain" data-act="reset" data-key="reset">Вернуть исходный набор</button>
  `;
}

const actions = {
  step: (state, value) => {
    const [id, dir] = value.split(':');
    const f = field(id, state.inventory);
    const n = f.get(state.inventory) + Number(dir) * f.step;
    f.set(state.inventory, Math.min(Math.max(n, 0), f.max));
    return inventoryChanged(state);
  },
  toggle: (state, id) => {
    state.inventory[id] = !state.inventory[id];
    return inventoryChanged(state);
  },
  reset: async (state, _, { ask }) => {
    if (await ask('Вернуть исходный набор?', 'Твои изменения инвентаря пропадут. Тренировки останутся.',
      [['yes', 'Вернуть', 'primary'], ['', 'Не надо']]) !== 'yes') return undefined;
    state.inventory = defaultInventory();
    return inventoryChanged(state) ?? 'Исходный набор восстановлен';
  },
};

export const inventoryScreen = { html, actions };
