// GitHub 主页图：总览板（今年的热力图 + 每个工具的累计用量）+ 每个工具一块陈列板（已解锁的徽章），拼成一张。
// 徽章和铸币用离屏 3D 舞台截成小图，再用 2D Canvas 排版。深色是午夜蓝珐琅，浅色是象牙珐琅，
// 主页 README 用 <picture> 按访客的深浅主题切换。版面在 shelf-layout.js，绘制小工具在 poster-draw.js。
import { brandById } from '../brands/index.js';
import { partitionBadges } from '../engine/validate.js';
import { loadAllProgress } from '../data/brand-progress.js';
import { today, yearCells } from '../data/calendar.js';
import { dailyStats, dailyYears } from '../data/daily.js';
import { formatCount } from '../data/format.js';
import { pickShelf, shelfLabel } from '../data/shelf.js';
import { createBadgeRenderer } from './badge-renderer.js';
import { completionistItem } from './completionist.js';
import { forEachFrame } from './frame.js';
import { combineDaily } from './heatmap.js';
import { lang as pageLang, t } from './i18n.js';
import { F, PALETTES, avatar, caps, coin, fitSize, heatGrid, legend, plateBackground, rule, star, summary, text, widthOf } from './poster-draw.js';
import { SHELF, shelfInner, shelfLayout } from './shelf-layout.js';

const THUMB = 256; // 徽章小图边长（显示约 66，输出 2 倍约 132）
const COIN = 512;

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('badge image failed to load'));
    img.src = src;
  });

/**
 * 读取各工具的进度和按天用量，挑出要放的工具和徽章。only：只放某个工具；forceMock：和页面一样用示例数据。
 * @returns {Promise<{ brand, items, all, daily }[]>}  pickShelf 的结果
 */
export async function shelfGroups({ only = null, forceMock = false } = {}) {
  const entries = await loadAllProgress({ only, forceMock, daily: true, badgesOf: (b) => partitionBadges(b.badges, b.brand).valid });
  return pickShelf(entries);
}

/** 总览板的点阵：最近一年有用量的那一年（没有用量就是今年），解锁日加金边。 */
function heatOf(groups, weekStart, now = today()) {
  const year = dailyYears(...groups.map((gr) => gr.daily)).at(-1) ?? Number(now.slice(0, 4));
  const series = groups.map((gr) => ({ id: gr.brand.id, name: gr.brand.name, color: gr.brand.ui.accent, daily: gr.daily }));
  const markers = {};
  for (const gr of groups) for (const it of gr.items) if (it.state.earnedAt) (markers[it.state.earnedAt] ??= []).push({ brandId: gr.brand.id });
  return {
    year,
    series,
    cal: yearCells({ year, weekStart, series, markers, now }),
    yearStats: dailyStats(combineDaily(series.map((s) => s.daily)), { from: `${year}-01-01`, to: `${year}-12-31` }),
  };
}

// 离屏渲染只建一次：反复生成时不必每次新开 WebGL 上下文
let renderer = null;

/** 文字放不下时先缩小字号，还放不下就截断加省略号。 */
function fitLabel(g, str, weight, size, maxW, min = 9) {
  let s = size;
  while (s > min && widthOf(g, str, F(weight, s)) > maxW) s -= 0.5;
  if (widthOf(g, str, F(weight, s)) <= maxW) return { str, size: s };
  let out = str;
  while (out.length > 1 && widthOf(g, `${out}…`, F(weight, s)) > maxW) out = out.slice(0, -1);
  return { str: `${out}…`, size: s };
}

/**
 * @param {{ brand, items, all, daily }[]} groups  shelfGroups() 的结果
 * @param {object} [opts]
 * @param {'en' | 'zh'} [opts.lang]   徽章上刻的字和徽章名的语言；板上其他文字跟页面语言（命令行会让两者一致）
 * @param {string[]} [opts.themes]
 * @param {string} [opts.name]        板头的名字（命令行给的，或 @GitHub 登录名）；没有就写 Agent Badges
 * @param {string | null} [opts.avatar]  用户同意过的头像（data URL）；没有就不画头像
 * @param {(done, total) => void} [opts.onProgress]
 * @returns {Promise<Record<string, HTMLCanvasElement>>}  每种主题一张；徽章小图只渲染一次
 */
