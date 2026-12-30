import { currentProfile } from '../store.js';
import { solve, weightAbove, weightBelow, weightAtMost } from '../plates.js';
import { alternatives, prescription } from '../program.js';
import * as S from '../session.js';
import { inventoryChanged } from './inventory.js';
import { repsText } from './program.js';
import { plural } from '../progression.js';
import { kg, plateList, barCards, changeLists } from '../ui.js';

const EFFORTS = [['easy', 'Легко'], ['ok', 'Нормально'], ['hard', 'Тяжело']];
const PLACE = { barbell: 'кг вместе с грифом', single: 'кг, одна гантель', pair: 'кг, каждая гантель' };

const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function parts(state) {
  const p = currentProfile(state);
  const a = p.active;
  const item = S.currentItem(a);
  const ex = item && prescription(item.ex, item.role, p.goal);
  // Инвентарь могли изменить посреди тренировки: несобираемый вес не показываем.
  if (ex?.kind === 'load') item.load.kg = weightAtMost(ex.mode, state.inventory, item.load.kg);
  return { p, a, item, ex };
}

const bandsOf = (state, ex) => state.inventory[ex.bandSet] ?? [];
const bandName = (state, ex, id) => bandsOf(state, ex).find((b) => b.id === id)?.name ?? '';

export function loadText(state, ex, load) {
  if (ex.kind === 'load') return ex.mode === 'pair' ? `по ${kg(load.kg)} кг` : `${kg(load.kg)} кг`;
  if (ex.kind === 'band') return `резинка ${bandName(state, ex, load.band)}`;
  return '';
}

function previousText(state, p, ex) {
  const last = S.exerciseHistory(p, ex.id).at(-1);
  if (!last) return 'Раньше не делали';
  const reps = last.sets.map((s) => s.reps).join(', ');
  const load = loadText(state, ex, last);
  return `Прошлый раз: ${load ? `${load} × ` : ''}${reps}${ex.unit === 'sec' ? ' сек' : ''}`;
}

function platesHtml(state, ex, load) {
  if (ex.kind !== 'load') return '';
  const plan = solve(ex.mode, state.inventory, load.kg, state.rack);
  if (!plan.changes.length) {
    const sides = plan.bars.map((b) => (plan.rack[b].length ? `${plateList(plan.rack[b])} кг` : 'пусто'));
    return `<p class="muted center">Блины на месте. На сторону: ${[...new Set(sides)].join(' и ')}</p>`;
  }
  const anyLoaded = plan.changes.some((c) => c.remove.length || state.rack[c.bar].length);
  return barCards(plan) + (anyLoaded ? `<section class="card">${changeLists(plan.changes)}</section>` : '');
}

const effortHtml = (a) => {
  const set = a.last && a.items[a.last.item].log.at(-1);
  if (!set) return '';
  return `<section class="card"><h2>Как прошёл подход?</h2><div class="segments">
    ${EFFORTS.map(([id, t]) => `<button data-act="rate" data-key="r-${id}" data-value="${id}" aria-pressed="${set.effort === id}">${t}</button>`).join('')}
    </div></section>`;
};

const bigStep = (act, title, value, unit, down = true, up = true) => `
  <div class="weight"><button class="round" data-act="${act}" data-key="${act}-" data-value="-1" aria-label="${title}: меньше" ${down ? '' : 'disabled'}>−</button>
    <output><strong>${value}</strong>${unit}</output>
    <button class="round" data-act="${act}" data-key="${act}+" data-value="1" aria-label="${title}: больше" ${up ? '' : 'disabled'}>+</button></div>`;

