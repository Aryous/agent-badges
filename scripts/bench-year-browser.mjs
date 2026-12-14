// 先构建，再运行 node scripts/bench-year-browser.mjs。只读取未注入的离线模板。
// 五轮均重新建浏览器上下文，不并行争用显卡。窄屏模拟只改变视口、像素比和触摸能力。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { launchChrome, chromeArgs } from './browser.mjs';
import { personalDataIn } from './demo-guard.mjs';
import { bindYear, sampleYear } from '../src/yearbook/afterglow/data.js';
import { compose } from '../src/yearbook/story/compose.js';
import { journey } from '../src/yearbook/runtime/experience.js';

const template = new URL('../dist/year.html', import.meta.url);
assert(!personalDataIn(readFileSync(template, 'utf8')), '浏览器基准只接受未注入的年册模板');
const rounds = 5, durationMs = 800;
const { moments, works } = compose(bindYear(await sampleYear(), true));
const { total, stretch, start, span } = journey(moments.length, works.length);
const river = works.findIndex(w => w.kind === 'rivers');
assert(river >= 0, '合成示例缺少合流');
const galleryAt = phase => stretch(start + span * (river + phase) / works.length);
const ranges = { orbit: [stretch(.32), stretch(.53)], rivers: [galleryAt(.27), galleryAt(.73)] };
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

// 只记弱引用，避免脚本自身持有已离场的离屏画版。尺寸之和是画布像素数，不等同于显存。
function trackCanvases() {
  const canvases = [], seen = new WeakSet();
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...args) {
    const ctx = get.apply(this, args);
    if (ctx && !seen.has(this)) {
      seen.add(this);
      canvases.push(new WeakRef(this));
    }
    return ctx;
  };
  window.__countTracesCanvases = () => {
    const alive = canvases.map(ref => ref.deref()).filter(c => c?.width && c.height);
    return { canvases: alive.length, pixels: alive.reduce((n, c) => n + c.width * c.height, 0) };
  };
}

// 用真实滚动驱动页面。首轮编译、章节切入和强制回收均不占稳态动画的取样窗口。
// 只统计运行时实际重绘的帧，浏览器提供的 RAF 机会本身不能证明作品已更新。
async function measure({ ranges, total, durationMs }) {
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const scroll = fraction => scrollTo({ top: fraction * Math.round(total * innerHeight), behavior: 'instant' });
  const orbit = () => document.querySelector('#objects.live');
  const rivers = () => document.querySelector('#mirror[data-kind="rivers"]:not([hidden])');
  const scale = () => +(orbit().width / orbit().clientWidth).toFixed(2);
  async function seek(where, visible) {
    scroll(where);
    const start = performance.now();
    do {
      await frame();
      if (performance.now() - start > 20000) throw new Error('滚动后未到达指定作品');
    } while (!visible() || Math.abs(+document.body.dataset.progress - where) > .001);
  }
  async function segment([from, to], visible) {
    await seek(from, visible);
    const times = [];
    const observer = new MutationObserver(() => {
      const time = document.timeline.currentTime;
      if (visible() && time != null && time !== times.at(-1)) times.push(time);
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-progress'] });
    const start = await frame();
    let progress = 0;
    do {
      scroll(from + (to - from) * progress);
      progress = Math.min(1, (await frame() - start) / durationMs);
    } while (progress < 1);
    observer.disconnect();
    if (times.length < 2 || !visible()) throw new Error('没有测到连续绘制帧');
    const elapsed = times.at(-1) - times[0];
    const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
    return {
      frames: gaps.length, ms: Math.round(elapsed), fps: +(gaps.length * 1000 / elapsed).toFixed(1),
      p95FrameMs: +gaps[Math.ceil(gaps.length * .95) - 1].toFixed(1),
    };
  }
  const landscapeMs = Math.round(performance.getEntriesByName('traces:landscape')[0].startTime);
  const orbitStats = await segment(ranges.orbit, orbit);
  const orbitScale = scale();
  const renderer = orbit().getContext('webgl2') ? 'webgl2' : '2d';
  const riversStats = await segment(ranges.rivers, rivers);
  // 往返只用于检查资源，关掉过渡以便每轮落在同一个位置。
  document.querySelector('#soundless').click();
  window.__revisitTraces = async () => {
    await seek(ranges.orbit[0], orbit);
    await seek(ranges.rivers[0], rivers);
  };
  return { landscapeMs, orbit: orbitStats, rivers: riversStats, orbitScale, renderer };
}

async function resources(page, cdp) {
  await cdp.send('HeapProfiler.collectGarbage');
  const { usedSize } = await cdp.send('Runtime.getHeapUsage');
  const { nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters');
  const surfaces = await page.evaluate(() => window.__countTracesCanvases());
  return { ...surfaces, nodes, jsEventListeners, jsHeapBytes: usedSize };
}

async function run(browser, viewport, phone) {
  const page = await browser.newPage({
    viewport, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone,
    offline: true, reducedMotion: 'no-preference',
  });
  try {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) errors.push('页面尝试访问外部资源'); });
    page.on('websocket', () => errors.push('页面尝试连接 WebSocket'));
    await page.addInitScript(trackCanvases);
    await page.goto(template.href + '?lang=zh');
    await page.waitForSelector('body[data-ready=true]');
    const sample = await page.evaluate(measure, { ranges, total, durationMs });
    const cdp = await page.context().newCDPSession(page);
    await page.evaluate(() => window.__revisitTraces());
    const before = await resources(page, cdp);
    await page.evaluate(() => window.__revisitTraces());
    const after = await resources(page, cdp);
    assert.deepEqual(errors, []);
    return { ...sample, before, after };
  } finally {
    await page.close();
  }
}

const browser = await launchChrome();
try {
  const device = {
    cpu: cpus()[0]?.model, platform: process.platform, arch: process.arch,
    node: process.version, chrome: browser.version(), chromeArgs: chromeArgs(),
  };
  const results = {};
  for (const [key, width, height, targetFps] of [['desktop', 1440, 900, 60], ['phone', 390, 844, 30]]) {
    const viewport = { width, height }, samples = [];
    for (let i = 0; i < rounds; i++) {
      const sample = await run(browser, viewport, key === 'phone');
      samples.push(sample);
      console.error(key, i + 1, '首幅', sample.landscapeMs, 'ms 星环', sample.orbit.fps, 'FPS 合流', sample.rivers.fps, 'FPS');
    }
    const landscapeMs = median(samples.map(s => s.landscapeMs));
    const orbitFps = median(samples.map(s => s.orbit.fps));
    const riversFps = median(samples.map(s => s.rivers.fps));
    const degradedRounds = samples.filter(s => s.renderer === '2d' || s.orbitScale <= 1).length;
    results[key] = {
      viewport, targetFps, landscapeBudgetMs: 1500, landscapeMs, orbitFps, riversFps, degradedRounds,
      landscapeOnBudget: landscapeMs <= 1500, orbitAtTarget: orbitFps >= targetFps, riversAtTarget: riversFps >= targetFps,
      canvasDelta: median(samples.map(s => s.after.canvases - s.before.canvases)),
      listenerDelta: median(samples.map(s => s.after.jsEventListeners - s.before.jsEventListeners)),
      samples,
    };
  }
  console.log(JSON.stringify({ device, rounds, durationMs, results }, null, 2));
} finally {
  await browser.close();
}