export async function renderShelves(groups, { lang = pageLang, themes = ['dark', 'light'], name = '', avatar: avatarURL = null, onProgress } = {}) {
  renderer ??= createBadgeRenderer();
  const jobs = groups.flatMap((gr) => [{ gr, coin: true }, ...gr.items.map((it) => ({ gr, it }))]);
  const coins = new Map();
  const thumbs = new Map();
  let done = 0;
  await forEachFrame(jobs, async (job) => {
    if (job.coin) {
      const c = completionistItem(brandById(job.gr.brand.id).completionist, job.gr.all);
      coins.set(job.gr, await loadImage(renderer.image(c.config, job.gr.brand, c.state, { size: COIN, fill: 0.94, engraving: 0 })));
    } else {
      thumbs.set(job.it, await loadImage(renderer.image(job.it.config, job.gr.brand, job.it.state, { lang, size: THUMB, fill: 0.92 })));
    }
    onProgress?.(++done, jobs.length);
  });
  const face = avatarURL ? await loadImage(avatarURL).catch(() => null) : null;
  const heat = heatOf(groups, pageLang === 'zh' ? 1 : 0);
  const layout = shelfLayout({ weeks: heat.cal.weeks.length, counts: groups.map((gr) => gr.items.length) });
  const out = {};
  for (const theme of themes) {
    const canvas = document.createElement('canvas');
    canvas.width = layout.width * SHELF.scale;
    canvas.height = layout.height * SHELF.scale;
    const g = canvas.getContext('2d');
    g.scale(SHELF.scale, SHELF.scale);
    const P = PALETTES[theme];
    drawOverview(g, layout.overview, { groups, heat, coins, name, face, P });
    groups.forEach((gr, i) => drawPlate(g, layout.plates[i], { gr, thumbs, lang, P }));
    out[theme] = canvas;
  }
  return out;
}

function plate(g, y, h, P) {
  const M = SHELF.margin;
  plateBackground(g, M, y + M, SHELF.width - M * 2, h - M * 2, { radius: SHELF.radius, palette: P, grain: false });
}

/** 总览板：板头（头像、名字、年份）→ 今年的统计行 → 全年点阵 → 图例 → 每个工具的累计用量（铸币做索引）。不写徽章数，那是陈列板的事。 */
function drawOverview(g, L, { groups, heat, coins, name, face, P }) {
  const { pad: IX, width: W, coin: coinS } = SHELF;
  const IW = shelfInner();
  const y0 = L.y;
  plate(g, y0, L.height, P);

  // 板头：有头像先画头像；有名字时名字做标题、Agent Badges 做副标题，没有名字时标题是 Agent Badges、副标题是工具名
  const ar = 25;
  let nx = IX;
  if (face) {
    avatar(g, IX + ar, y0 + L.head + ar, ar, face, P);
    nx = IX + ar * 2 + 16;
  }
  const title = name || 'Agent Badges';
  const sub = name ? 'Agent Badges' : groups.map((gr) => gr.brand.name).join(' · ');
  const size = fitSize(g, title, 700, 26, W - IX - 150 - nx, 18);
  text(g, title, nx, y0 + L.head + 22, { font: F(700, size), color: P.ink });
  text(g, sub, nx, y0 + L.head + 44, { font: F(500, 13.5), color: P.sub });
  text(g, caps(t('poster.year')), W - IX, y0 + L.head + 4, { font: F(500, 10.5), color: P.month, align: 'right', track: 2.4 });
  text(g, String(heat.year), W - IX, y0 + L.head + 48, { font: F(700, 44), color: P.ink, align: 'right', track: 0.5 });

  summary(g, heat.yearStats, { x: IX, y: y0 + L.summary, palette: P });
  heatGrid(g, heat.cal, { x: IX, y: y0 + L.heat, w: IW, palette: P });
  // 图例照海报的 1080 宽设计，这里缩到 0.8，和点阵、月份的字号相配
  const k = 0.8;
  g.save();
  g.scale(k, k);
  legend(g, heat.series, { x: IX / k, y: (y0 + L.legend) / k, w: IW / k, palette: P });
  g.restore();
  rule(g, IX, y0 + L.rule, IW, P);

  // 每个工具的累计用量
  text(g, caps(t('shelf.allTime')), IX, y0 + L.caption, { font: F(500, 10.5), color: P.month, track: pageLang === 'zh' ? 2 : 2.2 });
  const gap = 36;
  const cw = (IW - gap * (groups.length - 1)) / groups.length;
  const top = y0 + L.tools;
  groups.forEach((gr, i) => {
    const x0 = IX + i * (cw + gap);
    coin(g, coins.get(gr), x0 + coinS / 2, top + coinS / 2, coinS, P);
    const tx = x0 + coinS + 16;
    text(g, gr.brand.name, tx, top + 20, { font: F(700, 18), color: P.ink });
    const all = dailyStats(gr.daily);
    const cols = [
      [t('shelf.tokens'), formatCount(all.tokens)],
      [t('shelf.days'), String(all.activeDays)],
      [t('shelf.streak'), String(all.longestStreak)],
    ];
    const sw = (x0 + cw - tx) / 3;
    cols.forEach(([label, value], j) => {
      text(g, value, tx + j * sw, top + 50, { font: F(700, 19), color: P.ink });
      text(g, caps(label), tx + j * sw, top + 65, { font: F(500, 9.5), color: P.sub, track: pageLang === 'zh' ? 1 : 1.1 });
    });
    if (i) {
      g.fillStyle = P.frameInner;
      g.fillRect(x0 - gap / 2, top + 2, 1, coinS - 4);
    }
  });
}

