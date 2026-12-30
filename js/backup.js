// Резервная копия: все данные в одном файле.
// Файл приходит извне, поэтому при чтении берём из него только понятные поля.
import { EXERCISES } from './exercises.js';
import { defaultInventory, LIMITS } from './inventory.js';
import { emptyRack, isRackPossible } from './plates.js';
import { buildProgram, repairProgram } from './program.js';
import { MEASURES } from './progress.js';
import { VERSION, upgrade } from './store.js';
import { isoDay } from './session.js';

export const totalWorkouts = (state) => state.profiles.reduce((n, p) => n + p.history.length, 0);
export const backupName = (now) => `trener-${isoDay(now)}.txt`;

export function makeBackup(state, now) {
  const { draft, backup, ...data } = state;
  return JSON.stringify({ app: 'personal-trainer', savedAt: now, data }, null, 1);
}

const num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
const isDate = (v) => /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v));
const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const oneOf = (v, all, other) => (all.includes(v) ? v : other);

function cleanInventory(from) {
  const inv = defaultInventory();
  if (!from || typeof from !== 'object') return inv;
  for (const p of inv.plates) {
    const n = list(from.plates).find((x) => x.kg === p.kg)?.count;
    if (num(n, 0, LIMITS.plateCount)) p.count = Math.floor(n);
  }
  const bar = (to, src, perSide) => {
    if (num(src?.kg, 0, LIMITS.barKg)) to.kg = src.kg;
    if (num(src?.maxPerSide, 0, perSide)) to.maxPerSide = Math.floor(src.maxPerSide);
  };
  bar(inv.longBar, from.longBar, LIMITS.longPerSide);
  inv.shortBars.forEach((b) => bar(b, list(from.shortBars)[0], LIMITS.shortPerSide));
  for (const [k, v] of Object.entries(inv)) {
    if (typeof v === 'boolean' && typeof from[k] === 'boolean') inv[k] = from[k];
  }
  return inv;
}

function cleanRack(rack, inv) {
  try {
    const clean = emptyRack();
    for (const k of Object.keys(clean)) clean[k] = rack[k].map(Number);
    return isRackPossible(clean, inv) ? clean : emptyRack();
  } catch {
    return emptyRack();
  }
}

const cleanLoad = (e) => ({
  ...(num(e.kg, 0, 500) && { kg: e.kg }),
  ...(typeof e.band === 'string' && /^[a-z]+-\d$/.test(e.band) && { band: e.band }),
});

function cleanHistory(from) {
  return list(from).filter((w) => num(w.id, 1, 1e14) && isDate(w.date)).map((w) => ({
    id: w.id, date: w.date, day: /^[A-D](, [а-я]+)?$/.test(w.day) ? w.day : '', minutes: num(w.minutes, 1, 1e5) ? w.minutes : 1,
    entries: list(w.entries).filter((e) => EXERCISES[e.ex]).map((e) => ({
      ex: e.ex, ...cleanLoad(e), ...(e.tempo === true && { tempo: true }),
      sets: list(e.sets).filter((s) => num(s.reps, 1, 1000)).map((s) => ({
        ...cleanLoad(s), reps: s.reps, effort: oneOf(s.effort, ['easy', 'ok', 'hard'], null),
      })),
    })).filter((e) => e.sets.length),
  })).filter((w) => w.entries.length).sort((a, b) => a.id - b.id);
}

function cleanProfile(from, i, inventory) {
  const p = {
    id: /^p\d+$/.test(from.id) ? from.id : `p${i + 1}`,
    createdAt: num(from.createdAt, 1, 1e14) ? from.createdAt : 1,
    name: String(from.name ?? '').trim().slice(0, 30) || `Профиль ${i + 1}`,
    goal: oneOf(from.goal, ['muscle', 'strength', 'fatloss', 'health'], 'health'),
    level: oneOf(from.level, [1, 2, 3], 1),
    days: oneOf(from.days, [2, 3, 4], 3),
    minutes: oneOf(from.minutes, [30, 45, 60], 45),
    limits: ['back', 'knee', 'shoulder'].filter((x) => Array.isArray(from.limits) && from.limits.includes(x)),
    startKg: Object.fromEntries(Object.entries(from.startKg ?? {}).filter(([id, v]) => EXERCISES[id] && num(v, 0, 500))),
    history: cleanHistory(from.history),
    measures: list(from.measures).filter((m) => isDate(m.date)).map((m) => ({
      date: m.date, ...Object.fromEntries(Object.entries(MEASURES).filter(([k, r]) => num(m[k], r.min, r.max)).map(([k]) => [k, m[k]])),
    })).filter((m) => Object.keys(m).length > 1).sort((a, b) => (a.date < b.date ? -1 : 1)),
    schedule: null,
    calendar: list(from.calendar).filter((c) => /^[1-7]{1,7}@\d\d:\d\d$/.test(c.key))
      .map((c) => ({ key: c.key, state: oneOf(c.state, ['opened', 'added'], 'opened') })),
    active: null,
  };
  const weight = p.measures.findLast((m) => m.weight)?.weight;
  if (weight) p.bodyKg = weight;
  const slots = list(from.schedule?.slots).filter((s) => num(s.day, 1, 7) && /^([01]\d|2[0-3]):[0-5]\d$/.test(s.time))
    .map((s) => ({ day: Math.floor(s.day), time: s.time }));
  if (slots.length) p.schedule = { slots };

  const fresh = buildProgram(p, inventory);
  const saved = list(from.program).map((d, n) => ({
    name: fresh[n]?.name,
    slots: list(d.slots).filter((s) => EXERCISES[s.ex] && ['main', 'extra'].includes(s.role) && num(s.sets, 1, 10))
      .map((s) => ({ ex: s.ex, role: s.role, sets: Math.floor(s.sets) })),
  }));
  p.program = saved.length === fresh.length && saved.every((d) => d.slots.length >= 2) ? saved : fresh;
  repairProgram(p, inventory);
  p.nextDay = num(from.nextDay, 0, p.program.length - 1) ? Math.floor(from.nextDay) : 0;
  return p;
}

/** Возвращает { state, savedAt } или { error } понятными словами. */
export function readBackup(text) {
  let file;
  try {
    file = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return { error: 'Это не похоже на копию «Личного тренера»' };
  }
  const data = file?.data;
  if (file?.app !== 'personal-trainer' || !Array.isArray(data?.profiles)) {
    return { error: 'Это не похоже на копию «Личного тренера»' };
  }
  if (data.version > VERSION) return { error: 'Копия сделана в более новой версии. Сначала обнови приложение' };
  try {
    const old = upgrade(data);
    const inventory = cleanInventory(old.inventory);
    const profiles = list(old.profiles).map((p, i) => cleanProfile(p, i, inventory));
    if (!profiles.length) return { error: 'В этой копии нет ни одного профиля' };
    if (new Set(profiles.map((p) => p.id)).size !== profiles.length) profiles.forEach((p, i) => { p.id = `p${i + 1}`; });
    const state = {
      ...upgrade(null), inventory, profiles, rack: cleanRack(old.rack, inventory),
      current: profiles.some((p) => p.id === old.current) ? old.current : profiles[0].id,
    };
    const savedAt = num(file.savedAt, 1, 1e14) ? file.savedAt : null;
    state.backup = { at: savedAt ?? 1, workouts: totalWorkouts(state) };
    return { state, savedAt };
  } catch {
    return { error: 'Файл повреждён, прочитать его не получилось' };
  }
}
