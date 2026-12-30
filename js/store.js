// Хранение данных в памяти телефона.
// Инвентарь и блины на грифах общие для дома, всё личное лежит внутри профиля.
import { defaultInventory } from './inventory.js';
import { emptyRack } from './plates.js';

const KEY = 'trainer:v1';
export const VERSION = 3;

const fresh = () => ({
  version: VERSION,
  inventory: defaultInventory(),
  rack: emptyRack(),
  calc: { mode: 'pair', kg: { barbell: 20, single: 10, pair: 10 } },
  profiles: [],
  current: null,
  draft: null, // незаконченная анкета
  backup: null, // { at, workouts } - когда сделана последняя копия и сколько тренировок в ней
});

/** Поля профиля, которых не было в первых версиях. */
export const newProfileParts = () => ({ history: [], measures: [], schedule: null, calendar: [], nextDay: 0, active: null });

/** Приводит сохранённые данные любой прошлой версии к текущей. */
export function upgrade(saved) {
  const base = fresh();
  if (!saved || typeof saved !== 'object' || !(saved.version >= 1)) return base;
  return {
    ...base, ...saved, version: VERSION,
    inventory: { ...base.inventory, ...saved.inventory },
    profiles: (saved.profiles ?? []).map((p) => ({ ...newProfileParts(), ...p })),
  };
}

export function load() {
  try {
    return upgrade(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    // Не затираем повреждённые данные: вдруг их удастся спасти.
    try { localStorage.setItem(`${KEY}:broken`, localStorage.getItem(KEY)); } catch { /* нет места */ }
    return fresh();
  }
}

/** Возвращает false, если телефон не дал сохранить. */
export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export const currentProfile = (state) => state.profiles.find((p) => p.id === state.current) ?? null;
