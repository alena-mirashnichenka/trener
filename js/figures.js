// Рисунки упражнений: начало и конец движения. Нарисованы специально для этого
// приложения, чужих изображений здесь нет.
//
// Поза задаётся точками: таз, плечо, кисть, щиколотка. Локоть и колено вычисляются
// по длине костей, поэтому пропорции тела везде одинаковые.

const FLOOR = 150;
const ARM = [28, 26];
const LEG = [44, 42];

const f = (n) => Math.round(n * 10) / 10;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];

// Сустав между a и c. bend: +1 или -1, в какую сторону сгибается.
function joint(a, c, [l1, l2], bend) {
  const dx = c[0] - a[0];
  const dy = c[1] - a[1];
  const full = Math.hypot(dx, dy) || 1;
  const d = Math.min(Math.max(full, Math.abs(l1 - l2) + 0.5), l1 + l2 - 0.01);
  const ux = dx / full;
  const uy = dy / full;
  const along = (d * d + l1 * l1 - l2 * l2) / (2 * d);
  const side = Math.sqrt(Math.max(l1 * l1 - along * along, 0)) * bend;
  const mid = [a[0] + ux * along + uy * side, a[1] + uy * along - ux * side];
  return { mid, end: [a[0] + ux * d, a[1] + uy * d] };
}

const line = (pts, w, color) =>
  `<polyline points="${pts.map((p) => p.map(f).join(',')).join(' ')}" fill="none" stroke="var(${color})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const circle = ([x, y], r, color, extra = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="var(${color})"${extra}/>`;
const rect = (x, y, w, h, color, r = 3) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${r}" fill="var(${color})"/>`;

function dumbbell([x, y], look, far) {
  const color = far ? '--fig-gear2' : '--fig-gear';
  if (look === 'end') return circle([x, y], 9, color) + circle([x, y], 2.5, '--fig-bg');
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${look})">${rect(-13, -1.5, 26, 3, color, 1)}${rect(-14, -7, 7, 14, color, 2)}${rect(7, -7, 7, 14, color, 2)}</g>`;
}
const plate = (p) => circle(p, 17, '--fig-gear') + circle(p, 3, '--fig-bg');

const PROPS = {
  sofaL: () => rect(-26, 74, 18, 76, '--fig-prop', 7) + rect(-12, 108, 60, 42, '--fig-prop', 6),
  sofaR: () => rect(186, 74, 18, 76, '--fig-prop', 7) + rect(130, 108, 60, 42, '--fig-prop', 6),
  chairL: () => rect(24, 108, 42, 5, '--fig-prop') + rect(22, 62, 5, 88, '--fig-prop') + rect(60, 110, 5, 40, '--fig-prop'),
  chairR: () => rect(126, 108, 42, 5, '--fig-prop') + rect(165, 62, 5, 88, '--fig-prop') + rect(128, 110, 5, 40, '--fig-prop'),
  step: () => rect(100, 126, 66, 24, '--fig-prop', 2),
  wallR: () => rect(134, -40, 6, 190, '--fig-prop', 1),
  doorL: () => rect(4, -52, 7, 202, '--fig-prop', 1),
  doorR: () => rect(158, -52, 7, 202, '--fig-prop', 1),
};
const PROP_BOX = {
  sofaL: [-26, 48, 74], sofaR: [130, 204, 74], chairL: [22, 66, 62], chairR: [126, 170, 62],
  step: [100, 166, 126], wallR: [134, 140, -30], doorL: [4, 11, -46], doorR: [158, 165, -46],
};

