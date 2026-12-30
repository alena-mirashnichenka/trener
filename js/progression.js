// Советы: что делать на следующей тренировке и почему.
//
// exercise: { kind: 'load' | 'band' | 'body', mode, repMin, repMax, bodyShare, bandSet }
//   mode      - режим калькулятора блинов (для kind 'load')
//   bodyShare - какая часть веса тела участвует в движении (выпад ~0.8, жим 0)
//   bandSet   - 'longBands' или 'shortBands' (для kind 'band')
// history: тренировки этого упражнения от старых к новым:
//   { date: '2026-12-30', kg, band, tempo, sets: [{ reps, effort: 'easy' | 'ok' | 'hard' }] }

import { listWeights, weightAbove, weightBelow, weightAtMost } from './plates.js';

export const RULES = {
  failsBeforeDrop: 2,     // столько тренировок подряд не вышло - снижаем
  dropTo: 0.9,            // до 90% веса
  breakDays: 10,          // после такого перерыва возвращаемся мягко
  longBreakDays: 28,
  repCeiling: 20,         // больше повторов не просим, меняем темп
  bandExtraReps: 5,       // запас повторов, если тугая резинка уже не пошла
  defaultBodyKg: 60,      // если вес тела не указан
};

const fmt = (n) => String(n).replace('.', ',');

export function plural(n, one, few, many) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
}
const secWord = (n) => `${n} ${plural(n, 'секунда', 'секунды', 'секунд')}`;
const repsWord = (n) => `${n} ${plural(n, 'повтор', 'повтора', 'повторов')}`;
const daysWord = (n) => `${n} ${plural(n, 'день', 'дня', 'дней')}`;

const dayNumber = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
};

// Подходы с рабочим весом; разминочные и пробные с другим весом не считаем.
const working = (s) => s.sets.filter((x) =>
  (x.kg === undefined || x.kg === s.kg) && (x.band === undefined || x.band === s.band));
const lowest = (s) => Math.min(...s.sets.map((x) => x.reps));
const failed = (s, ex) => lowest(s) < ex.repMin;
const sameLoad = (a, b) => a.kg === b.kg && a.band === b.band;

function failsInRow(history, ex) {
  const last = history.at(-1);
  let n = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    if (!sameLoad(history[i], last) || !failed(history[i], ex)) break;
    n++;
  }
  return n;
}

// Сколько повторов с весом kg нужно, чтобы с весом next получилось repMin.
// Обычная формула оценки силы: сила = нагрузка × (1 + повторы / 30).
export function repsNeeded(kg, next, repMin, bodyPart = 0) {
  const ratio = (next + bodyPart) / (kg + bodyPart);
  if (!Number.isFinite(ratio)) return Infinity;
  return Math.ceil(30 * (ratio * (1 + repMin / 30) - 1) - 1e-9);
}

/**
 * Совет на следующую тренировку.
 * { action, kg, band, tempo, reps: [от, до], reason }
 */
