// База упражнений. Порядок внутри группы = порядок предпочтения в программе.
//
// kind:      'load' (блины), 'band' (резинка), 'body' (вес тела)
// mode:      режим калькулятора блинов для 'load'
// bandSet:   какие резинки нужны для 'band'
// each:      делаем на каждую сторону по очереди
// unit:      'sec' - считаем секунды, а не повторы
// bodyShare: какая часть веса тела участвует в движении (для оценки шага веса)
// start:     осторожный первый вес для уровней 1, 2, 3 (не личные данные)
// level:     с какого уровня ставим в программу сами
// needs:     chair, sofa, step, doorAnchor (из инвентаря), 'chair|sofa' - подойдёт любое
// avoid:     при каких ограничениях не предлагаем: back, knee, shoulder
// main/help: основные и вспомогательные мышцы

export const GROUPS = {
  squat: 'Ноги', hinge: 'Задняя поверхность бедра', glute: 'Ягодицы', push: 'Грудь',
  vpush: 'Плечи', hpull: 'Спина', vpull: 'Широчайшие', side: 'Средние дельты',
  rear: 'Задние дельты', biceps: 'Бицепс', triceps: 'Трицепс', core: 'Пресс', calves: 'Икры',
};

const load = (mode, start, more = {}) => ({ kind: 'load', mode, start, ...more });
const band = (more = {}) => ({ kind: 'band', bandSet: 'longBands', ...more });
const body = (reps, more = {}) => ({ kind: 'body', reps, ...more });