// Вид сбоку.
function side(p, shared) {
  const o = { ...shared, ...p };
  const pts = [];
  const { hip, sh } = o;
  const near = joint(hip, o.foot, LEG, o.kn ?? 1);
  const far = joint(hip, o.foot2 ?? add(o.foot, [7, -2]), LEG, o.kn2 ?? o.kn ?? 1);
  const elbow = o.elbow ?? null;
  const arm = elbow ? { mid: elbow, end: o.hand } : joint(sh, o.hand, ARM, o.el ?? -1);
  const farHand = o.hand2 ?? add(o.hand, [5, -1]);
  const arm2 = o.elbow2 ? { mid: o.elbow2, end: farHand } : joint(sh, farHand, ARM, o.el2 ?? o.el ?? -1);
  const len = Math.hypot(sh[0] - hip[0], sh[1] - hip[1]) || 1;
  const head = o.head ?? [sh[0] + ((sh[0] - hip[0]) / len) * 19 + 2, sh[1] + ((sh[1] - hip[1]) / len) * 19];
  const leg = (j, toe, color) => line([hip, j.mid], 13, color) + line([j.mid, j.end], 10, color) + line([j.end, add(j.end, toe)], 6, color);
  const hands = (j, color) => line([sh, j.mid], 9, color) + line([j.mid, j.end], 7.5, color);

  const point = { hand: arm.end, hand2: arm2.end, foot: near.end, sh, hip, knee: near.mid };
  const bands = (o.band ?? []).map((path) => line(path.map((q) => point[q] ?? q), 3.5, '--fig-band')).join('');
  const kneeBand = o.kneeBand ? line([add(near.mid, [-9, 4]), add(near.mid, [-4, 9])], 5, '--fig-band') : '';

  let gear = '';
  let gear2 = '';
  if (o.bar) gear = plate(arm.end);
  if (o.pair !== undefined) { gear = dumbbell(arm.end, o.pair); gear2 = dumbbell(arm2.end, o.pair, true); }
  if (o.one !== undefined) gear = dumbbell(o.at ?? arm.end, o.one);
  if (o.at && o.bar) gear = plate(o.at);

  pts.push(hip, sh, near.mid, near.end, far.mid, far.end, arm.mid, arm.end, arm2.mid, arm2.end,
    add(head, [-10, -10]), add(head, [10, 10]), add(near.end, o.toe ?? [14, 3]));
  if (o.pair !== undefined || o.one !== undefined) pts.push(add(o.at ?? arm.end, [-14, -14]), add(o.at ?? arm.end, [14, 14]));
  if (o.bar) pts.push(add(o.at ?? arm.end, [-17, -17]), add(o.at ?? arm.end, [17, 17]));
  for (const path of o.band ?? []) for (const q of path) if (Array.isArray(q)) pts.push(q);

  const svg = gear2 + leg(far, o.toe2 ?? o.toe ?? [14, 3], '--fig-far') + hands(arm2, '--fig-far')
    + line([hip, sh], 19, '--fig-body') + circle(head, 10, '--fig-body')
    + (o.bandBehind ? bands : '') + leg(near, o.toe ?? [14, 3], '--fig-near') + kneeBand
    + (o.gearUnder ? gear : '') + hands(arm, '--fig-near') + (o.gearUnder ? '' : gear) + (o.bandBehind ? '' : bands);
  return { svg, pts };
}