function guideHtml({ p, a }) {
  const list = S.guideList(p);
  const now = list[a.guide.i];
  const warm = a.phase === 'warmup';
  const total = Math.round(list.reduce((s, i) => s + i.sec, 0) / 60);
  if (!a.guide.endsAt) {
    return `${topHtml(a)}<h1>${warm ? 'Разминка' : 'Заминка'}</h1>
      <p>${total} ${plural(total, 'минута', 'минуты', 'минут')}. Движения сменятся сами, по сигналу.</p>
      <ol class="list card">${list.map((i) => `<li>${i.name}</li>`).join('')}</ol>
      ${a.last ? '<button class="link" data-act="undo" data-key="undo">Отменить последний подход</button>' : ''}
      <div class="dock two"><button class="plain" data-act="skipGuide" data-key="sg">Пропустить</button>
        <button class="primary" data-act="startGuide" data-key="gg">Начать</button></div>`;
  }
  const next = list[a.guide.i + 1];
  return `${topHtml(a)}<p class="muted">${warm ? 'Разминка' : 'Заминка'}, ${a.guide.i + 1} из ${list.length}</p>
    <h1>${now.name}</h1><p>${now.cue}</p>
    <p class="timer" data-tick>${clock(a.guide.endsAt - Date.now())}</p>
    <p class="muted center">${next ? `Дальше: ${next.name.toLowerCase()}` : 'Это последнее движение'}</p>
    <div class="dock two"><button class="plain" data-act="skipGuide" data-key="sg">Закончить</button>
      <button class="primary" data-act="nextGuide" data-key="ng">Дальше</button></div>`;
}

const topHtml = (a) => `<div class="topbar"><button class="link" data-act="leave" data-key="leave">‹ Выйти</button>
  <span class="muted">${a.phase === 'work' || a.phase === 'rest' ? `Упражнение ${a.index + 1} из ${a.items.length}` : ''}</span></div>
  <progress max="${a.items.reduce((s, i) => s + i.sets, 0)}" value="${S.doneSets(a)}" aria-label="Тренировка"></progress>`;

function workHtml(state, { p, a, item, ex }) {
  const n = item.log.length;
  const sec = ex.unit === 'sec';
  const started = n > 0;
  const bands = ex.kind === 'band' ? bandsOf(state, ex) : [];
  const at = bands.findIndex((b) => b.id === item.load.band);
  const load = ex.kind === 'load'
    ? bigStep('kg', 'Вес', kg(item.load.kg), PLACE[ex.mode],
      weightBelow(ex.mode, state.inventory, item.load.kg) != null, weightAbove(ex.mode, state.inventory, item.load.kg) != null)
    : ex.kind === 'band'
      ? bigStep('band', 'Резинка', bands[at]?.name ?? '', bands[at]?.range || 'резинка', at > 0, at < bands.length - 1)
      : '';
  const unrated = a.last && a.last.item === a.index && item.first && ex.kind !== 'body' && !item.log.at(-1)?.effort;
  return `${topHtml(a)}
    <div><h1>${ex.name}</h1>
      <p><b>Подход ${n + 1} из ${item.sets}</b>, цель ${item.target[0] === item.target[1] ? item.target[0] : item.target.join('–')}${sec ? ' сек' : ''}${ex.each ? ' на каждую сторону' : ''}</p></div>
    ${unrated ? effortHtml(a) : ''}
    <p class="advice" aria-live="polite">${item.reason}</p>
    <div class="nums ${ex.kind === 'band' ? 'words' : ''}">${load}${bigStep('reps', sec ? 'Секунды' : 'Повторы', item.reps, sec ? 'секунд' : `${plural(item.reps, 'повтор', 'повтора', 'повторов')}${ex.each ? ' на сторону' : ''}`, item.reps > (sec ? 5 : 1))}</div>
    <p class="muted center">${previousText(state, p, ex)}</p>
    ${platesHtml(state, ex, item.load)}
    <section class="card"><h2>Как делать</h2><p>${ex.cue}</p>${a.index === 0 && !started && ex.kind === 'load' ? '<p>Перед первым подходом сделай 6–8 лёгких повторов без веса.</p>' : ''}${item.tempo ? '<p><b>Опускай вес 3 секунды.</b></p>' : ''}
      <a class="link start" href="#card/${ex.id}">Мышцы и техника ›</a></section>
    <div class="links">
      ${!started && alternatives(item.ex, p.program[a.day], state.inventory, p.limits).length
    ? '<button class="plain" data-act="swap" data-key="swap">Заменить</button>' : ''}
      <button class="plain" data-act="skip" data-key="skip">Пропустить</button>
      <button class="plain" data-act="pain" data-key="pain">Болит</button>
    </div>
    <div class="dock"><button class="primary" data-act="done" data-key="done">Готово</button></div>`;
}

