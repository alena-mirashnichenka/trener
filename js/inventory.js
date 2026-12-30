// Домашний инвентарь по умолчанию. Всё это можно изменить в настройках.
// Личных данных (рабочих весов, целей) здесь быть не должно.

export const DEFAULT_INVENTORY = {
  plates: [
    { kg: 10, count: 2 },
    { kg: 5, count: 4 },
    { kg: 2.5, count: 4 },
    { kg: 1.25, count: 6 },
  ],
  longBar: { kg: 7.5, maxPerSide: 8 },
  shortBars: [
    { kg: 0, maxPerSide: 3 },
    { kg: 0, maxPerSide: 3 },
  ],
  // Резинки идут от лёгкой к тугой.
  longBands: [
    { id: 'long-1', name: 'Жёлтая', range: '2–7 кг' },
    { id: 'long-2', name: 'Красная', range: '7–16 кг' },
    { id: 'long-3', name: 'Чёрная', range: '11–30 кг' },
    { id: 'long-4', name: 'Фиолетовая', range: '16–39 кг' },
    { id: 'long-5', name: 'Зелёная', range: '25–57 кг' },
  ],
  shortBands: [
    { id: 'short-1', name: '№1', range: '' },
    { id: 'short-2', name: '№2', range: '' },
    { id: 'short-3', name: '№3', range: '' },
    { id: 'short-4', name: '№4', range: '' },
  ],
  hasLongBands: true,
  hasShortBands: true,
  chair: true,
  sofa: true,
  step: true,
  doorAnchor: false,
};

export const LIMITS = {
  plateCount: 20,
  longPerSide: 12,
  shortPerSide: 6,
  barKg: 25,
};

export function defaultInventory() {
  return structuredClone(DEFAULT_INVENTORY);
}
