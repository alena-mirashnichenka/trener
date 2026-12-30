// Калькулятор блинов.
//
// mode:  'barbell' (длинный гриф), 'single' (одна гантель), 'pair' (две одинаковые).
// rack:  что сейчас висит на КАЖДОЙ стороне каждого грифа, от середины к краю,
//        например { long: [], short0: [10, 2.5], short1: [5, 5, 2.5] }.
//
// Весы считаем в целых сотых килограмма, чтобы 1,25 складывалось без погрешностей.

const toUnits = (kg) => Math.round(kg * 100);
const toKg = (units) => units / 100;

export const BAR_KEYS = ['long', 'short0', 'short1'];
export const emptyRack = () => ({ long: [], short0: [], short1: [] });

function barByKey(inv, key) {
  return key === 'long' ? inv.longBar : inv.shortBars[key === 'short0' ? 0 : 1];
}

function usablePlates(inv) {
  return inv.plates
    .filter((p) => p.kg > 0 && p.count >= 2)
    .sort((a, b) => b.kg - a.kg);
}

// Все варианты загрузки одной стороны: сколько блинов каждого вида повесить.
// На вторую сторону уходит столько же, поэтому каждого вида берём не больше половины.
function sideLoads(plates, maxPerSide) {
  const out = [];
  const walk = (i, left, vec, sum) => {
    if (i === plates.length) {
      out.push({ vec: [...vec], sum });
      return;
    }
    const most = Math.min(left, Math.floor(plates[i].count / 2));
    for (let n = 0; n <= most; n++) {
      vec.push(n);
      walk(i + 1, left - n, vec, sum + n * toUnits(plates[i].kg));
      vec.pop();
    }
  };
  walk(0, maxPerSide, [], 0);
  return out;
}

// Map: общий вес -> варианты [{ ключ грифа: сколько каких блинов на сторону }]
function buildArrangements(mode, inv) {
  const plates = usablePlates(inv);
  const byTotal = new Map();
  const add = (total, loads) => {
    if (!byTotal.has(total)) byTotal.set(total, []);
    byTotal.get(total).push(loads);
  };
  const loadsOf = (key) => {
    const bar = barByKey(inv, key);
    if (!bar) return [];
    return sideLoads(plates, bar.maxPerSide)
      .map(({ vec, sum }) => ({ vec, total: toUnits(bar.kg) + 2 * sum }));
  };

  if (mode === 'barbell') {
    for (const l of loadsOf('long')) add(l.total, { long: l.vec });
  } else if (mode === 'single') {
    for (const key of ['short0', 'short1']) {
      for (const l of loadsOf(key)) add(l.total, { [key]: l.vec });
    }
  } else if (mode === 'pair') {
    const second = new Map();
    for (const l of loadsOf('short1')) {
      if (!second.has(l.total)) second.set(l.total, []);
      second.get(l.total).push(l.vec);
    }
    for (const a of loadsOf('short0')) {
      for (const b of second.get(a.total) ?? []) {
        // Один блин не может висеть на двух гантелях сразу.
        if (plates.every((p, i) => 2 * (a.vec[i] + b[i]) <= p.count)) {
          add(a.total, { short0: a.vec, short1: b });
        }
      }
    }
  } else {
    throw new Error(`Неизвестный режим: ${mode}`);
  }
  return { plates, byTotal };
}

const cache = new Map();
function arrangements(mode, inv) {
  const key = JSON.stringify([mode, inv.plates, inv.longBar, inv.shortBars]);
  if (!cache.has(key)) {
    if (cache.size > 30) cache.clear();
    cache.set(key, buildArrangements(mode, inv));
  }
  return cache.get(key);
}

/** Все веса, которые реально собрать, по возрастанию. */
export function listWeights(mode, inv) {
  return [...arrangements(mode, inv).byTotal.keys()].sort((a, b) => a - b).map(toKg);
}

export function maxWeight(mode, inv) {
  return listWeights(mode, inv).at(-1) ?? null;
}

/** Ближайший собираемый вес не больше kg (или самый лёгкий, если всё тяжелее). */
export function weightAtMost(mode, inv, kg) {
  const all = listWeights(mode, inv);
  return all.filter((w) => w <= kg + 1e-9).at(-1) ?? all[0] ?? null;
}

/** Следующий собираемый вес больше kg или null, если это максимум. */
export function weightAbove(mode, inv, kg) {
  return listWeights(mode, inv).find((w) => w > kg + 1e-9) ?? null;
}