// Вид спереди. hands и feet: [левая, правая] относительно середины.
function front(p, shared) {
  const o = { x: 90, sh: 10, hip: 60.3, feet: [[-13, 146], [13, 146]], ...shared, ...p };
  const at = ([x, y]) => [o.x + x, y];
  const shs = [at([-16, o.sh]), at([16, o.sh])];
  const hips = [at([-8, o.hip]), at([8, o.hip])];
  const feet = o.feet.map(at);
  const arms = o.hands.map((h, i) => joint(shs[i], at(h), o.short ? [20, 18] : ARM, (i ? 1 : -1) * (o.el ?? 1)));
  const legs = feet.map((q, i) => joint(hips[i], q, LEG, i ? 1 : -1));
  const head = at([0, o.bent ? o.sh + 4 : o.sh - 21]);
  const torso = `<path d="M${f(shs[0][0])},${o.sh} L${f(shs[1][0])},${o.sh} L${f(hips[1][0])},${o.hip} L${f(hips[0][0])},${o.hip}Z" fill="var(--fig-body)" stroke="var(--fig-body)" stroke-width="13" stroke-linejoin="round"/>`;
  const point = { l: arms[0].end, r: arms[1].end, fl: feet[0], fr: feet[1] };
  const bands = (o.band ?? []).map((path) => line(path.map((q) => point[q] ?? at(q)), 3.5, '--fig-band')).join('');
  const gear = (o.db ?? []).map((k) => dumbbell(point[k], o.look ?? 'end')).join('');
  const pts = [...arms.flatMap((a) => [a.mid, a.end]), ...feet, add(head, [-10, -12]), add(head, [10, 10]),
    ...(o.db ?? []).flatMap((k) => [add(point[k], [-12, -12]), add(point[k], [12, 12])]),
    ...(o.band ?? []).flat().filter(Array.isArray).map(at)];
  const svg = legs.map((l, i) => line([hips[i], l.mid], 13, '--fig-near') + line([l.mid, l.end], 10, '--fig-near')
      + line([l.end, add(l.end, [i ? 6 : -6, 3])], 6, '--fig-near')).join('')
    + torso + arms.map((a, i) => line([shs[i], a.mid], 9, '--fig-near') + line([a.mid, a.end], 7.5, '--fig-near')).join('')
    + circle(head, 10.5, o.bent ? '--fig-near' : '--fig-body') + gear + bands;
  return { svg, pts };
}

// Вид сверху, только для жима резинки с удержанием корпуса.
function top(p) {
  const y = 96 - p.reach;
  const svg = rect(4, 20, 7, 110, '--fig-prop', 1)
    + line([[11, y], [100, y]], 3.5, '--fig-band')
    + line([[76, 100], [124, 100]], 24, '--fig-body')
    + line([[76, 98], [p.reach > 30 ? 84 : 72, (y + 98) / 2], [98, y]], 9, '--fig-near')
    + line([[124, 98], [p.reach > 30 ? 116 : 128, (y + 98) / 2], [102, y]], 9, '--fig-near')
    + circle([100, 98], 12, '--fig-near');
  return { svg, pts: [[4, 24], [146, 124]] };
}

const STAND = { hip: [90, 60], sh: [90, 8], foot: [88, 146] };
const SQUAT = { hip: [70, 108], sh: [90, 60], foot: [88, 146] };
const BENT = { hip: [66, 70], sh: [108, 40], foot: [84, 146] };
const LIE = { hip: [98, 139], sh: [46, 139], head: [24, 138], foot: [134, 146] };
const PUSH_UP = { hip: [82, 112], sh: [130, 94], head: [149, 87], hand: [134, 148], hand2: [138, 147], foot: [2, 141], foot2: [6, 140], toe: [5, 8] };
const PUSH_DOWN = { hip: [80, 134], sh: [128, 130], head: [148, 128], hand: [124, 148], hand2: [130, 147], foot: [-6, 141], foot2: [-2, 140], toe: [5, 8] };
const KNEEL = { hip: [72, 102], sh: [76, 50], foot: [32, 146], foot2: [36, 145], toe: [-12, 2] };

