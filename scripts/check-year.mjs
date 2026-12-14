// 真实 CLI → 独立 HTML → 断网浏览器。所有目录都指向临时夹具，禁止借用本机个人记录。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchYearBrowser, packageRoot, readerTimeout, yearBin } from './year-browser.mjs';

if (!existsSync(join(packageRoot, 'dist/year.html'))) throw new Error('缺少年册模板，请检查安装包或运行 npm run build');
const root = mkdtempSync(join(tmpdir(), 'traces-'));
const env = { ...process.env, CLAUDE_CONFIG_DIR: join(root, 'cc'), CODEX_HOME: join(root, 'cx'), AGENT_BADGES_HOME: root };
const secret = 'PRIVATE-FIXTURE-DO-NOT-EXPORT';
const failures = [];
let browser;

function generate(name, ...args) {
  const file = join(root, name + '.html');
  execFileSync(process.execPath, [yearBin, 'year', ...args, '--no-open', '--out', file], { env });
  const html = readFileSync(file, 'utf8');
  assert(!html.includes(secret) && !html.includes(root), '导出含有私人字段或本机路径');
  return pathToFileURL(file).href;
}

function fixtures() {
  // 2024 只有闰日的历史用量。2025 的两条曲线从夜晚移到早晨，并有两种工具同日使用。
  // 将初次相遇和周年章都落在更早的年份，验证当年无新章时会跳过收藏盒。
  const days = { '2022-05-10': { tokens: 1 }, '2024-02-29': { tokens: 123, source: 'stats' } };
  for (const n of [10, 12, 14, 17]) days['2023-02-' + n] = { tokens: 11 * n, source: 'stats' };
  const paired = {};
  for (const month of [1, 3, 7, 8]) {
    const hours = Array(24).fill(0);
    hours[month < 4 ? 22 : 8] = 8;
    for (let day = 10; day <= 13; day++) {
      const date = `2025-0${month}-${day}`;
      days[date] = { humanTurns: 8, tokens: 500, hours, dispatches: month, prompt: secret };
      paired[date] = { turns: 3, tokens: 500, dispatches: 0, hours: hours.map(n => n ? 3 : 0) };
    }
  }
  writeFileSync(join(root, 'claude-code.ledger.json'), JSON.stringify({ days }));
  writeFileSync(join(root, 'codex.ledger.json'), JSON.stringify({ days: paired }));
}

async function openBook(url, phone = false) {
  const page = await browser.newPage({
    viewport: phone ? { width: 375, height: 812 } : { width: 1366, height: 850 },
    isMobile: phone && process.env.TRACES_BROWSER !== 'firefox', hasTouch: phone, offline: true, reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(readerTimeout);
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') failures.push(msg.text()); });
  page.on('request', (request) => {
    if (!/^(file|data|blob):/.test(request.url())) failures.push('外部请求 ' + request.url());
  });
  page.on('websocket', (ws) => failures.push('连接 ' + ws.url()));
  if (phone) await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return /webgl/.test(type) ? null : get.call(this, type, ...args);
    };
  });
  console.log('打开年册', phone ? '触屏二维' : '桌面', decodeURIComponent(new URL(url).pathname.split('/').pop()));
  await page.goto(url);
  await page.waitForSelector('body[data-ready="true"]');
  assert(await page.evaluate(() => performance.getEntriesByName('traces:landscape').length === 1), '首幅山川未就绪');
  assert.equal(await page.locator('#reader[data-ready], #wood canvas, #reflections').count(), 0, '首屏提前装订了书页');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, '页面横向溢出');
  return page;
}

// 触发浏览器真实的上下文丢失。等待画布替换后再检查二维上下文，避免测试本身先占用它。
async function loseContext(page, selector) {
  const before = await page.locator(selector).elementHandle();
  const lost = await before.evaluate(canvas => {
    const ext = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');
    if (!ext) return false;
    ext.loseContext();
    return true;
  });
  if (!lost) return false;
  if (selector === '#model') {
    await page.waitForSelector('#inspect #fallback.ready');
    return true;
  }
  await page.waitForFunction(old => !old.isConnected, before);
  assert(await page.locator(selector).evaluate(c => !!c.getContext('2d') && c.width > 0), '丢失上下文后未恢复平面版');
  return true;
}

