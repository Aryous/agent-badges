import { sourceInfo } from '../data/progress.js';
import { t } from '../viewer/i18n.js';

// 复用全解锁徽章背面的伙伴原图。顶栏在三维舞台之前出现，直接画矢量轮廓。
function toolIcon({ brand, completionist }) {
  const [face, inlay] = completionist.hero();
  const { palette } = brand;
  if (face.kind === 'pixels') {
    const pixels = ({ rows, color }) => {
      const d = rows.map((row, y) => Array.from(row.matchAll(/#+/g), (run) =>
        `M${run.index} ${y}h${run[0].length}v1H${run.index}Z`).join('')).join('');
      return `<path fill="${palette[color]}" d="${d}"/>`;
    };
    const w = face.rows[0].length;
    return `<svg viewBox="0 0 ${w} ${face.rows.length}" aria-hidden="true" shape-rendering="crispEdges">${pixels(face)}${pixels(inlay)}</svg>`;
  }
  if (face.kind === 'path') {
    const id = `tool-${brand.id}`;
    const stops = face.gradient.map((key, i, keys) =>
      `<stop offset="${i / (keys.length - 1)}" stop-color="${palette[key]}"/>`).join('');
    const mid = face.viewBox / 2;
    return `<svg viewBox="0 0 ${face.viewBox} ${face.viewBox}" aria-hidden="true">` +
      `<linearGradient id="${id}" x2="0" y2="1">${stops}</linearGradient>` +
      `<circle cx="${mid}" cy="${mid}" r="${mid * .7}" fill="${palette[inlay.color]}"/>` +
      `<path fill-rule="evenodd" fill="url(#${id})" d="${face.d}"/></svg>`;
  }
  return '';
}

/**
 * 顶栏只挂一次。切换工具时同步选中状态、页面标题、语言链接和数据来源。
 */
export function mountTopbar(ctx) {
  const { $, available, brand, lang, PUBLIC, forceMock } = ctx;
  // 品牌切换：切换时保留其他参数（如 preview），去掉锚点
  const nav = $('[data-brands]');
  // 查看单枚时，点站标收起详情并回到展台。
  $('.brand').addEventListener('click', () => {
    if (document.body.classList.contains('is-inspecting')) $('[data-close]').click();
  });
  for (const b of available) {
    const a = document.createElement('a');
    const p = new URLSearchParams(location.search);
    p.set('brand', b.brand.id);
    p.set('lang', lang);
    a.href = `?${p}`;
    a.className = 'brand-tab';
    const label = document.createElement('span');
    label.textContent = b.brand.name;
    a.innerHTML = toolIcon(b);
    a.append(label);
    nav.appendChild(a);
  }
  // 语言切换：并排显示「中」和「EN」；点另一侧跳到同一页面的另一种语言
  const sw = $('[data-lang-switch]');
  sw.setAttribute('aria-label', t('nav.lang'));
  for (const [code, label, hreflang] of [['zh', '中', 'zh-CN'], ['en', 'EN', 'en']]) {
    const a = document.createElement('a');
    const q = new URLSearchParams(location.search);
    q.set('lang', code);
    a.href = `?${q}${location.hash}`;
    a.textContent = label;
    a.lang = hreflang;
    if (code === lang) a.setAttribute('aria-current', 'true');
    sw.appendChild(a);
  }
  function select(brand) {
    document.documentElement.style.setProperty('--export-ink', brand.palette.background);
    document.documentElement.dataset.brand = brand.id;
    for (const a of nav.children) {
      const selected = new URL(a.href).searchParams.get('brand') === brand.id;
      a.classList.toggle('is-active', selected);
      if (selected) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    for (const a of sw.children) {
      const url = new URL(a.href);
      url.searchParams.set('brand', brand.id);
      url.hash = location.hash;
      a.href = url.href;
    }
    showSource(brand);
  }

  /** 页面标题和来源标签（本机数据 / 示例数据 / 公开版）。 */
  function showSource(brand) {
    const source = sourceInfo(brand.id, { forceMock });
    document.title = PUBLIC ? t('app.publicTitle', { name: PUBLIC.name || 'Agent Badges', brand: brand.name }) : t('app.title', { brand: brand.name });
    const sourceEl = $('[data-source]');
    sourceEl.removeAttribute('title');
    if (PUBLIC) {
      // 公开版只带日期（YYYY-MM-DD），按本地日期解析，避免时区把日子挪一天
      const at = new Date(`${source.generatedAt}T00:00:00`);
      sourceEl.textContent = t('source.public', {
        name: PUBLIC.name || 'Agent Badges',
        m: at.getMonth() + 1,
        d: at.getDate(),
        date: at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      });
      const a = document.createElement('a');
      a.href = PUBLIC.home;
      a.className = 'source-link';
      a.textContent = t('source.getYours');
      sourceEl.append(' · ', a);
    } else if (source.kind === 'local') {
      const at = new Date(source.generatedAt);
      const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
      sourceEl.textContent = t('source.local', {
        m: at.getMonth() + 1,
        d: at.getDate(),
        date: at.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        time,
      });
    } else {
      sourceEl.textContent = t('source.mock');
      sourceEl.title = t('source.mockHint');
      // 在线演示（GitHub Pages 的 /demo/）：给一个回到首页、看怎么装的入口
      if (location.pathname.includes('/demo/')) {
        const a = document.createElement('a');
        a.href = `../?lang=${lang}`;
        a.className = 'source-link';
        a.textContent = t('source.getYours');
        sourceEl.append(' · ', a);
      }
    }
  }

  select(brand);
  return { select };
}