function restHtml(state, { a, item, ex }) {
  const same = a.last?.item === a.index;
  return `${topHtml(a)}<h1 class="center">Отдых</h1>
    <p class="timer" data-tick role="timer">${clock(a.rest.endsAt - Date.now())}</p>
    ${effortHtml(a)}
    <section class="card"><p class="muted">Дальше</p><h2>${ex.name}</h2>
      <p>Подход ${item.log.length + 1} из ${item.sets}: ${[loadText(state, ex, item.load), `${item.reps}${ex.unit === 'sec' ? ' сек' : ` ${plural(item.reps, 'повтор', 'повтора', 'повторов')}`}`].filter(Boolean).join(', ')}</p>
      ${same && item.first && item.log.at(-1).effort && ex.kind !== 'body' ? `<p class="muted">${item.reason}</p>` : ''}</section>
    ${platesHtml(state, ex, item.load)}
    <button class="link" data-act="undo" data-key="undo">Отменить последний подход</button>
    <div class="dock two"><button class="plain" data-act="more" data-key="more">+30 секунд</button>
      <button class="primary" data-act="endRest" data-key="endRest">Начать</button></div>`;
}

function summaryHtml(state, { p, a }) {
  const mins = Math.max(1, Math.round((a.touchedAt - a.startedAt) / 60000));
  const n = S.doneSets(a);
  return `<h1>${n ? 'Тренировка сделана!' : 'Подходов не было'}</h1>
    <p>${n ? `${n} ${plural(n, 'подход', 'подхода', 'подходов')} за ${mins} мин.` : 'Записывать нечего, программа останется на этом же месте.'}</p>
    ${n ? `<section class="card">${a.items.filter((i) => i.log.length).map((i) => {
    const ex = prescription(i.ex, i.role, p.goal);
    const reps = i.log.map((s) => s.reps).join(', ');
    const load = loadText(state, ex, i.log.at(-1));
    return `<div class="row"><div>${ex.name}<small>${load ? `${load} × ` : ''}${reps}${ex.unit === 'sec' ? ' сек' : ''}</small></div></div>`;
  }).join('')}</section>` : ''}
    <div class="dock"><button class="primary" data-act="save" data-key="save">${n ? 'Сохранить' : 'Закрыть'}</button></div>`;
}

function html(state) {
  const v = parts(state);
  if (v.a.phase === 'warmup' || v.a.phase === 'cooldown') return guideHtml(v);
  if (v.a.phase === 'work') return workHtml(state, v);
  if (v.a.phase === 'rest') return restHtml(state, v);
  return summaryHtml(state, v);
}

/** Каждые четверть секунды: обновляет цифры, а по истечении времени идёт дальше. */
function tick(state, root) {
  const p = currentProfile(state);
  const a = p?.active;
  const endsAt = a?.rest?.endsAt ?? a?.guide?.endsAt;
  if (!endsAt) return false;
  const now = Date.now();
  if (now >= endsAt) {
    if (a.phase === 'rest') S.endRest(a);
    else S.nextGuide(p, now);
    return true;
  }
  const box = root.querySelector('[data-tick]');
  const text = clock(endsAt - now);
  if (box && box.textContent !== text) box.textContent = text;
  return false;
}

const act = (fn) => (state, value, ctx) => fn(parts(state), value, state, ctx);