export function recommend({ exercise: ex, inventory, history = [], today, startKg, startBand, bodyKg }) {
  const done = history.filter((s) => s.sets?.length).map((s) => ({ ...s, sets: working(s) }));
  const count = ex.unit === 'sec' ? secWord : repsWord;
  if (done.length === 0) return firstTime(ex, inventory, startKg, startBand);

  const last = done.at(-1);
  const load = currentLoad(ex, inventory, last);
  const range = [ex.repMin, ex.repMax];
  const away = today ? dayNumber(today) - dayNumber(last.date) : 0;

  // Инвентарь изменился, и прежний вес или резинка больше недоступны.
  if (load.changed) {
    return {
      action: 'adjust', ...load.value, reps: range,
      reason: 'Прошлый вариант из твоего инвентаря уже не собрать, поэтому беру ближайший полегче.',
    };
  }

  if (away > RULES.breakDays) {
    const lighter = easier(ex, inventory, load.value, away > RULES.longBreakDays ? 0.8 : RULES.dropTo);
    return {
      action: 'return', ...(lighter ?? load.value), reps: range,
      reason: lighter
        ? `Перерыв был ${daysWord(away)}, поэтому начнём чуть легче, чтобы не перегрузиться.`
        : `Перерыв был ${daysWord(away)}, поэтому сегодня без рекордов: оставь запас в 3 повтора.`,
    };
  }

  if (last.sets.length === 0) {
    return { action: 'start', ...load.value, reps: range, reason: 'Этот вариант подобран на прошлой тренировке.' };
  }

  const fails = failsInRow(done, ex);
  if (fails >= RULES.failsBeforeDrop) {
    const lighter = easier(ex, inventory, load.value, RULES.dropTo);
    const times = `${fails} ${plural(fails, 'тренировку', 'тренировки', 'тренировок')} подряд`;
    return lighter
      ? {
        action: 'drop', ...lighter, reps: range,
        reason: `${times} не выходит ${count(ex.repMin)}, поэтому немного снизим нагрузку и наберём заново.`,
      }
      : {
        action: 'easier', ...load.value, reps: range,
        reason: `${times} не выходит ${count(ex.repMin)}, а легче уже некуда: попробуй более лёгкий вариант упражнения.`,
      };
  }
  if (fails > 0) {
    return {
      action: 'repeat', ...load.value, reps: range,
      reason: `В прошлый раз вышло меньше ${ex.repMin} ${ex.unit === 'sec' ? 'секунд' : 'повторов'}. Так бывает, попробуем ещё раз без изменений.`,
    };
  }

  const low = lowest(last);
  const top = low >= ex.repMax;
  if (top && last.sets.at(-1).effort === 'hard' && low === ex.repMax) {
    return {
      action: 'confirm', ...load.value, reps: [ex.repMax, ex.repMax],
      reason: `${count(ex.repMax)} есть, но было тяжело. Повторим и потом прибавим.`,
    };
  }
  if (!top) {
    const goal = Math.min(low + (ex.unit === 'sec' ? 5 : 1), ex.repMax);
    return {
      action: 'reps', ...load.value, reps: [goal, ex.repMax],
      reason: ex.unit === 'sec'
        ? `Цель сегодня: ${count(goal)} в каждом подходе.`
        : `Сначала растим повторы: цель ${count(goal)} в каждом подходе, потом усложним.`,
    };
  }

  if (ex.kind === 'band') return afterTopBand(ex, inventory, done, load.value, low);
  if (ex.kind === 'body') return afterTopBody(ex, low);
  return afterTopLoad(ex, inventory, last, load.value, low, bodyKg);
}

function firstTime(ex, inv, startKg, startBand) {
  const reps = [ex.repMin, ex.repMax];
  if (ex.kind === 'body') {
    return { action: 'start', reps, reason: 'Первый раз: остановись, когда в запасе останется 2–3 повтора.' };
  }
  if (ex.kind === 'band') {
    const bands = inv[ex.bandSet] ?? [];
    const band = (bands.find((b) => b.id === startBand) ?? bands[0])?.id ?? null;
    return { action: 'start', band, reps, reason: 'Первый раз: начнём с лёгкой резинки и проверим технику.' };
  }
  if (startKg != null) {
    return {
      action: 'start', kg: weightAtMost(ex.mode, inv, startKg), reps,
      reason: 'Начинаем с веса, который ты уже знаешь.',
    };
  }
  return {
    action: 'start', kg: listWeights(ex.mode, inv)[0] ?? null, reps,
    reason: 'Первый раз: начнём с самого лёгкого и прибавим, пока в запасе не останется 2–3 повтора.',
  };
}

function currentLoad(ex, inv, last) {
  if (ex.kind === 'load') {
    const kg = weightAtMost(ex.mode, inv, last.kg);
    return { value: { kg }, changed: kg !== last.kg };
  }
  if (ex.kind === 'band') {
    const bands = inv[ex.bandSet] ?? [];
    const found = bands.some((b) => b.id === last.band);
    return { value: { band: found ? last.band : bands[0]?.id ?? null }, changed: !found };
  }
  return { value: {}, changed: false };
}

function easier(ex, inv, value, share) {
  if (ex.kind === 'load') {
    const below = weightBelow(ex.mode, inv, value.kg);
    if (below == null) return null;
    return { kg: Math.min(below, weightAtMost(ex.mode, inv, value.kg * share)) };
  }
  if (ex.kind === 'band') {
    const bands = inv[ex.bandSet] ?? [];
    const i = bands.findIndex((b) => b.id === value.band);
    return i > 0 ? { band: bands[i - 1].id } : null;
  }
  return null;
}

