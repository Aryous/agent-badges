// 离线对照已构建的单文件徽章墙。只用示例，每轮新开上下文，不把历史记录和缓存带进测量。
// node scripts/bench-wall.mjs [dist/index.html] [次数]
import { pathToFileURL } from 'node:url';
import { launchChrome } from './browser.mjs';

const file = pathToFileURL(process.argv[2] ?? 'dist/index.html');
file.search = '?source=mock&lang=zh&brand=claude-code&theme=dark';
const runs = Number(process.argv[3] ?? 5);
if (!Number.isInteger(runs) || runs < 1) throw new Error('次数必须为正整数');

async function measure(browser) {
  const page = await browser.newPage({ offline: true, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  try {
    await page.goto(file.href, { waitUntil: 'domcontentloaded' });
    return await page.evaluate(async () => {
      const now = () => performance.now();
      const frame = () => new Promise(requestAnimationFrame);
      async function until(condition) {
        const limit = now() + 180000;
        while (!condition()) {
          if (now() > limit) throw new Error('超时：' + condition);
          await frame();
        }
      }
      const loaded = img => img?.complete && img.naturalWidth > 0;
      const center = () => document.querySelector('[data-recent] [data-place="center"] img');
      const ready = () => {
        if (!window.__badgeApp?.ready || document.querySelector('.tile.is-loading')) return false;
        // 解码失败也会撤掉占位。漏图的轮次不能记为更快。
        const images = [...document.querySelectorAll('#series .tile-art img')];
        if (!images.length || images.length !== window.__badgeApp.ids.length || !images.every(loaded)) {
          throw new Error('整墙缩略图缺失或解码失败');
        }
        return true;
      };
      const active = brand => window.__badgeApp?.brand === brand;
      const switchTo = brand => document.querySelector(`.brand-tab[href*="brand=${brand}"]`).click();
      const ms = {};
      await until(() => loaded(center()));
      ms.center = now();
      await until(() => [...document.querySelectorAll('[data-recent] img')].every(loaded));
      ms.showcase = now();
      // 模拟快速滑至页尾。单独测量最后一枚和整墙，避免只把等待转移到别处。
      const last = document.querySelector('#series .series:last-child .tile:last-child');
      const scroll = now();
      last.scrollIntoView({ block: 'center', behavior: 'instant' });
      await until(() => !last.classList.contains('is-loading'));
      ms.lastAfterScroll = now() - scroll;
      await until(ready);
      ms.wall = now();
      const start = now();
      switchTo('codex');
      await until(() => active('codex') && loaded(center()));
      ms.switchCenter = now() - start;
      await until(ready);
      ms.switchWall = now() - start;
      const back = now();
      switchTo('claude-code');
      await until(() => active('claude-code') && loaded(center()) && ready());
      ms.cachedReturn = now() - back;
      const open = now();
      center().closest('button').click();
      await until(() => document.querySelector('#overlay.is-open'));
      await frame();
      ms.openOverlay = now() - open;
      return Object.fromEntries(Object.entries(ms).map(([key, value]) => [key, Math.round(value)]));
    });
  } finally {
    await page.close();
  }
}

const browser = await launchChrome();
try {
  const samples = [];
  for (let i = 0; i < runs; i++) {
    const sample = await measure(browser);
    console.log(i + 1, JSON.stringify(sample));
    samples.push(sample);
  }
  const median = values => {
    values.sort((a, b) => a - b);
    return (values[Math.floor(values.length / 2)] + values[Math.ceil(values.length / 2) - 1]) / 2;
  };
  console.log('中位数 (ms)', JSON.stringify(Object.fromEntries(
    Object.keys(samples[0]).map(key => [key, median(samples.map(s => s[key]))]),
  )));
} finally {
  await browser.close();
}