// 通过实际键盘导航，等待书页状态改变，不把动画时长或滚动距离写死在脚本中。
async function advance(page) {
  const before = await page.getAttribute('body', 'data-progress');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction((was) => document.body.dataset.progress !== was, before);
}

async function desktop() {
  const page = await openBook(generate('双工具', '2025', '--from-ledger', '--lang', 'zh'));
  assert.equal(await page.textContent('h1'), '2025');
  const lightStates = () => page.locator('#light').evaluate(el =>
    [...new Set(el.getAnimations({ subtree: true }).map(a => a.playState))]);
  assert.deepEqual(await lightStates(), ['paused']);
  await page.click('#soundless');
  assert.deepEqual(await lightStates(), ['running']);
  await page.click('#soundless');
  assert.deepEqual(await lightStates(), ['paused']);
  await page.click('#down');
  await page.waitForSelector('#objects.live');
  assert.equal(await page.locator('#reader[data-ready]').count(), 0, '星环依赖手记初始化');
  assert.equal(await page.textContent('#number'), '16天');
  await page.locator('#objects').press('Enter');
  await page.waitForSelector('#archive[open] #turn');
  const lost = await loseContext(page, '#objects');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#archive', { state: 'hidden' });
  if (lost) {
    await page.locator('#objects').press('Enter');
    await page.waitForSelector('#archive[open] #turn');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#archive', { state: 'hidden' });
  }

  const seen = [];
  for (let i = 0; i < 8 && seen.length < 4; i++) {
    await advance(page);
    if (await page.isVisible('#mirror')) {
      seen.push(await page.getAttribute('#mirror', 'data-kind'));
      assert((await page.textContent('#mirror p')).trim(), '镜映缺少年度内容');
    }
  }
  assert.deepEqual(seen, ['light', 'week', 'rivers', 'branch']);
  await advance(page);
  assert(await page.locator('#yearCoin').evaluate((c) => Number(c.style.opacity) > 0), '年度币未出现');
  await loseContext(page, '#yearCoin');
  await advance(page);
  await page.click('#open');
  await page.waitForSelector('#reader[data-page="1"]');
  await page.click('#ticket');
  await page.waitForSelector('#reader[data-page="2"][data-fold="1"]');
  await page.click('#next');
  await page.waitForSelector('#reader[data-page="3"]');
  await page.click('#postmark');
  await page.waitForSelector('#reader[data-page="5"]');
  assert.match(await page.getAttribute('#volume', 'aria-label'), /2025-0[1378]-1[0-3]/);
  await page.click('#card');
  await page.waitForSelector('#reader[data-card="1"]');
  await page.click('#next');
  await page.click('#lid');
  await page.waitForSelector('#reader[data-lid="1"] #piece0');
  await page.click('#piece0');
  await page.waitForSelector('#inspect[open][data-case]');
  assert.equal(await page.locator('#model').evaluate(el => getComputedStyle(el).clipPath), 'none', '收藏章被圆形遮罩切边');
  if (await page.isVisible('#model')) await loseContext(page, '#model');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#inspect', { state: 'hidden' });
  await page.click('#next');
  await page.waitForSelector('#reader[data-page="7"] #money');
  await page.click('#return');
  await page.waitForSelector('#objects.live');
  await page.click('#skip');
  await page.waitForSelector('#reader:not([inert])[data-page="0"] #open');
  assert.equal(await page.locator('#reflections').count(), 1, '回看时重复挂载手记');
  assert.equal(await page.locator('#wood canvas').count(), 1, '回看时重复绘制木纹');
  assert.equal(await page.locator('#menu nav button[value="6"]').count(), 1, '回看时重复添加目录');
  await page.close();
  console.log('PASS 双工具星环、镜映、铸币、翻页与收藏盒');
}