const LIBRARY = {
  squat: {
    bulgarian: {
      name: 'Болгарский выпад', ...load('single', [0, 5, 10], { each: true, bodyShare: 0.8, level: 2 }),
      needs: ['chair|sofa'], avoid: ['knee'], main: ['quads', 'glutes'], help: ['hamstrings', 'adductors'],
      cue: 'Задняя нога на краю дивана или стула у стены, гантель у груди. Опускайся вниз, а не вперёд.',
    },
    goblet: {
      name: 'Присед с гантелью у груди', ...load('single', [5, 7.5, 12.5], { bodyShare: 0.75 }),
      avoid: ['knee'], main: ['quads', 'glutes'], help: ['adductors', 'abs'],
      cue: 'Держи гантель вертикально у груди. Садись между коленями, пятки на полу.',
    },
    'reverse-lunge': {
      name: 'Выпад назад', ...load('pair', [0, 2.5, 5], { each: true, bodyShare: 0.8 }),
      avoid: ['knee'], main: ['quads', 'glutes'], help: ['hamstrings', 'adductors'],
      cue: 'Шагни назад и опустись вниз. Вес на передней ноге, корпус ровный.',
    },
    'split-squat': {
      name: 'Сплит-присед', ...load('single', [0, 5, 10], { each: true, bodyShare: 0.8 }),
      avoid: ['knee'], main: ['quads', 'glutes'], help: ['hamstrings', 'adductors'],
      cue: 'Одна нога впереди, другая сзади, ступни на месте. Опускайся прямо вниз.',
    },
    'step-up': {
      name: 'Зашагивание на ступеньку', ...load('pair', [0, 2.5, 5], { each: true, bodyShare: 0.85 }),
      needs: ['step'], avoid: ['knee'], main: ['quads', 'glutes'], help: ['hamstrings', 'calves'],
      cue: 'Ступенька сухая и не шатается. Поднимайся за счёт верхней ноги, не отталкивайся нижней.',
    },
    'chair-squat': {
      name: 'Присед до стула', ...load('single', [0, 5, 7.5], { bodyShare: 0.75 }),
      needs: ['chair'], main: ['quads', 'glutes'], help: ['adductors'],
      cue: 'Стул у стены. Отведи таз назад, коснись стула и сразу встань.',
    },
    'band-squat': {
      name: 'Присед с резинкой', ...band({ bodyShare: 0.75 }),
      avoid: ['knee'], main: ['quads', 'glutes'], help: ['adductors'],
      cue: 'Встань на резинку, второй край положи на плечи. Поднимайся плавно.',
    },
  },
  hinge: {
    'rdl-bar': {
      name: 'Румынская тяга с грифом', ...load('barbell', [12.5, 20, 30], { bodyShare: 0.3 }),
      avoid: ['back'], main: ['hamstrings', 'glutes'], help: ['lower-back', 'forearms'],
      cue: 'Отводи таз назад, гриф скользит вдоль ног. Спина прямая, колени чуть согнуты.',
    },
    'rdl-db': {
      name: 'Румынская тяга с гантелями', ...load('pair', [5, 7.5, 12.5], { bodyShare: 0.3 }),
      avoid: ['back'], main: ['hamstrings', 'glutes'], help: ['lower-back', 'forearms'],
      cue: 'Отводи таз назад, гантели близко к ногам. Спина прямая.',
    },
    'rdl-single': {
      name: 'Румынская тяга на одной ноге', ...load('single', [2.5, 5, 7.5], { each: true, bodyShare: 0.4, level: 2 }),
      avoid: ['back'], main: ['hamstrings', 'glutes'], help: ['lower-back', 'abductors'],
      cue: 'Наклоняйся и отводи свободную ногу назад. Таз не разворачивай, можно держаться за стену.',
    },
    'pull-through': {
      name: 'Протяжка резинки между ног', ...band(),
      needs: ['doorAnchor'], main: ['glutes', 'hamstrings'], help: ['lower-back'],
      cue: 'Стань спиной к двери, резинка внизу. Отведи таз назад и выпрямись, сжав ягодицы.',
    },
  },
  glute: {
    'hip-thrust': {
      name: 'Ягодичный мост с опорой на диван', ...load('single', [5, 10, 15], { bodyShare: 0.4, level: 2 }),
      needs: ['sofa'], main: ['glutes'], help: ['hamstrings', 'quads'],
      cue: 'Лопатки на краю дивана, гантель на тазу. Поднимай таз, пока бёдра и корпус не станут одной линией.',
    },
    'bridge-db': {
      name: 'Ягодичный мост с гантелью', ...load('single', [5, 10, 15], { bodyShare: 0.35 }),
      main: ['glutes'], help: ['hamstrings'],
      cue: 'Лёжа на полу, гантель на тазу. Толкайся пятками и задержись наверху на секунду.',
    },
    'bridge-single': {
      name: 'Ягодичный мост на одной ноге', ...body([8, 15], { each: true }),
      main: ['glutes'], help: ['hamstrings', 'abs'],
      cue: 'Одна стопа на полу, вторая нога вытянута. Таз держи ровно.',
    },
    'bridge-band': {
      name: 'Ягодичный мост с короткой резинкой', ...band({ bandSet: 'shortBands' }),
      main: ['glutes'], help: ['abductors', 'hamstrings'],
      cue: 'Резинка чуть выше колен. Поднимай таз и разводи колени в стороны.',
    },
    'bridge-bar': {
      name: 'Ягодичный мост с грифом', ...load('barbell', [12.5, 20, 30], { bodyShare: 0.35, level: 3 }),
      main: ['glutes'], help: ['hamstrings'],
      cue: 'Подложи под гриф полотенце. Клади его на таз сидя, двумя руками, без рывка.',
    },
  },
  push: {
    'floor-press': {
      name: 'Жим гантелей лёжа на полу', ...load('pair', [2.5, 5, 10]),
      main: ['chest', 'triceps'], help: ['front-delts'],
      cue: 'Локти под углом 45° к телу. Коснись ими пола мягко и выжми гантели вверх.',
    },
    pushup: {
      name: 'Отжимания', ...body([5, 15], { level: 2 }),
      avoid: ['shoulder'], main: ['chest', 'triceps'], help: ['front-delts', 'abs'],
      cue: 'Тело как прямая доска. Локти направлены назад и в стороны под углом 45°.',
    },
    'pushup-incline': {
      name: 'Отжимания от дивана', ...body([6, 15]),
      needs: ['sofa'], avoid: ['shoulder'], main: ['chest', 'triceps'], help: ['front-delts', 'abs'],
      cue: 'Руки на краю дивана, тело прямое. Опускай грудь к краю.',
    },
    'floor-press-one': {
      name: 'Жим одной гантели лёжа на полу', ...load('single', [2.5, 5, 10], { each: true }),
      main: ['chest', 'triceps'], help: ['front-delts', 'abs'],
      cue: 'Свободную руку положи на пол. Не давай корпусу поворачиваться.',
    },
    'press-band-chest': {
      name: 'Жим резинки от груди', ...band(),
      main: ['chest', 'triceps'], help: ['front-delts'],
      cue: 'Резинка за спиной под лопатками, края в руках. Жми вперёд и медленно возвращай.',
    },
    'pushup-band': {
      name: 'Отжимания с резинкой', ...band({ level: 3 }),
      avoid: ['shoulder'], main: ['chest', 'triceps'], help: ['front-delts', 'abs'],
      cue: 'Резинка через спину, края прижаты ладонями. Тело прямое.',
    },
  },
  vpush: {
    'press-db': {
      name: 'Жим гантелей над головой', ...load('pair', [2.5, 5, 7.5]),
      avoid: ['shoulder'], main: ['front-delts', 'triceps'], help: ['side-delts', 'traps'],
      cue: 'Стоя, рёбра опущены, ягодицы напряжены. Жми вверх, не прогибая поясницу.',
    },
    'press-one': {
      name: 'Жим одной гантели над головой', ...load('single', [2.5, 5, 7.5], { each: true }),
      avoid: ['shoulder'], main: ['front-delts', 'triceps'], help: ['side-delts', 'abs'],
      cue: 'Стой ровно и не наклоняйся в сторону.',
    },
    'press-band': {
      name: 'Жим резинки над головой', ...band(),
      avoid: ['shoulder'], main: ['front-delts', 'triceps'], help: ['side-delts', 'traps'],
      cue: 'Встань на резинку, края у плеч. Жми вверх, поясницу не прогибай.',
    },
  },
  hpull: {
    'row-one': {
      name: 'Тяга гантели одной рукой', ...load('single', [5, 7.5, 12.5], { each: true }),
      needs: ['chair'], main: ['lats', 'upper-back'], help: ['biceps', 'rear-delts'],
      cue: 'Обопрись рукой о стул у стены. Тяни локоть к карману, спина прямая.',
    },
    'row-bar': {
      name: 'Тяга грифа в наклоне', ...load('barbell', [12.5, 17.5, 27.5]),
      avoid: ['back'], main: ['lats', 'upper-back'], help: ['biceps', 'rear-delts', 'lower-back'],
      cue: 'Наклонись с прямой спиной. Тяни гриф к низу живота, лопатки вместе.',
    },
    'row-band': {
      name: 'Тяга резинки сидя', ...band(),
      main: ['upper-back', 'lats'], help: ['biceps', 'rear-delts'],
      cue: 'Сидя на полу, резинка вокруг стоп. Тяни к животу и своди лопатки.',
    },
    'row-db': {
      name: 'Тяга двух гантелей в наклоне', ...load('pair', [5, 7.5, 12.5]),
      avoid: ['back'], main: ['lats', 'upper-back'], help: ['biceps', 'rear-delts', 'lower-back'],
      cue: 'Наклонись с прямой спиной. Тяни локти назад, а не в стороны.',
    },
  },
  vpull: {
    'pulldown-band': {
      name: 'Тяга резинки сверху', ...band(),
      needs: ['doorAnchor'], main: ['lats'], help: ['biceps', 'upper-back'],
      cue: 'На коленях, резинка закреплена вверху двери. Тяни локти вниз к рёбрам.',
    },
    pullover: {
      name: 'Пуловер с гантелью на полу', ...load('single', [2.5, 5, 10]),
      avoid: ['shoulder'], main: ['lats'], help: ['chest', 'triceps'],
      cue: 'Держи гантель двумя руками. Опускай за голову почти прямыми руками, поясница прижата.',
    },
    'straight-pulldown': {
      name: 'Тяга резинки прямыми руками', ...band(),
      needs: ['doorAnchor'], main: ['lats'], help: ['triceps', 'abs'],
      cue: 'Резинка закреплена вверху двери. Тяни прямыми руками к бёдрам, корпус неподвижен.',
    },
  },
  side: {
    lateral: {
      name: 'Разведение гантелей в стороны', ...load('pair', [0, 2.5, 5]),
      avoid: ['shoulder'], main: ['side-delts'], help: ['traps'],
      cue: 'Поднимай до уровня плеч, локти чуть согнуты. Без раскачки.',
    },
    'lateral-band': {
      name: 'Разведение резинки в стороны', ...band(),
      avoid: ['shoulder'], main: ['side-delts'], help: ['traps'],
      cue: 'Встань на резинку. Поднимай руки до уровня плеч и медленно опускай.',
    },
    'lateral-one': {
      name: 'Подъём одной гантели в сторону', ...load('single', [0, 2.5, 5], { each: true }),
      avoid: ['shoulder'], main: ['side-delts'], help: ['traps'],
      cue: 'Свободной рукой держись за стену. Поднимай до уровня плеча.',
    },
  },
  rear: {
    'pull-apart': {
      name: 'Растягивание резинки перед грудью', ...band(),
      main: ['rear-delts', 'upper-back'], help: ['traps'],
      cue: 'Руки перед собой, почти прямые. Растяни резинку в стороны и сведи лопатки.',
    },
    'rear-raise': {
      name: 'Разведение гантелей в наклоне', ...load('pair', [0, 2.5, 5]),
      avoid: ['back'], main: ['rear-delts'], help: ['upper-back', 'traps'],
      cue: 'Наклонись с прямой спиной. Разводи руки в стороны без рывка.',
    },
    'face-pull': {
      name: 'Тяга резинки к лицу', ...band(),
      needs: ['doorAnchor'], main: ['rear-delts', 'upper-back'], help: ['traps', 'biceps'],
      cue: 'Резинка на уровне лица. Тяни к лицу, локти в стороны и высоко.',
    },
  },
  biceps: {
    curl: {
      name: 'Сгибание рук с гантелями', ...load('pair', [2.5, 5, 7.5]),
      main: ['biceps'], help: ['forearms'],
      cue: 'Локти прижаты к корпусу. Опускай медленно, не раскачивайся.',
    },
    hammer: {
      name: 'Молотковые сгибания', ...load('pair', [2.5, 5, 7.5]),
      main: ['biceps', 'forearms'], help: [],
      cue: 'Ладони смотрят друг на друга. Локти неподвижны.',
    },
    'curl-band': {
      name: 'Сгибание рук с резинкой', ...band(),
      main: ['biceps'], help: ['forearms'],
      cue: 'Встань на резинку. Локти у корпуса, опускай медленно.',
    },
    'curl-bar': {
      name: 'Сгибание рук с грифом', ...load('barbell', [7.5, 10, 15]),
      main: ['biceps'], help: ['forearms'],
      cue: 'Хват на ширине плеч. Не помогай корпусом.',
    },
  },
  triceps: {
    'skull-floor': {
      name: 'Разгибание рук лёжа на полу', ...load('pair', [0, 2.5, 5]),
      main: ['triceps'], help: [],
      cue: 'Локти смотрят в потолок. Опускай гантели медленно по бокам от головы.',
    },
    'pushdown-band': {
      name: 'Разгибание рук с резинкой вниз', ...band(),
      needs: ['doorAnchor'], main: ['triceps'], help: [],
      cue: 'Резинка вверху двери. Локти у корпуса, разгибай руки до конца.',
    },
    'overhead-ext': {
      name: 'Разгибание рук из-за головы', ...load('single', [2.5, 5, 7.5]),
      avoid: ['shoulder'], main: ['triceps'], help: [],
      cue: 'Держи гантель двумя руками. Локти вперёд, поясницу не прогибай.',
    },
    'pushup-close': {
      name: 'Узкие отжимания', ...body([5, 15], { level: 2 }),
      avoid: ['shoulder'], main: ['triceps', 'chest'], help: ['front-delts', 'abs'],
      cue: 'Ладони под плечами, локти вдоль корпуса. Можно с колен.',
    },
  },
  core: {
    'dead-bug': {
      name: 'Мёртвый жук', ...body([6, 12], { each: true }),
      main: ['abs'], help: ['obliques'],
      cue: 'Лёжа на спине, поясница прижата. Опускай разные руку и ногу по очереди.',
    },
    plank: {
      name: 'Планка', ...body([20, 60], { unit: 'sec' }),
      main: ['abs'], help: ['obliques', 'glutes'],
      cue: 'На предплечьях, ягодицы напряжены. Таз не провисает.',
    },
    'side-plank': {
      name: 'Боковая планка', ...body([15, 45], { unit: 'sec', each: true }),
      avoid: ['shoulder'], main: ['obliques'], help: ['abs', 'abductors'],
      cue: 'Локоть под плечом, тело в одну линию. Таз держи высоко.',
    },
    crunch: {
      name: 'Скручивания', ...body([10, 20]),
      avoid: ['back'], main: ['abs'], help: ['obliques'],
      cue: 'Отрывай от пола только лопатки. Шею не тяни руками.',
    },
    pallof: {
      name: 'Жим резинки с удержанием корпуса', ...band({ each: true }),
      needs: ['doorAnchor'], main: ['obliques', 'abs'], help: [],
      cue: 'Стань боком к двери, резинка у груди. Выпрями руки и не давай корпусу повернуться.',
    },
  },
  calves: {
    'calf-one': {
      name: 'Подъём на носок одной ногой', ...load('single', [0, 5, 10], { each: true, bodyShare: 1 }),
      main: ['calves'], help: [],
      cue: 'Держись за стену. Поднимайся до конца и опускайся медленно.',
    },
    'calf-two': {
      name: 'Подъёмы на носки с гантелями', ...load('pair', [5, 7.5, 12.5], { bodyShare: 1 }),
      main: ['calves'], help: [],
      cue: 'Поднимайся до конца, наверху задержись на секунду.',
    },
  },
};

