import { badgeTitle } from '../../brands/shared/text.js';
import { createBadgeRenderer } from '../../viewer/badge-renderer.js';
import { escape } from '../../viewer/heatmap.js';
import { supportsWebGL } from '../../viewer/scene.js';
import { monthEntries } from '../runtime/months.js';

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