function afterTopLoad(ex, inv, last, value, low, bodyKg) {
  const reps = [ex.repMin, ex.repMax];
  const next = weightAbove(ex.mode, inv, value.kg);
  if (next == null) {
    return low < RULES.repCeiling
      ? {
        action: 'more-reps', ...value, reps: [low + 1, RULES.repCeiling],
        reason: `${fmt(value.kg)} кг это максимум из твоих блинов, поэтому добавляем повторы.`,
      }
      : {
        action: 'tempo', ...value, tempo: true, reps,
        reason: 'Блины закончились, поэтому усложняем иначе: опускай вес 3 секунды или добавь резинку.',
      };
  }

  // Для двух гантелей kg - это вес одной, поэтому на каждую приходится половина тела.
  const bodyPart = (ex.bodyShare ?? 0) * (bodyKg ?? RULES.defaultBodyKg) / (ex.mode === 'pair' ? 2 : 1);
  const need = repsNeeded(value.kg, next, ex.repMin, bodyPart);
  // С нуля сравнивать не с чем: пустой гриф просто меняем на самый лёгкий вес.
  const ready = value.kg + bodyPart === 0 || low >= need || last.tempo;
  if (ready) {
    return {
      action: 'increase', kg: next, reps,
      reason: `Верхняя граница повторов взята, поэтому прибавляем минимальный шаг: ${fmt(next - value.kg)} кг.`,
    };
  }
  if (low < RULES.repCeiling) {
    const goal = Math.min(need, RULES.repCeiling);
    return {
      action: 'more-reps', ...value, reps: [low + 1, goal],
      reason: `Следующий вес, который можно собрать, сразу ${fmt(next)} кг. Это большой шаг, поэтому сначала дойди до ${goal} повторов.`,
    };
  }
  return {
    action: 'tempo', ...value, tempo: true, reps,
    reason: `До ${fmt(next)} кг шаг большой. Оставь вес, но опускай его 3 секунды или добавь лёгкую резинку.`,
  };
}

function afterTopBand(ex, inv, done, value, low) {
  const bands = inv[ex.bandSet] ?? [];
  const next = bands[bands.findIndex((b) => b.id === value.band) + 1];
  if (!next) {
    return low < RULES.repCeiling
      ? {
        action: 'more-reps', ...value, reps: [low + 1, RULES.repCeiling],
        reason: 'Это самая тугая резинка, поэтому добавляем повторы.',
      }
      : {
        action: 'tempo', ...value, tempo: true, reps: [ex.repMin, ex.repMax],
        reason: 'Это самая тугая резинка, поэтому возвращай её медленно, 3 секунды.',
      };
  }
  const goal = ex.repMax + RULES.bandExtraReps;
  const tooHardBefore = done.some((s) => s.band === next.id && failed(s, ex));
  if (tooHardBefore && low < goal) {
    return {
      action: 'more-reps', ...value, reps: [low + 1, goal],
      reason: `Следующая резинка в прошлый раз не пошла, поэтому сначала дойди до ${goal} повторов с этой.`,
    };
  }
  return {
    action: 'increase', band: next.id, reps: [ex.repMin, ex.repMax],
    reason: `Верхняя граница повторов взята, пора брать следующую резинку: ${next.name}.`,
  };
}

function afterTopBody(ex, low) {
  return ex.unit !== 'sec' && low < RULES.repCeiling
    ? {
      action: 'more-reps', reps: [low + 1, RULES.repCeiling],
      reason: 'Верхняя граница взята: добавь повторы или перейди к варианту сложнее.',
    }
    : {
      action: 'harder', reps: [ex.repMin, ex.repMax],
      reason: `${ex.unit === 'sec' ? secWord(low) : repsWord(low)} это уже легко, пора взять вариант упражнения сложнее.`,
    };
}

/**
 * Подбор нагрузки на первой тренировке: что делать после очередного подхода.
 * load: { kg } или { band }. done: true - рабочий вариант найден.
 */
export function calibrate({ exercise: ex, inventory, load, reps, effort }) {
  if (effort === 'hard' || reps < ex.repMin) {
    const down = easier(ex, inventory, load, 1);
    return down
      ? { load: down, done: true, reason: 'Это тяжеловато, поэтому дальше на шаг легче.' }
      : { load, done: true, reason: 'Легче уже нечего взять: сделай меньше повторов или замени упражнение.' };
  }
  if (effort === 'easy') {
    const up = harder(ex, inventory, load);
    return up
      ? { load: up, done: false, reason: 'Было легко, поэтому прибавляем.' }
      : { load, done: true, reason: 'Тяжелее в твоём инвентаре нет, работаем с этим.' };
  }
  return { load, done: true, reason: 'В самый раз, это твоя рабочая нагрузка.' };
}

function harder(ex, inv, value) {
  if (ex.kind === 'load') {
    const next = weightAbove(ex.mode, inv, value.kg);
    // Не больше +25% за раз, но хотя бы один шаг.
    return next == null ? null : { kg: Math.max(next, weightAtMost(ex.mode, inv, value.kg * 1.25)) };
  }
  const bands = inv[ex.bandSet] ?? [];
  const next = bands[bands.findIndex((b) => b.id === value.band) + 1];
  return next ? { band: next.id } : null;
}
