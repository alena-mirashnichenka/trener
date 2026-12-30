// Общие кусочки интерфейса.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const kg = (n) => String(n).replace('.', ',');

/** [5, 5, 2.5] -> «2 × 5 + 2,5» */
export function plateList(side) {
  const groups = [];
  for (const p of side) {
    const last = groups.at(-1);
    if (last?.kg === p) last.n++;
    else groups.push({ kg: p, n: 1 });
  }
  return groups.map((g) => (g.n > 1 ? `${g.n} × ${kg(g.kg)}` : kg(g.kg))).join(' + ');
}

const look = (p) => {
  if (p >= 10) return { h: 92, w: 22, fill: 'var(--p10)' };
  if (p >= 5) return { h: 74, w: 18, fill: 'var(--p5)' };
  if (p >= 2.5) return { h: 56, w: 15, fill: 'var(--p2)' };
  return { h: 42, w: 12, fill: 'var(--p1)' };
};

/** Рисунок грифа: обе стороны загружены одинаково. */
export function barSvg(side, isLong) {
  const mid = 50;
  const half = isLong ? 38 : 32; // половина хвата между блинами
  const sleeve = Math.max(side.reduce((s, p) => s + look(p).w + 2, 0) + 16, 44);
  const W = Math.max(isLong ? 340 : 230, 2 * (half + sleeve) + 4);
  const c = W / 2;
  let out = `<rect x="${c - half - sleeve}" y="${mid - 4}" width="${2 * (half + sleeve)}" height="8" rx="4" fill="var(--steel)"/>`;
  for (const dir of [-1, 1]) {
    const box = (from, w, h, fill, rx) => {
      const x = dir > 0 ? c + from : c - from - w;
      return `<rect x="${x}" y="${mid - h / 2}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
    };
    let at = half;
    out += box(at - 6, 5, 20, 'var(--steel)', 2);
    for (const p of side) {
      const l = look(p);
      out += box(at, l.w, l.h, l.fill, 4);
      at += l.w + 2;
    }
    if (side.length) out += box(at, 7, 16, 'var(--steel)', 2);
  }
  return `<svg viewBox="0 0 ${W} 100" aria-hidden="true">${out}</svg>`;
}

export const BAR_NAMES = { long: 'Длинный гриф', short0: 'Гантель 1', short1: 'Гантель 2' };

// Номер гантели важен, только если блины висят на обеих.
const barTitle = (plan, key) =>
  (plan.bars[0] === 'short0' && plan.bars.length === 1 && !plan.rack.short1.length ? 'Гантель' : BAR_NAMES[key]);

/** Карточки грифов: рисунок и что висит на каждой стороне. */
export function barCards(plan) {
  return `<div class="bars">${plan.bars.map((key) => {
    const side = plan.rack[key];
    return `<section class="card bar">
      <h2>${barTitle(plan, key)}</h2>
      ${barSvg(side, key === 'long')}
      <p><span class="muted">На каждую сторону</span><br>
        <span class="side">${side.length ? `${plateList(side)}&nbsp;кг` : 'пусто'}</span></p>
    </section>`;
  }).join('')}</div>`;
}

// Сначала всё снять, потом повесить: блин может переехать с одного грифа на другой.
export function changeLists(changes) {
  const part = (what, title) => {
    const rows = changes.filter((c) => c[what].length)
      .map((c) => `<p>${BAR_NAMES[c.bar]}: <b>${plateList(c[what])}&nbsp;кг</b></p>`);
    return rows.length ? `<div><p class="muted">${title}</p>${rows.join('')}</div>` : '';
  };
  return part('remove', 'Снять с каждой стороны') + part('add', 'Повесить на каждую сторону');
}

export function stepper(id, title, label, { down = true, up = true } = {}) {
  const b = (d, sign, word, on) => `<button data-act="step" data-key="${id}${d}" data-value="${id}:${d}"
    aria-label="${title}: ${word}" ${on ? '' : 'disabled'}>${sign}</button>`;
  return `<div class="stepper">${b(-1, '−', 'меньше', down)}<output>${label}</output>${b(1, '+', 'больше', up)}</div>`;
}

export const toggle = (id, title, note, on) => `
  <button class="option" data-act="toggle" data-key="t-${id}" data-value="${id}" role="switch" aria-checked="${on}">
    <span>${title}${note ? `<small>${note}</small>` : ''}</span><i class="tick" aria-hidden="true"></i></button>`;
