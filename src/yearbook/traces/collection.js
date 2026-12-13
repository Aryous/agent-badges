import { BRANDS } from '../../brands/index.js';
import { badgeTitle } from '../../brands/shared/text.js';
import { STAR } from '../../brands/shared/completionist.js';
import { createBadgeRenderer } from '../../viewer/badge-renderer.js';
import { escape } from '../../viewer/heatmap.js';
import { medalPalette, monthMedalConfig } from '../../viewer/month-medal.js';
import { monthTier } from '../../viewer/proof-set.js';
import { supportsWebGL } from '../../viewer/scene.js';

// 沿用月章的滚花金属、日珠与月桂背面。日珠对应有记录的日子。
function monthEntries(book) {
  const source = BRANDS[0].brand;
  const palette = {
    ...source.palette, ...medalPalette([{ color: '#ea5a24' }, { color: '#278ada' }]),
    midnight: '#0e2441', 'medal:label': '#ffe0a6', 'medal:sunk': '#1c2a42',
  };
  const brand = { ...source, name: 'Agent Badges', palette };
  const end = book.days.findLast(d => d.observed)?.date ?? '';
  const max = Math.max(...book.months.map(m => m.observedDays));
  return book.months.map(({ month, observedDays:activeDays, days }) => {
    const tools = new Set();
    const rows = days.map(({ date, observedA, observedB }) => {
      const parts = [];
      for (const [series, value] of [observedA, observedB].entries()) {
        if (!value) continue;
        tools.add(series);
        parts.push({ series, level: 2 });
      }
      return { date, future: date > end, parts, unlocks: 0 };
    });
    const tier = monthTier(activeDays, max);
    const config = monthMedalConfig({
      year: book.year, month: month - 1, days: rows, tools: [...tools], tokens: 0,
    }, { tier });

    // 年册正面以月份为主标题，下方刻有记录的天数。
    const gold = { material: 'polished-metal', color: 'gold', height: .026 };
    const text = { kind: 'text', material: 'enamel-matte', tracking: .065 };
    config.relief = [
      ...config.relief.filter(item => item.kind !== 'text'),
      { kind: 'path', d: STAR, viewBox: 24, scale: .079, center: [0, .343], ...gold, bevel: .005 },
      ...[-1, 1].map(k => ({ kind: 'capsule', from: [k*.115,.343], to: [k*.259,.343], width: .014, ...gold, bevel: .003 })),
      { ...text, text: config.title, center: [0, .052], size: .263, color: 'ivory', height: .037, bevel: .008 },
      { ...text, text: activeDays + (activeDays === 1 ? ' DAY' : ' DAYS'), center: [0, -.245],
        size: .12, color: 'medal:label', height: .024, bevel: .003 },
    ];
    return { month, activeDays, config, brand, progress: { unlocked: true } };
  });
}

// 无法创建三维舞台时，保留纸上的月份和徽章名称。
function label(entry) {
  const en = document.documentElement.lang.startsWith('en');
  const title = badgeTitle(entry.config, en ? 'en' : 'zh', entry.progress.tier);
  const name = entry.month ? entry.config.title : title;
  const size = Math.min(28, 146 / Math.max(1, name.length));
  const days = entry.month ? `<text x="100" y="132" font-size="19" text-anchor="middle" fill="#dfb979">${entry.activeDays} ${entry.activeDays === 1 ? 'DAY' : 'DAYS'}</text>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <circle cx="100" cy="100" r="85" stroke="#dfb979" stroke-width="4" fill="#142741"/>
    <text x="100" y="${entry.month ? 85 : 100}" text-anchor="middle" dominant-baseline="central" font-size="${size}"
      font-weight="bold" fill="#fff0cc">${escape(name)}</text>${days}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

export function createCollection(book) {
  const months = monthEntries(book);
  const cache = new Map();
  const queue = new Map();
  const latest = new WeakMap();
  let frame = 0, disposed = false, fallback = false, shots;

  function render(entry) {
    if (!fallback) {
      try {
        if (!shots && supportsWebGL()) shots = createBadgeRenderer();
        if (shots && !shots.stage.renderer.getContext().isContextLost()) {
          // 缩略图只拍正面。拿起月章时仍使用含月桂、铭文和周缘珠饰的完整配置。
          const face = entry.month ? { ...entry.config, backRelief: [] } : entry.config;
          return shots.image(face, entry.brand, entry.progress, {
            size: 240, fill: .94, angle: -.073, tilt: -.046, engraving: 0,
          });
        }
        fallback = true;
      } catch {
        // 某一枚组装失败时不拖累其余藏品。
        if (!shots) fallback = true;
      }
    }
    return label(entry);
  }

  function place(img, src) {
    img.src = src;
    img.classList.add('ready');
  }

  // 同一枚藏品可能同时出现在书页、桌面和封面。每帧只生成一张，复用先前的结果。
  function tick() {
    frame = 0;
    if (disposed) return;
    for (const [entry, targets] of queue) {
      queue.delete(entry);
      const pending = [...targets].filter(img => latest.get(img) === entry);
      if (!pending.length) continue;
      const src = render(entry);
      cache.set(entry, src);
      for (const img of pending) place(img, src);
      break;
    }
    if (queue.size) frame = requestAnimationFrame(tick);
  }

  function preview(entry, img) {
    if (!entry || disposed) return;
    if (!img.hasAttribute('alt') || img.alt === latest.get(img)?.config.title) img.alt = entry.config.title;
    latest.set(img, entry);
    if (cache.has(entry)) return place(img, cache.get(entry));
    img.classList.remove('ready');
    if (!queue.has(entry)) queue.set(entry, new Set());
    queue.get(entry).add(img);
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    cache.clear();
    queue.clear();
    if (shots) {
      shots.stage.dispose();
      shots.stage.renderer.domElement.remove();
    }
  }

  return { months, preview, dispose };
}