/** Предыдущий собираемый вес меньше kg или null. */
export function weightBelow(mode, inv, kg) {
  return listWeights(mode, inv).filter((w) => w < kg - 1e-9).at(-1) ?? null;
}

/** Можно ли физически получить такое состояние грифов из имеющихся блинов. */
export function isRackPossible(rack, inv) {
  const used = new Map();
  for (const key of BAR_KEYS) {
    const side = rack?.[key];
    if (!Array.isArray(side)) return false;
    if (side.length > (barByKey(inv, key)?.maxPerSide ?? 0)) return false;
    for (const kg of side) used.set(toUnits(kg), (used.get(toUnits(kg)) ?? 0) + 2);
  }
  return [...used].every(([u, n]) => {
    const have = inv.plates
      .filter((p) => toUnits(p.kg) === u)
      .reduce((sum, p) => sum + p.count, 0);
    return n <= have;
  });
}

// Оставляем на грифе всё, что не мешает: самые внутренние блины, пока они нужны.
function placeSide(current, vec, plates) {
  const left = [...vec];
  const side = [];
  for (const kg of current) {
    const i = plates.findIndex((p) => p.kg === kg);
    if (i < 0 || left[i] === 0) break;
    left[i]--;
    side.push(kg);
  }
  const kept = side.length;
  plates.forEach((p, i) => {
    for (let n = 0; n < left[i]; n++) side.push(p.kg);
  });
  return { side, moves: current.length - kept + (side.length - kept) };
}

// Блины на грифах, которые сейчас не нужны, снимаем, только если их не хватает.
function keepOthers(keys, rack, plates, free) {
  if (keys.length === 0) return { kept: {}, moves: 0 };
  const [key, ...rest] = keys;
  const current = rack[key];
  let best = null;
  const left = [...free];
  for (let n = 0; n <= current.length; n++) {
    if (n > 0) {
      const i = plates.findIndex((p) => p.kg === current[n - 1]);
      if (i < 0) break;
      left[i] -= 2;
      if (left[i] < 0) break;
    }
    const tail = keepOthers(rest, rack, plates, left);
    const moves = current.length - n + tail.moves;
    if (!best || moves < best.moves) {
      best = { kept: { [key]: current.slice(0, n), ...tail.kept }, moves };
    }
  }
  return best;
}

/**
 * Как собрать вес kg. Возвращает null, если такой вес собрать нельзя.
 * Из равных наборов выбирает тот, где меньше перевешивать, затем где меньше блинов.
 */
export function solve(mode, inv, kg, rack = emptyRack()) {
  const { plates, byTotal } = arrangements(mode, inv);
  const options = byTotal.get(toUnits(kg));
  if (!options) return null;
  const start = isRackPossible(rack, inv) ? rack : emptyRack();

  const canUseFirst = options.some((o) => o.short0);
  let best = null;
  for (const loads of options) {
    const target = Object.keys(loads);
    const next = {};
    let moves = 0;
    let pieces = 0;
    const free = plates.map((p) => p.count);
    for (const key of target) {
      const placed = placeSide(start[key], loads[key], plates);
      next[key] = placed.side;
      moves += placed.moves;
      pieces += placed.side.length;
      loads[key].forEach((n, i) => { free[i] -= 2 * n; });
    }
    const others = keepOthers(BAR_KEYS.filter((k) => !target.includes(k)), start, plates, free);
    moves += others.moves;
    // Одну гантель собираем на первом грифе. Вторую берём, только если она уже готова.
    if (mode === 'single' && loads.short1 && canUseFirst && moves > 0) continue;
    if (!best || moves < best.moves || (moves === best.moves && pieces < best.pieces)) {
      best = { rack: { ...others.kept, ...next }, bars: target, moves, pieces };
    }
  }
  return {
    kg,
    bars: best.bars,
    rack: best.rack,
    moves: best.moves * 2, // две стороны
    changes: describeChanges(start, best.rack),
  };
}

/** Что снять и что повесить на каждую сторону, по грифам, где что-то меняется. */
export function describeChanges(before, after) {
  return BAR_KEYS.map((bar) => {
    const a = before[bar];
    const b = after[bar];
    let same = 0;
    while (same < a.length && same < b.length && a[same] === b[same]) same++;
    return { bar, remove: a.slice(same).reverse(), add: b.slice(same) };
  }).filter((c) => c.remove.length || c.add.length);
}