export const EXERCISES = {};
for (const [group, items] of Object.entries(LIBRARY)) {
  for (const [id, ex] of Object.entries(items)) {
    EXERCISES[id] = { id, group, level: 1, needs: [], avoid: [], ...ex };
  }
}

export const WARMUP = [
  { name: 'Шаг на месте', cue: 'Активно работай руками', sec: 60 },
  { name: 'Круги руками', cue: 'Вперёд, а с середины назад', sec: 45 },
  { name: 'Наклоны с прямой спиной', cue: 'Руки на бёдрах, отводи таз назад', sec: 45 },
  { name: 'Приседания без веса', cue: 'Неглубоко и плавно', sec: 45, avoid: ['knee'], instead: { name: 'Подъёмы на носки', cue: 'Держись за стену' } },
  { name: 'Мост на полу', cue: 'Лёжа на спине, поднимай таз', sec: 45 },
  { name: 'Сведение лопаток', cue: 'Стоя, тяни локти назад', sec: 45 },
];

export const COOLDOWN = [
  { name: 'Растяжка передней части бедра', cue: 'Стоя у стены, пятка к ягодице. На середине смени ногу', sec: 40, avoid: ['knee'], instead: { name: 'Растяжка икр у стены', cue: 'Пятка на полу. На середине смени ногу' } },
  { name: 'Растяжка задней части бедра', cue: 'Лёжа, подтяни прямую ногу. На середине смени', sec: 40 },
  { name: 'Растяжка ягодиц', cue: 'Лёжа, щиколотка на колене. На середине смени', sec: 40 },
  { name: 'Растяжка груди', cue: 'Сцепи руки за спиной и расправь плечи', sec: 30, avoid: ['shoulder'], instead: { name: 'Спокойное дыхание', cue: 'Лёжа на спине, выдох длиннее вдоха' } },
  { name: 'Поза ребёнка', cue: 'Таз к пяткам, руки вперёд, дыши спокойно', sec: 30, avoid: ['knee'], instead: { name: 'Колени к груди', cue: 'Лёжа на спине, дыши спокойно' } },
];

/** Подставляет щадящие движения, если есть ограничения. */
export const adapt = (list, limits) => list.map(({ avoid = [], instead, ...m }) =>
  (instead && avoid.some((a) => limits.includes(a)) ? { ...m, ...instead } : m));
