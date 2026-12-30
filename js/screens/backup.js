// Сохранить и восстановить все данные. Кнопки есть в настройках, на главной и в анкете.
import { backupName, makeBackup, readBackup, totalWorkouts } from '../backup.js';
import { giveFile, takeFile } from '../device.js';
import { plural } from '../progression.js';

const REMIND_AFTER = 6; // столько новых тренировок без копии

const trainings = (n) => `${n} ${plural(n, 'тренировка', 'тренировки', 'тренировок')}`;
const day = (ms) => new Date(ms).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s*г\.$/, '');

export const needsBackup = (state) => totalWorkouts(state) - (state.backup?.workouts ?? 0) >= REMIND_AFTER;

export function backupText(state) {
  if (!state.backup) return 'Копии ещё нет.';
  const fresh = Math.max(totalWorkouts(state) - state.backup.workouts, 0);
  return `Последняя копия: ${day(state.backup.at)}. ${fresh ? `С тех пор новое: ${trainings(fresh)}.` : 'Новых тренировок с тех пор не было.'}`;
}

export async function backup(state) {
  if (state.profiles.some((p) => p.active)) return 'Сначала закончи начатую тренировку, чтобы она попала в копию';
  const now = Date.now();
  if (!await giveFile(backupName(now), makeBackup(state, now))) return 'Копия не сохранена';
  state.backup = { at: now, workouts: totalWorkouts(state) };
  return 'Готово. Проверь, что файл сохранился';
}

export async function restore(state, _, { ask, go }) {
  const text = await takeFile();
  if (text === null) return undefined;
  const { error, state: next, savedAt } = readBackup(text);
  if (error) return error;
  const people = (s) => s.profiles.map((p) => `${p.name} (${trainings(p.history.length)})`).join(', ');
  const now = state.profiles.length
    ? ` Она заменит всё, что сейчас в телефоне: ${people(state)}. Вернуть это будет нельзя.` : '';
  const answer = await ask('Восстановить из копии?',
    `${savedAt ? `Копия от ${day(savedAt)}. ` : ''}В ней: ${people(next)}.${now}`,
    [['yes', 'Восстановить', state.profiles.length ? 'plain danger' : 'primary'], ['', 'Отмена', state.profiles.length ? 'primary' : 'plain']]);
  if (answer !== 'yes') return undefined;
  Object.assign(state, next);
  go('today');
  return 'Данные восстановлены';
}