async function phone() {
  const page = await openBook(generate('闰日', '2024', '--from-ledger', '--lang', 'en'), true);
  assert.equal(await page.textContent('h1'), '2024');
  assert.deepEqual(await page.evaluate(() => Object.keys(window.__TRACES__.book.tools)), ['claude-code']);
  await page.tap('#down');
  await page.waitForSelector('#objects.live');
  assert(await page.locator('#objects').evaluate((c) => !!c.getContext('2d')), '无 WebGL 时未使用平面版');
  await page.tap('#skip');
  await page.tap('#open');
  await page.waitForSelector('#reader[data-page="1"][data-side="0"]');
  await page.tap('#next');
  await page.waitForSelector('#reader[data-page="1"][data-side="1"]');
  await page.tap('#postmark');
  await page.waitForSelector('#reader[data-page="5"]');
  assert.match(await page.getAttribute('#volume', 'aria-label'), /2024-02-29/);
  await page.setViewportSize({ width: 812, height: 375 });
  await page.waitForSelector('#reader[data-page="5"][data-side="0"]');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForSelector('#postmark', { state: 'detached' });
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForSelector('#reader[data-page="7"][data-side="1"] #money');
  await page.tap('#money');
  await page.waitForSelector('#inspect[open][data-coin]');
  assert(await page.locator('#coin').evaluate(c => !!c.getContext('2d')), '无 WebGL 时无法阅读铸币');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#inspect', { state: 'hidden' });
  assert.equal(await page.locator('#menu nav button[value="6"]').count(), 0, '无徽章时出现了空收藏盒');
  await page.close();
  console.log('PASS 手机单工具短记录、闰日、无 WebGL 与无徽章');
}

async function sample() {
  const page = await openBook(generate('sample', '--sample', '--lang', 'en'));
  assert.deepEqual(await page.evaluate(() => window.__TRACES__), { sample: true, lang: 'en' });
  await page.click('#mark');
  await page.waitForSelector('#printDialog[open]');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#savePrint')]);
  assert.equal(download.suggestedFilename(), 'Traces-2026.png');
  const png = readFileSync(await download.path());
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert(png.readUInt32BE(16) >= 1000 && png.length > 10000, '风景图尺寸或内容异常');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#printDialog', {state: 'hidden'});
  await page.close();
  console.log('PASS 离线示例与风景图下载');
}

async function sparse() {
  const page = await openBook(generate('短篇', '2023', '--from-ledger', '--lang', 'zh'), true);
  await page.tap('#down');
  await page.waitForSelector('#objects.live');
  for (let i = 0; i < 6 && !await page.isVisible('#mirror'); i++) await advance(page);
  assert.equal(await page.getAttribute('#mirror', 'data-kind'), 'tide');
  assert.match(await page.locator('#mirror canvas').getAttribute('aria-label'), /每日用量/);
  await advance(page);
  assert(await page.locator('#yearCoin').evaluate(c => Number(c.style.opacity) > 0));
  await page.close();
  console.log('PASS 四天用量的短篇只绘制潮汐，随后进入铸币');
}

async function story() {
  const page = await openBook(generate('镜映', '--sample', '--lang', 'zh'), true);
  await page.click('#down');
  await page.waitForSelector('#objects.live');
  const expected = ['light', 'week', 'bridges', 'rivers', 'blueprint', 'branch', 'constellations'];
  for (let i = 0; i < 3; i++) await advance(page);
  const journey = [...expected, ...expected.slice(0, -1).reverse()];
  for (const [i, kind] of journey.entries()) {
    await page.keyboard.press(i < expected.length ? 'ArrowRight' : 'ArrowLeft');
    await page.waitForSelector('#mirror[data-kind="' + kind + '"]:not([hidden])');
    const chart = page.locator('#mirror');
    assert(await chart.locator('canvas').getAttribute('aria-label'), '图版缺少读屏描述');
    assert(await chart.locator('p span').evaluateAll(spans => spans.every(s => {
      const box = s.getBoundingClientRect();
      return box.left >= 0 && box.right <= innerWidth;
    })), kind + ' 窄屏文案溢出');
  }
  await page.close();
  console.log('PASS 七幅镜映手机前进与回看');
}

try {
  fixtures();
  browser = await launchYearBrowser();
  await desktop();
  await phone();
  await sparse();
  await sample();
  await story();
  assert.deepEqual(failures, []);
} finally {
  if (failures.length) console.error(failures);
  await browser?.close();
  rmSync(root, { recursive: true, force: true });
}
