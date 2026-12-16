import { wallScale } from '../browser.mjs';

// 软件渲染（CI）下页面的 load 事件可能超过 Playwright 默认的 30 秒，和后面的就绪等待一样放宽到 3 分钟
export const NAV_TIMEOUT = 180000;

// 固定使用示例数据，检查结果不随本机真实数据变化
function withMock(address) {
  const target = new URL(address);
  target.searchParams.set('source', 'mock');
  target.searchParams.set('lang', 'zh');
  return target.href;
}
export const url = withMock(process.argv[2] ?? 'http://localhost:5199/');
export const out = process.argv[3] ?? 'screenshots';
// 示例账本固定到 2026 年 10 月。固定日历以覆盖铸造中的当年和已封存的上一年，动画仍按真实帧推进。
const sampleTime = new Date('2026-12-15T12:00:00Z');
export const results = [];
export const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

// ---------- 按条件等待（不按墙钟固定等待） ----------
// 渲染循环每帧最多推进 0.1 秒（src/app/loop.js），CSS 过渡也只在出帧时前进。软件渲染（CI）一帧要一两秒，
// 固定等待里动画几乎没走：吸附没停稳、预览框还没淡入就读了状态。下面的等待都逐帧检查页面里可观察的状态，
// 真实显卡上很快满足，和原来的固定等待差不多长。等待失败时带上场景名称，保留浏览器的原始异常。
export const WAIT_TIMEOUT = 180000;
// 全尺寸海报需要绘制另一个工具的整套徽章。与主页图、高清浮雕共用软件渲染预算。
export const ART_TIMEOUT = process.env.CI || process.env.CHROME_GL === 'software' ? 600000 : WAIT_TIMEOUT;

export async function prepareWall(page) {
  // SwiftShader 的点击回执和整屏截图也排在三维绘制之后。与年册、主页图采用相同的慢机预算。
  if (process.env.CI || process.env.CHROME_GL === 'software') page.setDefaultTimeout(WAIT_TIMEOUT);
  await page.clock.setFixedTime(sampleTime);
}

export async function waitUntil(page, label, fn, arg, timeout = WAIT_TIMEOUT) {
  try {
    await page.waitForFunction(fn, arg, { polling: 'raf', timeout });
  } catch (cause) {
    throw new Error(`等待失败：${label}`, { cause });
  }
}

/** 获得动画（飞入 + 高光）播完。播放期间「重播」按钮禁用；未解锁的徽章没有动画，按钮隐藏。播放中拖动会被忽略。 */
export async function waitAwardDone(page) {
  await waitUntil(page, '获得动画播完', () => {
    const b = document.querySelector('[data-replay]');
    return b.hidden || !b.disabled;
  });
}

// Esc 同步退出查看模式，遮罩和渲染循环在退场结束后才收起。慢帧下分别验证两步。
export async function dismissInspector(page) {
  await page.keyboard.press('Escape');
  if (await page.locator('body.is-inspecting').count()) throw new Error('Esc 没有退出单枚查看');
  await waitUntil(page, '单枚查看退场完成', () => {
    const overlay = document.querySelector('#overlay');
    return overlay.hidden && getComputedStyle(overlay).display === 'none';
  });
}

export async function waitAccumulated(page) {
  // 回正时取整的画面指纹偶尔短暂重合。要求至少三帧且持续 150ms，记录满足条件的那一帧。
  await page.evaluate(() => { window.__accumSample = { frames: 0 }; });
  await waitUntil(page, '停稳后持续显示超采样画面', () => {
    const sample = window.__accumSample;
    sample.visibility = getComputedStyle(document.querySelector('#stage-accum')).visibility;
    if (sample.visibility !== 'visible') {
      sample.frames = 0;
      return false;
    }
    if (!sample.frames++) sample.start = performance.now();
    return sample.frames >= 3 && performance.now() - sample.start >= 150;
  }, null, ART_TIMEOUT);
  return page.evaluate(() => window.__accumSample.visibility);
}

