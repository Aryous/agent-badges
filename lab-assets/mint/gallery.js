import './gallery.css';
import { BRANDS } from '../../src/brands/index.js';
import { CLAWD } from '../../src/brands/claude-code/mascot.js';
import { CODEX_MARK } from '../../src/brands/codex/mark.js';
import { peakState } from '../../src/brands/shared/display-states.js';
import { badgeTitle } from '../../src/brands/shared/text.js';
import { inspection } from './inspect.js';

const plates = import.meta.glob('./plates/*.webp', { eager: true, import: 'default', query: '?url' });
const $ = (s) => document.querySelector(s);
export const thumbnail = (brand, badge) => plates['./plates/' + brand.id + '-' + badge.id + '.webp'];
export const subject = BRANDS[0].badges.find((b) => b.id === 'first-session');

// 两个系列的同名章不能共用标识。近景、远景、墙面和特写均指向同一份藏品。
const priorities = [
  'first-session',
  'first-thread',
  'marathon',
  'night-owl',
  'anniversary',
  'programmers-day',
  'midnight-crossing',
  'new-year',
  'seven-day-streak',
  'tool-birthday',
  'early-bird',
  'christmas',
  'tokens',
  'perfect-month',
  'spring-festival',
  'productive-day',
  'multitasker',
  'weekend-warrior',
];
const catalogue = BRANDS.flatMap(({ brand, badges }, tool) =>
  badges.map((badge, idx) => ({
    brand,
    badge,
    tool: String(tool),
    key: tool + '/' + badge.id,
    priority: badge.hidden
      ? 1000 + idx
      : priorities.includes(badge.id)
        ? priorities.indexOf(badge.id)
        : 50 + ((idx * 13 + tool * 7) % 37),
  })),
).sort((a, b) => a.priority - b.priority);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const middle = (n) => (n - 1) / 2;

function portraitRows(w, h, n) {
  const ratio = w / h;
  if (n === 62) {
    if (ratio > 1.99) return [10, 13, 16, 13, 10];
    if (ratio > 1.29) return [8, 11, 12, 12, 11, 8];
    if (ratio > 0.84) return [6, 8, 8, 9, 9, 8, 8, 6];
    if (ratio > 0.59) return [5, 6, 7, 8, 10, 8, 7, 6, 5];
    return [4, 5, 6, 6, 7, 6, 7, 6, 6, 5, 4];
  }
  // 单系列同样铺满画幅，预留弧形边缘。
  const count = ratio > 1.55 ? 4 : ratio > 1.05 ? 5 : ratio > 0.72 ? 6 : ratio > 0.52 ? 7 : 8;
  const rows = Array(count).fill(Math.floor(n / count));
  for (let j = 0; j < n % count; j++) rows[Math.floor(middle(count)) + (j % 2 ? 1 : -1) * Math.ceil(j / 2)]++;
  for (let j = 0; j < 2; j++) {
    if (rows[j ? count - 1 : 0] >= rows[Math.floor(count / 2)] - 1) {
      rows[j ? count - 1 : 0]--;
      rows[Math.floor(middle(count)) + j]++;
    }
  }
  return rows;
}

