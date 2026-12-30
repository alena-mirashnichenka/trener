// Составление программы под цель, уровень, дни, время, ограничения и инвентарь.
import { EXERCISES } from './exercises.js';
import { listWeights } from './plates.js';

const ALL = Object.values(EXERCISES);

// Повторы и отдых (в секундах) для главных и дополнительных упражнений.
export const SCHEMES = {
  muscle: { main: { reps: [8, 12], rest: 90 }, extra: { reps: [10, 15], rest: 60 } },
  strength: { main: { reps: [5, 8], rest: 150 }, extra: { reps: [8, 12], rest: 75 } },
  fatloss: { main: { reps: [10, 15], rest: 60 }, extra: { reps: [12, 18], rest: 45 } },
  health: { main: { reps: [10, 15], rest: 75 }, extra: { reps: [10, 15], rest: 60 } },
};

// Место в тренировке: группы по порядку предпочтения. Первые важнее, последние
// отпадают, если не хватает времени.
const slot = (role, ...groups) => ({ role, groups });
const m = (...g) => slot('main', ...g);
const x = (...g) => slot('extra', ...g);

const TEMPLATES = {
  2: [
    { name: 'A', slots: [m('squat', 'glute'), m('push'), m('hpull'), m('glute'), x('side', 'rear'), x('core'), x('triceps')] },
    { name: 'B', slots: [m('hinge', 'glute'), m('vpush', 'push'), m('vpull', 'hpull'), m('squat', 'glute'), x('biceps'), x('core'), x('rear')] },
  ],
  3: [
    { name: 'A', slots: [m('squat', 'glute'), m('push'), m('hpull'), m('glute'), x('side', 'rear'), x('core'), x('calves')] },
    { name: 'B', slots: [m('hinge', 'glute'), m('vpush', 'push'), m('vpull', 'hpull'), m('squat', 'glute'), x('biceps'), x('core'), x('rear')] },
    { name: 'C', slots: [m('squat', 'glute'), m('hpull'), m('push'), m('glute'), x('rear'), x('triceps'), x('core')] },
  ],
  4: [
    { name: 'A, ноги', slots: [m('squat', 'glute'), m('hinge', 'glute'), m('glute'), x('calves'), x('core'), x('squat', 'glute')] },
    { name: 'B, верх', slots: [m('push'), m('hpull'), m('vpush', 'push'), x('vpull', 'hpull'), x('biceps'), x('triceps'), x('side', 'rear')] },
    { name: 'C, ноги', slots: [m('hinge', 'glute'), m('squat', 'glute'), m('glute'), x('core'), x('calves'), x('core')] },
    { name: 'D, верх', slots: [m('hpull'), m('push'), x('side', 'rear'), x('rear'), x('triceps'), x('biceps'), x('vpull', 'hpull')] },
  ],
};

export const GUIDE_SECONDS = 480; // разминка и заминка вместе
const SETUP = 30;                 // перейти к упражнению и сменить блины
const MAX_ITEMS = { 30: 4, 45: 6, 60: 7 };

/** Есть ли всё нужное для упражнения и подходит ли оно под ограничения. */
export function isAvailable(ex, inv, limits = []) {
  if (ex.avoid.some((a) => limits.includes(a))) return false;
  if (!ex.needs.every((need) => need.split('|').some((n) => inv[n]))) return false;
  if (ex.kind === 'load') return listWeights(ex.mode, inv).length > 1; // не только пустой гриф
  if (ex.kind === 'band') {
    return Boolean(inv[ex.bandSet === 'longBands' ? 'hasLongBands' : 'hasShortBands'] && inv[ex.bandSet].length);
  }
  return true;
}

/** Повторы и отдых для упражнения с учётом цели. */
export function prescription(exId, role, goal) {
  const ex = EXERCISES[exId];
  const scheme = SCHEMES[goal][role];
  let [repMin, repMax] = ex.reps ?? scheme.reps;
  if (ex.kind === 'band' && repMin < 10) [repMin, repMax] = [10, 15];
  // Пока работает одна сторона, другая уже отдыхает.
  const rest = ex.each ? Math.max(scheme.rest - 30, 30) : scheme.rest;
  return { ...ex, repMin, repMax, rest };
}