function close(state, { go }) {
  const p = currentProfile(state);
  const w = S.saveWorkout(p, p.active.touchedAt);
  inventoryChanged(state);
  go('today');
  return w ? 'Тренировка сохранена' : undefined;
}

const actions = {
  startGuide: act(({ p }) => S.startGuide(p, Date.now())),
  nextGuide: act(({ p }) => S.nextGuide(p, Date.now())),
  skipGuide: act(({ p }) => S.skipGuide(p)),
  kg: act(({ item, ex }, dir, state) => {
    const next = (dir === '1' ? weightAbove : weightBelow)(ex.mode, state.inventory, item.load.kg);
    if (next != null) item.load.kg = next;
  }),
  band: act(({ item, ex }, dir, state) => {
    const bands = bandsOf(state, ex);
    const next = bands[bands.findIndex((b) => b.id === item.load.band) + Number(dir)];
    if (next) item.load.band = next.id;
  }),
  reps: act(({ item, ex }, dir) => {
    const step = ex.unit === 'sec' ? 5 : 1;
    item.reps = Math.min(Math.max(item.reps + Number(dir) * step, step), 300);
  }),
  done: act(({ p, item, ex }, _, state) => {
    if (ex.kind === 'load') state.rack = solve(ex.mode, state.inventory, item.load.kg, state.rack).rack;
    S.finishSet(p, Date.now());
  }),
  rate: act(({ p }, effort, state) => { S.rateLast(p, state.inventory, effort); }),
  undo: act(({ a }) => S.undoSet(a)),
  more: act(({ a }) => { a.rest.endsAt += 30000; }),
  endRest: act(({ a }) => S.endRest(a)),
  swap: act(({ p, a }, _, state) => {
    const next = S.swapExercise(p, state.inventory, a.day, a.index, Date.now());
    return next ? `Теперь: ${S.exerciseName(next)}` : 'Похожих упражнений нет';
  }),
  skip: act(async ({ a, item }, _, state, { ask }) => {
    if (item.log.length === 0 || await ask('Закончить это упражнение?', 'Сделанные подходы сохранятся.',
      [['yes', 'Перейти дальше', 'primary'], ['', 'Остаться']]) === 'yes') S.skipExercise(a);
  }),
  pain: act(async ({ p, a, item }, _, state, ctx) => {
    const canSwap = item.log.length === 0 && alternatives(item.ex, p.program[a.day], state.inventory, p.limits).length;
    const answer = await ctx.ask('Остановись и не терпи боль',
      'Жжение в мышцах проходит за минуту. Если боль острая, в суставе или спине, не проходит или что-то немеет, закончи тренировку и обратись к врачу. Боль в груди, нехватка воздуха или обморок: сразу звони 112.',
      [['stop', 'Закончить тренировку', 'primary'], [canSwap ? 'swap' : 'skip', canSwap ? 'Заменить упражнение' : 'Пропустить упражнение'], ['', 'Это просто усталость']]);
    if (answer === 'swap') return actions.swap(state, undefined, ctx);
    if (answer === 'skip') S.skipExercise(a);
    if (answer === 'stop') {
      Object.assign(a, { phase: 'summary', rest: null, guide: null, last: null });
    }
    return undefined;
  }),
  leave: act(async ({ a }, _, state, ctx) => {
    const answer = await ctx.ask('Выйти из тренировки?', 'Прогресс уже сохранён, можно вернуться позже.',
      [['pause', 'Сделать паузу', 'primary'], ['end', 'Закончить совсем'], ['', 'Остаться']]);
    if (answer === 'pause') ctx.go('today');
    if (answer === 'end') Object.assign(a, { phase: 'summary', rest: null, guide: null, last: null });
  }),
  save: (state, _, ctx) => close(state, ctx),
};

const step = (state) => {
  const a = currentProfile(state).active;
  return `${a.phase}-${a.index}-${a.guide?.i ?? ''}-${S.doneSets(a)}`;
};

export const workoutScreen = { html, actions, tick, step };
