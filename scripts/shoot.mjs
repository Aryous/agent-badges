// 用法：node scripts/shoot.mjs [url] [outDir] [分组]。本机默认跑全套，CI 每组独占一个运行器。
import { appendFileSync, mkdirSync } from 'node:fs';
import { launchChrome } from './browser.mjs';
import { out, results } from './wall/support.mjs';
import { desktop } from './wall/desktop.mjs';
import { collection } from './wall/collection.mjs';
import { heatmap } from './wall/heatmap.mjs';
import { medals } from './wall/medals.mjs';
import { sharing } from './wall/sharing.mjs';
import { mobile } from './wall/mobile.mjs';
import { variants } from './wall/variants.mjs';

const suites = { desktop, collection, heatmap, medals, sharing, mobile, variants };
const requested = process.argv[4];
if (requested !== undefined && !Object.hasOwn(suites, requested)) {
  throw new Error(`未知徽章墙分组 ${requested}，可选 ${Object.keys(suites).join(', ')}`);
}
mkdirSync(out, { recursive: true });

const browser = await launchChrome({ cpuCanvas: true });
try {
  for (const name of requested ? [requested] : Object.keys(suites)) {
    const start = performance.now();
    const offset = results.length;
    console.log(`[wall] 开始 ${name}`);
    let finished = false;
    try {
      await suites[name](browser);
      if (results.length === offset) throw new Error(`${name} 没有执行检查`);
      finished = true;
    } finally {
      // 超时也保留出错前已完成的检查和耗时，异常继续交给上层处理。
      const checks = results.slice(offset);
      const seconds = ((performance.now() - start) / 1000).toFixed(1);
      const line = `[wall] ${name} · ${finished ? '' : '中断 · '}${checks.filter(r => r.ok).length}/${checks.length} 通过 · ${seconds}s`;
      console.log(line);
      if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + '\n');
    }
  }
} finally {
  await browser.close();
}
const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} 通过`);
if (failed.length) process.exitCode = 1;