function layoutOf(w, h, list, full) {
  const n = list.length,
    expandedCols = clamp(Math.round(w / 195), w < 640 ? 3 : 4, 7);
  let rows;
  if (full) {
    rows = Array(Math.ceil(n / expandedCols)).fill(expandedCols);
    if (n % expandedCols) rows[rows.length - 1] = n % expandedCols;
  } else rows = portraitRows(w, h, n);
  const cols = Math.max(...rows);
  const top = Math.max(0.132 * h, h < 500 ? 60 : 92);
  const bottom = Math.max(0.103 * h, h < 500 ? 43 : 66);
  const avail = h - top - bottom;
  const dx = full
    ? Math.min((w * 0.91) / cols, 222)
    : Math.min(((w < 600 ? 0.966 : 0.897) * w) / cols, (avail / (rows.length - 0.24)) * 1.24);
  const dy = full ? dx * 0.994 : Math.min(avail / rows.length, dx * 1.08);
  const height = full ? Math.max(h, top + bottom + dy * rows.length) : h;
  const center = (height + top - bottom) / 2;
  const slots = [];
  rows.forEach((num, j) => {
    for (let i = 0; i < num; i++) {
      const u = i - middle(num),
        v = j - middle(rows.length);
      const r = Math.hypot(u / cols, v / rows.length);
      const edge = Math.min(1, r * 1.8);
      const bevel = full ? 1 : 1.05 - 0.13 * edge * edge;
      const x = w / 2 + dx * u;
      const y = center + dy * v + (full ? 0 : Math.sin(u * 0.27) * dy * 0.093);
      const d = Math.min(dx, dy) * (full ? 0.842 : w < 540 ? 0.923 : 0.888) * bevel;
      slots.push({ x, y, d, r, order: slots.length });
    }
  });
  // 主章停在视觉中心，两组藏品向左右交织展开，隐藏款留在外环。
  const byDistance = [...slots].sort((a, b) => a.r - b.r || a.y - b.y || a.x - b.x);
  // 将特写的最后一帧投到中央相邻的窝位，主章之间不交叉换位。
  if (!full && n === 62) {
    const target = {
      '1/night-owl': [0.294, 0.53],
      '1/programmers-day': [0.378, 0.4],
      '0/first-session': [0.46, 0.413],
      '0/anniversary': [0.54, 0.58],
      '1/first-thread': [0.62, 0.596],
      '0/marathon': [0.707, 0.46],
    };
    for (const [i, item] of list.entries()) {
      const dest = target[item.key];
      if (!dest) continue;
      const [tx, ty] = w / h < 0.92 ? [dest[1], dest[0]] : dest;
      const score = (slot) => Math.hypot(slot.x / w - tx, slot.y / h - ty);
      let k = i;
      for (let j = i + 1; j < byDistance.length; j++) if (score(byDistance[j]) < score(byDistance[k])) k = j;
      byDistance.splice(i, 0, ...byDistance.splice(k, 1));
    }
  }
  const ordered = full ? [...list].sort((a, b) => a.order - b.order) : list;
  const placed = ordered.map((entry, i) => ({ ...entry, ...(full ? slots : byDistance)[i] }));
  return { placed: placed.sort((a, b) => a.order - b.order), height };
}

function marks() {
  const mascot = CLAWD.map((row, y) =>
    [...row].map((c, x) => (c === '#' ? 'M' + x + ' ' + y + 'h1v1h-1z' : '')).join(''),
  ).join('');
  $('[data-tool="0"]').innerHTML = '<svg viewBox="0 -3 16 16" aria-hidden="true"><path d="' + mascot + '"/></svg>';
  $('[data-tool="1"]').innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="' + CODEX_MARK + '"/></svg>';
}