// 点击就会启动制图。软件渲染时点击回执可能晚于首批绘制，预览解码和下载文件也分别完成。
export async function showPoster(page, mode) {
  const selector = mode ? `[data-poster-modes] [data-mode="${mode}"]` : '[data-share]';
  const deadline = performance.now() + ART_TIMEOUT;
  await page.locator(selector).click({ timeout: ART_TIMEOUT });
  await waitUntil(page, `海报预览与下载就绪（${mode ?? '默认'}）`, selected => {
    const app = window.__badgeApp;
    const preview = document.querySelector('[data-poster-preview] img');
    return (!selected || app.posterMode === selected) && app.posterReady && !!app.posterURL
      && preview?.complete && preview.naturalWidth > 0;
  }, mode, Math.max(1, deadline - performance.now()));
}

/** 定角只改角度，直到渲染循环更新 face 才能确认翻面。 */
export async function positionFace(page, side) {
  await page.evaluate(target => window.__badgeApp.setAngle(target === 'back' ? Math.PI : 0), side);
  await waitUntil(page, `显示指定面 ${side}`, target => {
    const { face, spin } = window.__badgeApp;
    return face === target && !spin.dragging && Math.abs(Math.sin(spin.angle)) < 0.02;
  }, side);
}

/** 真实拖动与甩动：必须进入吸附阶段，角度、倾斜及二者的速度均连续两帧达标。 */
export async function waitSpinRest(page) {
  await page.evaluate(() => { window.__spinRest = { frames: 0, stable: 0 }; });
  try {
    await waitUntil(page, '松手后吸附并回正', () => {
      const { spin: s, face } = window.__badgeApp;
      const sample = window.__spinRest;
      sample.frames++;
      sample.spin = s;
      sample.face = face;
      const settled = !s.dragging && s.snapping && Math.abs(Math.sin(s.angle)) < 0.02
        && Math.abs(s.tilt) < 0.02 && Math.abs(s.vel) < 0.05 && Math.abs(s.tiltVel) < 0.05;
      sample.stable = settled ? sample.stable + 1 : 0;
      return sample.stable >= 2;
    });
  } catch (error) {
    const last = await page.evaluate(() => window.__spinRest).catch(() => null);
    throw new Error(`${error.message}，末帧 ${JSON.stringify(last)}`, { cause: error });
  }
  return page.evaluate(() => window.__spinRest);
}

/** 单枚查看里说明文字（导出面板打开时淡出、收起时淡回来）的透明度停在 value。 */
const INFO_TEXT = ['[data-kicker]', '[data-title]', '[data-desc]', '[data-hint]'];
export async function infoTextAt(page, value) {
  await waitUntil(page, `说明文字透明度到 ${value}`, ([sel, v]) => sel.every((s) => getComputedStyle(document.querySelector(s)).opacity === v), [INFO_TEXT, value]);
  return page.evaluate((sel) => sel.map((s) => getComputedStyle(document.querySelector(s)).opacity), INFO_TEXT);
}

/**
 * 导出面板开着时点「全部徽章」退出单枚查看：说明文字不能先淡回来再跟着信息区淡出。
 * 按住 120ms 再松开，和真人点击一样先收到 pointerdown 再收到 click。逐帧记下说明文字的有效透明度
 * （文字 × 信息区 × 遮罩是否还显示），至少 400ms、直到遮罩藏起来。遮罩藏起来后整块不显示，记 0。
 */