/** 一个工具的陈列板：工具名（品牌色）、已解锁 / 总数、每枚徽章一格的进度刻度，下面是已解锁的徽章和名字、等级。 */
function drawPlate(g, L, { gr, thumbs, lang, P }) {
  const { pad: IX, width: W } = SHELF;
  const IW = shelfInner();
  const y0 = L.y;
  plate(g, y0, L.height, P);

  const accent = P.accent(gr.brand);
  text(g, gr.brand.name, IX, y0 + L.head + 20, { font: F(700, 22), color: accent });
  const total = gr.all.length;
  const n = gr.items.length;
  const tail = ` ${t('shelf.of', { total })}`;
  const tailW = widthOf(g, tail, F(500, 14));
  text(g, tail, W - IX, y0 + L.head + 19, { font: F(500, 14), color: P.sub, align: 'right' });
  text(g, String(n), W - IX - tailW, y0 + L.head + 19, { font: F(700, 20), color: P.ink, align: 'right' });

  const tg = 3;
  const tw = (IW - tg * (total - 1)) / total;
  for (let i = 0; i < total; i++) {
    g.beginPath();
    g.roundRect(IX + i * (tw + tg), y0 + L.ticks, tw, 3, 1.5);
    g.fillStyle = i < n ? accent : P.sunk;
    g.globalAlpha = i < n ? 0.9 : 1;
    g.fill();
    g.globalAlpha = 1;
  }

  gr.items.forEach((it, i) => {
    const { x, y } = L.items[i];
    const cx = x + L.badge / 2;
    const img = thumbs.get(it);
    if (img) g.drawImage(img, x, y0 + y, L.badge, L.badge);
    const { title, meta } = shelfLabel(it.config, it.state, lang);
    const tl = fitLabel(g, title, 600, 11.5, L.cell - 6);
    text(g, tl.str, cx, y0 + y + L.badge + 15, { font: F(600, tl.size), color: P.name, align: 'center' });
    if (meta) {
      const ml = fitLabel(g, meta, 500, 10, L.cell - 6);
      text(g, ml.str, cx, y0 + y + L.badge + 29, { font: F(500, ml.size), color: P.month, align: 'center' });
    }
  });

  if (L.foot != null) {
    rule(g, IX, y0 + L.foot - 22, IW, P);
    star(g, IX + 6, y0 + L.foot - 5, 6, P.ring);
    text(g, 'agent-badges', IX + 18, y0 + L.foot, { font: F(700, 14), color: P.ink });
    text(g, 'npx agent-badges', W - IX, y0 + L.foot, { font: F(500, 12.5), color: P.dim, align: 'right' });
  }
}