export function slotSeconds({ ex, role, sets }, goal) {
  const p = prescription(ex, role, goal);
  const middle = (p.repMin + p.repMax) / 2;
  const work = (p.unit === 'sec' ? middle : middle * 3.5) * (p.each ? 2 : 1);
  return SETUP + sets * (work + p.rest);
}

export const dayMinutes = (day, goal) =>
  Math.round((GUIDE_SECONDS + day.slots.reduce((s, i) => s + slotSeconds(i, goal), 0)) / 60);

function choose(groups, { inventory, limits, level }, usedToday, usedBefore) {
  for (const group of groups) {
    const fit = ALL.filter((e) => e.group === group && !usedToday.has(e.id) && isAvailable(e, inventory, limits));
    const byLevel = fit.filter((e) => e.level <= level);
    const list = byLevel.length ? byLevel : fit;
    const pick = list.find((e) => !usedBefore.has(e.id)) ?? list[0];
    if (pick) return pick.id;
  }
  return null;
}

/** profile: { goal, level, days, minutes, limits } */
export function buildProgram(profile, inventory) {
  const { goal, level, minutes } = profile;
  const usedBefore = new Set();
  const wish = { inventory, limits: profile.limits, level };
  const budget = minutes * 60 - GUIDE_SECONDS;
  const mainSets = level === 1 ? 2 : 3;
  const mostSets = goal === 'strength' || level === 3 ? 4 : 3;

  return TEMPLATES[profile.days].map(({ name, slots }) => {
    const usedToday = new Set();
    let day = [];
    const time = () => day.reduce((s, i) => s + slotSeconds(i, goal), 0);
    for (const { role, groups } of slots) {
      if (day.length >= MAX_ITEMS[minutes]) break;
      const ex = choose(groups, wish, usedToday, usedBefore);
      if (!ex) continue;
      const item = { ex, role, sets: role === 'main' ? mainSets : 2 };
      // Три упражнения нужны в любом случае, остальные берём, пока хватает времени.
      if (day.length >= 3 && time() + slotSeconds(item, goal) > budget) continue;
      day.push(item);
      usedToday.add(ex);
      usedBefore.add(ex);
    }
    // Не укладываемся: по одному подходу убираем с конца.
    for (let i = day.length - 1; time() > budget && i >= 0; i--) {
      if (day[i].sets > 2) day[i].sets--;
    }
    // Осталось время: добавляем подходы, начиная с главных.
    for (const role of ['main', 'extra']) {
      for (const item of day.filter((i) => i.role === role)) {
        const top = role === 'main' ? mostSets : 3;
        while (item.sets < top) {
          item.sets++;
          if (time() > budget) { item.sets--; break; }
        }
      }
    }
    return { name, slots: day };
  });
}

// Тяги для спины взаимозаменяемы, остальные меняем внутри своей группы.
const BACK = ['vpull', 'hpull'];
export const isSimilar = (a, b) => a === b || (BACK.includes(a) && BACK.includes(b));

/** Похожие упражнения для замены, по кругу начиная со следующего. */
export function alternatives(exId, day, inventory, limits) {
  const group = ALL.filter((e) => isSimilar(e.group, EXERCISES[exId].group));
  const at = group.findIndex((e) => e.id === exId);
  const inDay = new Set(day.slots.map((s) => s.ex));
  return [...group.slice(at + 1), ...group.slice(0, at)]
    .filter((e) => !inDay.has(e.id) && isAvailable(e, inventory, limits))
    .map((e) => e.id);
}

/** Инвентарь изменился: меняем то, что больше не сделать. Возвращает число замен. */
export function repairProgram(profile, inventory) {
  let changed = 0;
  for (const day of profile.program) {
    day.slots = day.slots.filter((s) => {
      if (isAvailable(EXERCISES[s.ex], inventory, profile.limits)) return true;
      changed++;
      const [next] = alternatives(s.ex, day, inventory, profile.limits);
      if (next) s.ex = next;
      return Boolean(next);
    });
  }
  return changed;
}
