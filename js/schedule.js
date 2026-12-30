// Расписание тренировок и ссылка для Google Календаря.
//
// profile.schedule = { slots: [{ day: 1..7, time: '19:00' }] }, 1 - понедельник
// profile.calendar = [{ key, state: 'opened' | 'added' }]
//   Приложение не видит чужой календарь. Поэтому оно запоминает, какие серии туда уже
//   отправлены, и не даёт добавить их второй раз случайно.

export const DAYS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const USUAL = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5] };

export const usualSlots = (days) => (USUAL[days] ?? USUAL[3]).map((day) => ({ day, time: '19:00' }));

/** Дни с одинаковым временем - одна повторяющаяся серия в календаре. */
export function seriesOf(schedule) {
  const byTime = new Map();
  for (const { day, time } of [...(schedule?.slots ?? [])].sort((a, b) => a.day - b.day)) {
    byTime.set(time, [...(byTime.get(time) ?? []), day]);
  }
  return [...byTime].map(([time, days]) => ({ time, days, key: `${days.join('')}@${time}` }));
}

export function parseKey(key) {
  const [days, time] = key.split('@');
  return { key, time, days: [...days].map(Number) };
}
export const seriesText = ({ days, time }) => `${days.map((d) => DAYS[d - 1]).join(', ')} в ${time}`;
export const scheduleText = (schedule) => seriesOf(schedule).map(seriesText).join('; ');

/** Ближайшее время из серии, строго позже now. */
export function nextDate({ days, time }, now) {
  const [h, m] = time.split(':').map(Number);
  const from = new Date(now);
  for (let i = 0; i <= 7; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, h, m);
    if (days.includes(d.getDay() || 7) && d.getTime() > now) return d;
  }
  return null;
}

export function nextSession(schedule, now) {
  const all = seriesOf(schedule).map((s) => nextDate(s, now)).filter(Boolean);
  return all.length ? new Date(Math.min(...all)) : null;
}

const two = (n) => String(n).padStart(2, '0');
// Время без отметки UTC: календарь понимает его как местное в часовом поясе ctz,
// поэтому перевод часов не сдвигает тренировку.
const stamp = (d) => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}T${two(d.getHours())}${two(d.getMinutes())}00`;

export function googleUrl(series, { minutes, now, zone, appUrl = '' }) {
  const start = nextDate(series, now);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate(), start.getHours(), start.getMinutes() + minutes);
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: 'Тренировка',
    dates: `${stamp(start)}/${stamp(end)}`,
    ctz: zone,
    recur: `RRULE:FREQ=WEEKLY;BYDAY=${series.days.map((d) => CODES[d - 1]).join(',')}`,
    details: `Открой приложение «Личный тренер», следующая тренировка уже ждёт.${appUrl ? `\n${appUrl}` : ''}`,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** Без входа в Google ссылка выше ведёт на рекламу календаря. Эта сначала просит войти. */
export const loginUrl = (url) => `https://accounts.google.com/ServiceLogin?service=cl&continue=${encodeURIComponent(url)}`;

/**
 * Что показать про календарь. По порядку важности:
 *   ask   - серию открывали, но не ответили, сохранилась ли она
 *   stale - в календаре лежит старое расписание, его надо удалить до добавления нового
 *   add   - серии, которых в календаре ещё нет
 */
export function calendarPlan(profile) {
  const sent = profile.calendar ?? [];
  const want = seriesOf(profile.schedule);
  const keys = want.map((s) => s.key);
  return {
    ask: sent.filter((c) => c.state === 'opened').map((c) => parseKey(c.key)),
    stale: sent.filter((c) => c.state === 'added' && !keys.includes(c.key)).map((c) => parseKey(c.key)),
    add: want.filter((s) => !sent.some((c) => c.key === s.key)),
    done: want.filter((s) => sent.some((c) => c.key === s.key && c.state === 'added')),
  };
}

export function mark(profile, key, state) {
  profile.calendar = (profile.calendar ?? []).filter((c) => c.key !== key);
  if (state) profile.calendar.push({ key, state });
}