// Каждое упражнение: [начало, конец], общие настройки.
const DRAW = {
  bulgarian: [side, [
    { hip: [85, 62], sh: [88, 10], foot: [98, 146], hand: [104, 28] },
    { hip: [80, 96], sh: [87, 45], foot: [98, 146], hand: [103, 63] },
  ], { foot2: [34, 104], toe2: [-12, 3], one: 90, props: ['sofaL'] }],
  goblet: [side, [{ ...STAND, hand: [106, 26] }, { ...SQUAT, hand: [108, 78] }], { one: 90 }],
  'reverse-lunge': [side, [
    { ...STAND, hand: [90, 62] },
    { hip: [84, 100], sh: [86, 48], foot: [108, 146], foot2: [40, 138], toe2: [5, 8], hand: [86, 102] },
  ], { pair: 0 }],
  'split-squat': [side, [
    { hip: [84, 72], sh: [86, 20], hand: [102, 38] },
    { hip: [84, 100], sh: [86, 48], hand: [102, 66] },
  ], { foot: [112, 146], foot2: [44, 138], toe2: [5, 8], one: 90 }],
  'step-up': [side, [
    { hip: [82, 66], sh: [90, 15], foot: [118, 122], foot2: [76, 146], hand: [90, 68] },
    { hip: [118, 36], sh: [118, -16], foot: [118, 122], foot2: [126, 121], hand: [118, 37] },
  ], { pair: 0, props: ['step'] }],
  'chair-squat': [side, [
    { hip: [92, 60], sh: [92, 8], foot: [92, 146], hand: [108, 26] },
    { hip: [58, 102], sh: [80, 55], foot: [92, 146], hand: [98, 73] },
  ], { one: 90, props: ['chairL'] }],
  'band-squat': [side, [{ ...STAND, hand: [104, 14] }, { ...SQUAT, hand: [104, 66] }], { band: [['foot', 'hand', 'sh']] }],

  'rdl-bar': [side, [{ ...STAND, hand: [98, 61] }, { hip: [68, 64], sh: [111, 36], foot: [86, 146], hand: [108, 90] }], { bar: true }],
  'rdl-db': [side, [{ ...STAND, hand: [98, 61] }, { hip: [68, 64], sh: [111, 36], foot: [86, 146], hand: [106, 90] }], { pair: 'end' }],
  'rdl-single': [side, [
    { ...STAND, hand: [96, 61], hand2: [90, 62] },
    { hip: [84, 62], sh: [132, 44], foot: [90, 146], foot2: [2, 48], toe2: [-4, 12], hand: [128, 97], hand2: [142, 95] },
  ], { one: 'end' }],
  'pull-through': [side, [
    { hip: [74, 66], sh: [114, 34], foot: [92, 146], hand: [82, 77] },
    { hip: [94, 60], sh: [94, 8], foot: [92, 146], hand: [97, 61] },
  ], { band: [[[11, 132], 'hand']], props: ['doorL'] }],

  'hip-thrust': [side, [
    { hip: [82, 134], sh: [50, 100], hand: [86, 116], at: [90, 119] },
    { hip: [98, 102], sh: [50, 98], hand: [94, 86], at: [100, 88] },
  ], { foot: [130, 146], head: [34, 88], el: 1, one: 'end', props: ['sofaL'] }],
  'bridge-db': [side, [
    { ...LIE, hand: [92, 122], at: [96, 123] },
    { ...LIE, hip: [94, 110], sh: [48, 137], hand: [88, 96], at: [94, 95] },
  ], { el: 1, one: 'end' }],
  'bridge-single': [side, [
    { ...LIE, foot2: [172, 106], hand: [99, 145] },
    { ...LIE, hip: [94, 110], sh: [48, 137], foot2: [166, 66], hand: [101, 145] },
  ], { toe2: [6, -10] }],
  'bridge-band': [side, [
    { ...LIE, hand: [99, 145] }, { ...LIE, hip: [94, 110], sh: [48, 137], hand: [101, 145] },
  ], { kneeBand: true }],
  'bridge-bar': [side, [
    { ...LIE, hand: [90, 120], at: [96, 119] }, { ...LIE, hip: [94, 110], sh: [48, 137], hand: [88, 94], at: [94, 91] },
  ], { el: 1, bar: true }],

  'floor-press': [side, [{ ...LIE, hand: [62, 114] }, { ...LIE, hand: [50, 86] }], { pair: 'end' }],
  'floor-press-one': [side, [{ ...LIE, hand: [62, 114] }, { ...LIE, hand: [50, 86] }], { one: 'end', hand2: [99, 145] }],
  pushup: [side, [PUSH_UP, PUSH_DOWN], {}],
  'pushup-close': [side, [{ ...PUSH_UP, hand: [130, 148], hand2: [134, 147] }, { ...PUSH_DOWN, hand: [118, 148], hand2: [122, 147] }], {}],
  'pushup-incline': [side, [
    { hip: [87, 87], sh: [128, 54], head: [144, 42] },
    { hip: [98, 109], sh: [146, 88], head: [164, 80] },
  ], { foot: [20, 141], foot2: [24, 140], toe: [5, 8], hand: [138, 106], hand2: [142, 105], props: ['sofaR'] }],
  'pushup-band': [side, [PUSH_UP, PUSH_DOWN], { band: [['hand', 'sh', 'hand2']] }],
  'press-band-chest': [side, [{ ...STAND, hand: [110, 20] }, { ...STAND, hand: [143, 14] }], { band: [[[79, 20], 'hand']] }],

  'press-db': [side, [{ ...STAND, hand: [104, 2] }, { ...STAND, hand: [92, -46] }], { pair: 'end' }],
  'press-one': [side, [{ ...STAND, hand: [104, 2] }, { ...STAND, hand: [92, -46] }], { one: 'end', hand2: [98, 58] }],
  'press-band': [side, [{ ...STAND, hand: [104, 2] }, { ...STAND, hand: [92, -46] }], { band: [['foot', 'hand']] }],

  'row-one': [side, [{ hand: [116, 105] }, { hand: [92, 74] }],
    { hip: [70, 66], sh: [116, 52], foot: [84, 146], foot2: [50, 145], hand2: [140, 100], el2: 1, one: 0, props: ['chairR'] }],
  'row-bar': [side, [{ ...BENT, hand: [108, 94] }, { ...BENT, hand: [84, 74] }], { bar: true }],
  'row-db': [side, [{ ...BENT, hand: [108, 94] }, { ...BENT, hand: [84, 74] }], { pair: 0 }],
  'row-band': [side, [{ hand: [100, 100] }, { hand: [62, 114] }],
    { hip: [48, 138], sh: [46, 86], foot: [132, 141], toe: [2, -12], band: [[[136, 134], 'hand']] }],

  'pulldown-band': [side, [{ ...KNEEL, hand: [106, 5] }, { ...KNEEL, hand: [92, 68] }], { band: [[[158, -40], 'hand']], props: ['doorR'] }],
  'straight-pulldown': [side, [{ hand: [138, 2] }, { hand: [96, 65] }],
    { hip: [76, 62], sh: [88, 11], foot: [84, 146], band: [[[158, -40], 'hand']], props: ['doorR'] }],
  pullover: [side, [{ ...LIE, hand: [48, 85] }, { ...LIE, hand: [-5, 122] }], { one: 90, el: 1 }],

  lateral: [front, [{ hands: [[-24, 62], [24, 62]] }, { hands: [[-69, 14], [69, 14]] }], { db: ['l', 'r'] }],
  'lateral-band': [front, [{ hands: [[-24, 62], [24, 62]] }, { hands: [[-69, 14], [69, 14]] }], { band: [['fl', 'l'], ['fr', 'r']] }],
  'lateral-one': [front, [{ hands: [[-44, 38], [24, 62]] }, { hands: [[-44, 38], [69, 14]] }], { db: ['r'], wall: true }],
  'pull-apart': [front, [{ hands: [[-20, 16], [20, 16]], short: true }, { hands: [[-69, 14], [69, 14]] }], { band: [['l', 'r']] }],
  'rear-raise': [front, [{ hands: [[-14, 108], [14, 108]] }, { hands: [[-68, 50], [68, 50]] }], { sh: 58, hip: 66, bent: true, db: ['l', 'r'] }],
  'face-pull': [side, [{ ...STAND, hand: [142, -4] }, { ...STAND, hand: [98, -7], elbow: [73, -2], elbow2: [78, -3] }], { band: [[[158, -8], 'hand']], props: ['doorR'] }],

  curl: [side, [{ ...STAND, hand: [96, 61] }, { ...STAND, hand: [108, 18] }], { pair: 'end' }],
  hammer: [side, [{ ...STAND, hand: [96, 61], pair: 0 }, { ...STAND, hand: [108, 18], pair: 40 }], {}],
  'curl-band': [side, [{ ...STAND, hand: [98, 61] }, { ...STAND, hand: [108, 18] }], { band: [['foot', 'hand']] }],
  'curl-bar': [side, [{ ...STAND, hand: [98, 61] }, { ...STAND, hand: [110, 20] }], { bar: true }],

  'skull-floor': [side, [{ ...LIE, hand: [48, 85] }, { ...LIE, hand: [24, 118] }], { pair: 0 }],
  'pushdown-band': [side, [{ ...STAND, hand: [113, 24] }, { ...STAND, hand: [100, 60] }], { band: [[[158, -40], 'hand']], props: ['doorR'] }],
  'overhead-ext': [side, [{ ...STAND, hand: [92, -46] }, { ...STAND, hand: [70, -8] }], { one: 90 }],

  'dead-bug': [side, [
    { hand: [48, 85], hand2: [54, 85], foot: [140, 98], foot2: [146, 97] },
    { hand: [-4, 122], hand2: [54, 85], foot: [140, 98], foot2: [182, 126] },
  ], { hip: [98, 139], sh: [46, 139], head: [24, 138], toe: [3, -12] }],
  plank: [side, [
    { hip: [86, 112], sh: [130, 118], head: [149, 112], foot: [22, 145], toe: [-10, 3] },
    { hip: [80, 124], sh: [130, 118], head: [150, 114], foot: [-5, 141], foot2: [-1, 140], toe: [5, 8] },
  ], { hand: [156, 148], hand2: [160, 147] }],
  'side-plank': [side, [
    { hip: [82, 139], sh: [128, 118], head: [146, 108] },
    { hip: [80, 124], sh: [130, 117], head: [150, 113] },
  ], { foot: [-5, 143], foot2: [-5, 139], toe: [2, -10], elbow: [130, 147], hand: [142, 148], hand2: [131, 64] }],
  crunch: [side, [
    { ...LIE, sh: [46, 138], head: [26, 136], hand: [32, 124] },
    { ...LIE, sh: [54, 122], head: [42, 106], hand: [46, 96] },
  ], { el: 1 }],
  pallof: [top, [{ reach: 22 }, { reach: 58 }], {}],

  'calf-one': [side, [
    { hip: [92, 60], sh: [92, 8], foot: [90, 146], toe: [14, 3], hand: [92, 62] },
    { hip: [96, 48], sh: [96, -4], foot: [94, 133], toe: [11, 15], hand: [96, 50] },
  ], { foot2: [62, 112], toe2: [-4, 12], hand2: [131, 26], el2: -1, one: 0, props: ['wallR'] }],
  'calf-two': [side, [
    { ...STAND, hand: [90, 62] },
    { hip: [94, 48], sh: [94, -4], foot: [92, 133], foot2: [99, 131], toe: [11, 15], hand: [94, 50] },
  ], { pair: 0 }],
};