export function collection({ lang, words, state, live, reduce, onChange }) {
  const grid = $('#grid'),
    vault = $('#vault'),
    expand = $('#expand');
  const tabs = [...document.querySelectorAll('[data-tool]')];
  let tool = 'all',
    full = false,
    shown = [],
    width,
    height,
    anchor;
  const items = catalogue.map((data) => {
    const node = document.createElement('button');
    node.className = 'piece';
    if (data.badge === subject) node.id = 'home';
    node.dataset.key = data.key;
    const socket = document.createElement('span'),
      img = new Image();
    socket.className = 'socket';
    img.alt = '';
    img.draggable = false;
    img.src = thumbnail(data.brand, data.badge);
    socket.append(img);
    node.append(socket);
    grid.append(node);
    node.onclick = () => {
      const i = shown.findIndex((item) => item.node === node);
      if (i !== -1) viewer.open(i);
    };
    node.onpointermove = (e) => {
      if (e.pointerType !== 'mouse' || reduce() || viewer.active) return;
      const rect = node.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5,
        y = (e.clientY - rect.top) / rect.height - 0.5;
      socket.style.setProperty('--tip', -y * 27 + 'deg');
      socket.style.setProperty('--pan', x * 29 + 'deg');
      socket.style.setProperty('--lx', 50 + x * 98 + '%');
      socket.style.setProperty('--ly', 50 + y * 98 + '%');
    };
    return { ...data, node };
  });
  const viewer = inspection({ lang, state, live, reduce, subject, items: () => shown });
  marks();

  function arrange(animate = false) {
    const previous = new Map(shown.map((a) => [a.key, a]));
    const filtered = items.filter((a) => tool === 'all' || a.tool === tool);
    const whole = layoutOf(width, height, filtered, false).placed;
    const next = layoutOf(width, height, full ? whole : filtered, full);
    const positions = new Map(next.placed.map((s) => [s.key, s]));
    const scrolled = Math.max(0, scrollY - anchor);
    const change = animate && !reduce();
    if (animate && scrolled > 0) scrollTo({ top: anchor, behavior: 'instant' });
    grid.style.height = next.height + 'px';
    vault.classList.toggle('spread', full);
    expand.setAttribute('aria-label', full ? words().less : words().more);
    expand.setAttribute('aria-expanded', String(full));
    for (const el of tabs) el.setAttribute('aria-pressed', String(tool === el.dataset.tool));

    for (const item of items) {
      const { node, badge, brand, key } = item;
      const to = positions.get(key),
        prev = previous.get(key);
      node.getAnimations().forEach((a) => a.cancel());
      node.inert = !to;
      node.hidden = !to;
      node.setAttribute(
        'aria-label',
        brand.name + ' · ' + (badge.hidden ? '???' : badgeTitle(badge, lang(), peakState(badge).tier)),
      );
      if (!to && !prev) continue;
      const slot = to || prev;
      node.style.width = node.style.height = slot.d + 'px';
      node.style.left = slot.x - slot.d / 2 + 'px';
      node.style.top = slot.y - slot.d / 2 + 'px';
      if (!change) continue;
      const side = slot.x < width / 2 ? -1 : 1;
      const wait = Math.round(slot.r * 415);
      if (!to) {
        node.hidden = false;
        const exit = node.animate(
          [
            { opacity: 1, transform: 'none' },
            { opacity: 0, transform: 'translateY(18px) rotate(' + side * 26 + 'deg) scale(.25)' },
          ],
          { duration: 310, delay: wait * 0.45, fill: 'both', easing: 'cubic-bezier(.5,0,.55,1)' },
        );
        exit.onfinish = () => {
          if (node.inert) node.hidden = true;
          exit.cancel();
        };
      } else {
        const dx = prev ? prev.x - to.x : side * 24;
        const dy = prev ? prev.y - scrolled - to.y : 44;
        const origin = 'translate3d(' + dx + 'px,' + dy + 'px,0) scale(' + (prev ? prev.d / to.d : 0.12) + ')';
        const bend = clamp((dx + dy) * 0.07, -34, 34);
        node.animate(
          [
            { transform: origin, opacity: prev ? 1 : 0, offset: 0, easing: 'cubic-bezier(.25,.05,.15,1)' },
            {
              transform: 'translate3d(0,-4px,0) rotate(' + bend * 0.13 + 'deg) scale(1.045)',
              opacity: 1,
              offset: 0.71,
              easing: 'ease-in-out',
            },
            { transform: 'none', opacity: 1, offset: 1 },
          ],
          { duration: full ? 750 : 640, delay: wait + (prev ? 0 : 90), fill: 'backwards' },
        );
      }
    }
    shown = next.placed;
    onChange();
  }
  tabs.forEach(
    (button) =>
      (button.onclick = () => {
        if (tool === button.dataset.tool) return;
        tool = button.dataset.tool;
        arrange(true);
        if (!reduce())
          button.animate(
            [
              { transform: 'rotate(-36deg) scale(.8)' },
              { transform: 'rotate(6deg) scale(1.18)' },
              { transform: 'none' },
            ],
            { duration: 560, easing: 'ease-out' },
          );
      }),
  );
  expand.onclick = () => {
    full = !full;
    arrange(true);
  };
  return {
    items,
    fit(w, h, end) {
      width = w;
      height = h;
      anchor = end;
      arrange();
      viewer.resize();
    },
    reset() {
      if (tool !== 'all' || full) {
        tool = 'all';
        full = false;
        arrange();
      }
    },
    get visible() {
      return shown;
    },
    get panorama() {
      return layoutOf(width, height, items, false).placed;
    },
    get active() {
      return viewer.active;
    },
  };
}