export async function leaveWithPanelOpen(page) {
  await page.locator('[data-export-toggle]').click();
  const before = await infoTextAt(page, '0');
  const sampling = page.evaluate((sel) => new Promise((resolve) => {
    const overlay = document.querySelector('#overlay');
    const info = document.querySelector('#inspector .info');
    const t0 = performance.now();
    const samples = [];
    const tick = () => {
      const t = performance.now() - t0;
      const text = Math.max(...sel.map((s) => Number(getComputedStyle(document.querySelector(s)).opacity)));
      const shown = overlay.hidden ? 0 : Number(getComputedStyle(info).opacity);
      samples.push({ t: Math.round(t), text, info: shown, eff: text * shown });
      if (t >= 400 && overlay.hidden) resolve(samples);
      else requestAnimationFrame(tick);
    };
    tick();
  }), INFO_TEXT);
  const box = await page.locator('[data-close]').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(120);
  await page.mouse.up();
  const samples = await sampling;
  const open = Math.max(...before.map(Number));
  const peak = Math.max(...samples.map((s) => s.eff));
  // 每 80ms 左右取一个点写进说明，方便对照
  const series = [];
  let last = -Infinity;
  for (const s of samples) {
    if (s.t - last < 80) continue;
    last = s.t;
    series.push(`${s.t}ms ${s.text.toFixed(2)}×${s.info.toFixed(2)}`);
  }
  return { open, peak, n: samples.length, series: series.join(' · ') };
}

/** 导出预览框淡入完成（0.35 秒的 CSS 过渡，出帧才会前进）。 */
export async function waitFrameShown(page) {
  await waitUntil(page, '预览框淡入', () => getComputedStyle(document.querySelector('#export-frame')).opacity === '1');
}

// ready 代表整墙缩略图已画完。单独计时，避免把新开页面和交互的成本混在一起。
export async function openWall(page, tag, { address = url, layoutOnly = false } = {}) {
  await prepareWall(page);
  const start = performance.now();
  await page.goto(address, { timeout: NAV_TIMEOUT });
  // 读屏和滑盖布局只依赖已经排好的日历；不必等屏幕外的三维缩略图。
  if (layoutOnly) {
    await page.locator('.proof-pull[aria-expanded]').waitFor({ state: 'visible', timeout: WAIT_TIMEOUT });
    return;
  }
  await page.waitForFunction(() => window.__badgeApp?.ready, null, { timeout: WAIT_TIMEOUT });
  await waitUntil(page, '整墙缩略图解码', () => !document.querySelector('.tile.is-loading'));
  const images = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll('#series .tile')];
    const broken = tiles.filter(tile => {
      const img = tile.querySelector('.tile-art img');
      return !img?.complete || !img.naturalWidth;
    }).map(tile => tile.dataset.id);
    return { count: tiles.length, expected: window.__badgeApp.ids.length, broken };
  });
  check(`[${tag}] 每枚徽章的缩略图都已解码`,
    images.count > 0 && images.count === images.expected && !images.broken.length, JSON.stringify(images));
  console.log(`  [${tag}] 导航至整墙缩略图就绪 ${((performance.now() - start) / 1000).toFixed(1)}s`);
}

export async function session(browser, viewport, tag) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: wallScale(tag) });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  // 在应用启动前采样日历出现的第一帧。等缩略图画完再检查会错过无样式闪屏。
  await page.addInitScript(() => {
    function sample() {
      const svg = document.querySelector('.wall-actions a svg');
      if (!svg) return requestAnimationFrame(sample);
      const root = document.documentElement;
      const { width, height } = svg.getBoundingClientRect();
      window.__wallFirstFrame = {
        width, height, fill: getComputedStyle(svg).fill,
        theme: root.dataset.theme, scheme: getComputedStyle(root).colorScheme,
      };
    }
    requestAnimationFrame(sample);
  });
  await openWall(page, tag);
  const first = await page.evaluate(() => window.__wallFirstFrame);
  const label = await page.locator('[data-light-switch]').getAttribute('aria-label');
  check(`${tag} 首帧日历图标没有放大或变成黑块`,
    first.width <= 24 && first.height <= 24 && first.fill === 'none', JSON.stringify(first));
  check(`${tag} 首帧光线和主题开关一致，开关有读屏名称`,
    first.scheme === first.theme && first.theme === await page.locator('html').getAttribute('data-theme')
      && label === (first.theme === 'light' ? '切换至午夜主题' : '切换至日光主题'), label);
  await page.screenshot({ path: `${out}/${tag}-wall.png`, fullPage: true });
  return { page, errors };
}