export const hasFigure = (id) => Boolean(DRAW[id]);

/** Два кадра: начало и конец движения. */
export function figure(id) {
  const spec = DRAW[id];
  if (!spec) return '';
  const [view, poses, shared] = spec;
  const frames = poses.map((p) => view(p, shared));
  const pts = frames.flatMap((x) => x.pts);
  for (const name of shared.props ?? []) {
    const [x1, x2, y] = PROP_BOX[name];
    pts.push([x1, y], [x2, FLOOR]);
  }
  if (shared.wall) pts.push([34, 0]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x = Math.min(...xs) - 10;
  const w = Math.max(...xs) + 10 - x;
  const y = Math.min(...ys) - 8;
  const h = (view === top ? Math.max(...ys) : FLOOR) + 8 - y;
  const floor = view === top ? '' : line([[x + 4, FLOOR + 3], [x + w - 4, FLOOR + 3]], 2, '--fig-prop');
  const back = (shared.props ?? []).map((n) => PROPS[n]()).join('') + (shared.wall ? rect(36, -30, 6, 180, '--fig-prop', 1) : '');
  return frames.map((x2) => `<svg viewBox="${[x, y, w, h].map(f).join(' ')}" aria-hidden="true">${back}${floor}${x2.svg}</svg>`);
}
