// 检查构建好的 GitHub Pages 站点（先运行 npm run build:site）：
// 落地页、画廊、热力图、徽章墙和年册都能正常显示，手机上不横向溢出，全站只用示例数据。
import { launchChrome } from './browser.mjs';
import { injectedGlobals, personalDataIn } from './demo-guard.mjs';
// 软件渲染（CI）下页面的 load 事件可能超过 Playwright 默认的 30 秒，和后面的就绪等待一样放宽到 3 分钟
const NAV_TIMEOUT = 180000;
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { brandById } from '../src/brands/index.js';

// 徽章数量从注册表读取，新增徽章后不用再改这里（脚本属于工具，可以直接点名这两个工具）
const CLAUDE_COUNT = brandById('claude-code').badges.length;
const CODEX_COUNT = brandById('codex').badges.length;

const ROOT = 'dist-site';
for (const file of ['index.html', 'guide.html', 'demo/index.html', 'year.html']) {
  const path = join(ROOT, file);
  if (!existsSync(path)) throw new Error(`缺少 ${path}，先运行 npm run build:site`);
  const leak = personalDataIn(readFileSync(path, 'utf8'));
  if (leak) throw new Error(`${path}：${leak}`);
}
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.woff': 'font/woff', '.woff2': 'font/woff2',
};
// 与 GitHub Pages 项目站点一致，避免根路径测试放过意外写成绝对路径的资源和跳转。
const mount = '/agent-badges/';
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!path.startsWith(mount)) return res.writeHead(404).end();
  let p = normalize(join(ROOT, path.slice(mount.length)));
  if (p !== ROOT && !p.startsWith(ROOT + sep)) return res.writeHead(403).end();
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  if (!existsSync(p)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' });
  res.end(readFileSync(p));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}${mount}`;

const browser = await launchChrome();
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

async function visit(path, viewport, ready, options = {}) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2, ...options });
  const errors = [];
  await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => errors.push(`请求失败 ${r.url()}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(base + path, { timeout: NAV_TIMEOUT });
  await page.waitForFunction(ready, null, { timeout: 180000 });
  const injected = await page.evaluate(keys => keys.filter(key => key in window), injectedGlobals);
  check(`[${path}] 未注入个人数据或身份`, injected.length === 0, injected.join(', '));
  return { page, errors };
}

const viewports = [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]];
const yearCommand = 'npx agent-badges@latest year 2026';
const setup = [
  ['plugin', 'agent', [
    '/plugin install agent-badges --marketplace Aryous/agent-badges',
    'codex plugin marketplace add Aryous/agent-badges && codex plugin add agent-badges@agent-badges',
  ]],
  ['terminal', 'year', ['npx agent-badges', yearCommand]],
];

// 用替身接收复制操作，不读写测试机器的剪贴板。
function mockClipboard() {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true, value: { writeText: async (text) => { window.__copied = text; } },
  });
}

for (const [tag, viewport] of viewports) {
  // 软件渲染时直接跳到每幕的关键帧，连续动画与手势由独立页的交互测试覆盖。
  const locale = tag === 'desktop' ? 'en-US' : 'zh-CN';
  const { page, errors } = await visit('', viewport, () => window.mintReady, { locale, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  const live = await page.evaluate(() => {
    const gl = document.querySelector('#story:not(.static) #metal:not([hidden])')?.getContext('webgl2');
    return !!gl && !gl.isContextLost();
  });
  check(`[${tag}] 首页启用 WebGL，徽章可交互`, live && (await page.locator('#watch:not([inert])').isVisible()));
  check(`[${tag}] 首屏无横向溢出`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const checkLanguage = async (lang) => {
    const state = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      tag: document.querySelector('#hero [data-t="tag"]').textContent,
      actions: [...document.querySelectorAll('header a[href="#cta"], #cta button[data-setup], .samples a')].map(el => el.textContent.trim()),
      demo: document.querySelector('.samples [data-demo-link]')?.getAttribute('href'),
      year: document.querySelector('.samples [data-year-link]')?.getAttribute('href'),
    }));
    check(
      `[${tag}] 首页文案、演示和安装入口同步为 ${lang}`,
      state.lang === (lang === 'zh' ? 'zh-CN' : 'en') && state.actions.length === 5 &&
        [state.tag, ...state.actions].every(s => (lang === 'zh' ? /\p{Script=Han}/u : /[A-Za-z]/).test(s)) &&
        state.year === `./year.html?lang=${lang}` && state.demo === `./demo/?lang=${lang}`,
      JSON.stringify(state),
    );
  };
  await checkLanguage(locale.slice(0, 2));
  await page.screenshot({ path: `screenshots/site-home-${tag}.png` });
  await page.locator('#lang').click({ timeout: NAV_TIMEOUT });
  const lang = locale === 'en-US' ? 'zh' : 'en';
  await checkLanguage(lang);
  const jump = (t) => page.evaluate((t) => {
    scrollTo(0, t * (document.querySelector('#story').offsetHeight - document.querySelector('.pin').offsetHeight));
  }, t);
  await jump(0.68);
  await page.locator('#fleet').waitFor({ timeout: NAV_TIMEOUT });
  check(`[${tag}] 多枚徽章穿行时收藏墙不可操作`, await page.locator('#vault').evaluate((el) => el.inert));
  await jump(1);
  await page.locator('#vault:not([inert])').waitFor({ timeout: NAV_TIMEOUT });
  const images = page.locator('#grid .piece:visible img');
  await page.waitForFunction(() => [...document.querySelectorAll('#grid img')].every((img) => img.complete), null, { timeout: NAV_TIMEOUT });
  const loaded = await images.evaluateAll((imgs) => imgs.filter((img) => img.naturalWidth > 0).length);
  const total = CLAUDE_COUNT + CODEX_COUNT;
  check(`[${tag}] 全景收藏墙显示全部 ${total} 枚徽章`, loaded === total && (await images.count()) === total, String(loaded));
  check(`[${tag}] 全景无横向溢出`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: `screenshots/site-vault-${tag}.png` });
  await jump(0);
  await page.locator('header a[href="#cta"]').click({ timeout: NAV_TIMEOUT });
  await page.waitForFunction(() => {
    const rect = document.querySelector('#cta [data-setup]').getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= innerHeight;
  });
  check(`[${tag}] 开始使用直达本页操作区`, new URL(page.url()).pathname === mount);
  await page.locator('#cta .samples').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const badges = [...document.querySelectorAll('.samples [data-demo-link] img')];
    return badges.length === 3 && badges.every(img => img.naturalWidth > 0) &&
      document.querySelector('.samples [data-year-link] canvas')?.width > 300;
  }, null, { timeout: NAV_TIMEOUT });
  check(`[${tag}] 两张示例卡片可见且无横向溢出`, await page.locator('.samples a:visible').count() === 2 &&
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: `screenshots/site-cta-${tag}.png` });
  await page.evaluate(mockClipboard);
  const dialog = page.locator('dialog#setup');
  for (const [mode, section, expected] of setup) {
    const trigger = page.locator(`#cta button[data-setup="${mode}"]`);
    await trigger.click();
    await dialog.waitFor();
    const commands = await dialog.locator('code:visible').allTextContents();
    const copies = dialog.locator('button.copy:visible');
    const guide = await dialog.locator('[data-guide-link]').getAttribute('href');
    check(`[${tag}] ${mode} 使用本页弹窗，指南保留语言和对应章节`,
      guide === `./guide.html?lang=${lang}#${section}` &&
      await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().width <= innerWidth), guide);
    if (mode === 'plugin') await page.screenshot({ path: `screenshots/site-setup-${tag}.png` });
    check(`[${tag}] ${mode} 展示两条可复制的命令`, commands.length === expected.length &&
      await copies.count() === expected.length && expected.every((cmd, i) => commands[i] === cmd), JSON.stringify(commands));
    for (const [i, command] of expected.entries()) {
      await copies.nth(i).click();
      check(`[${tag}] ${mode} 复制第 ${i + 1} 条命令与显示一致`, await page.evaluate(() => window.__copied) === command);
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    check(`[${tag}] Escape 关闭 ${mode} 并恢复焦点`, await trigger.evaluate(el => document.activeElement === el));
  }
  await page.goto(base + '?lang=zh', { timeout: NAV_TIMEOUT });
  await page.waitForFunction(() => window.mintReady, null, { timeout: NAV_TIMEOUT });
  await checkLanguage('zh');
  check(`[${tag}] 首页控制台无报错`, errors.length === 0, errors.join(' | '));
  await page.close();
}

for (const [tag, viewport] of viewports) {
  const lang = tag === 'desktop' ? 'en' : 'zh';
  const path = tag === 'desktop' ? '?lang=en#agent' : 'guide.html?lang=zh#year';
  const { page, errors } = await visit(path, viewport, () => window.__site?.ready);
  if (tag === 'desktop') check('旧首页安装链接仍能直达英文插件安装区', page.url() === base + 'guide.html?lang=en#agent');
  await page.waitForTimeout(800);
  const heroPixels = await page.evaluate(() => {
    const c = document.querySelector('#hero-stage');
    return c.width > 0 && c.height > 0;
  });
  check(`[${tag}] 指南首屏 3D 画布已渲染`, heroPixels);
  const invitation = page.locator('[data-year-link]');
  if (tag === 'mobile') check('手机年册入口直达指南的年册区', await invitation.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return rect.top < innerHeight && rect.bottom > 0;
  }));
  await invitation.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('[data-year-link] canvas').width > 300, null, { timeout: NAV_TIMEOUT });
  await page.evaluate(mockClipboard);
  await page.locator('#year [data-copy]').click();
  check(`[${tag}] 指南显示并复制 2026 年册命令`, (await page.locator('#year pre').textContent()) === yearCommand
    && (await page.evaluate(() => window.__copied)) === yearCommand);
  await page.locator('#year').screenshot({ path: `screenshots/site-year-${tag}.png` });
  await page.locator('[data-gallery]').scrollIntoViewIfNeeded();
  // 画廊逐帧画徽章：真实显卡几秒，软件渲染（CI）每枚要一两秒
  await page.waitForFunction((n) => document.querySelectorAll('.gallery-item.is-ready').length >= n, CLAUDE_COUNT, { timeout: 600000 });
  check(`[${tag}] 画廊渲染出全部 ${CLAUDE_COUNT} 枚 Claude Code 徽章`, (await page.locator('.gallery-item.is-ready').count()) === CLAUDE_COUNT);
  await page.locator('[data-gallery-tabs] button').nth(1).click();
  await page.waitForFunction((n) => document.querySelectorAll('.gallery-item.is-ready').length >= n, CODEX_COUNT, { timeout: 600000 });
  check(`[${tag}] 切到 Codex 标签，渲染出 ${CODEX_COUNT} 枚`, (await page.locator('.gallery-item').count()) === CODEX_COUNT);
  check(`[${tag}] 热力图有 365 格`, (await page.locator('.heat-cell[data-date]').count()) >= 365);
  const demoHref = await page.locator('.hero-actions [data-demo-link]').getAttribute('href');
  check(`[${tag}] 演示链接指向 ./demo/`, demoHref.startsWith('./demo/'), demoHref);
  const yearPath = 'year.html?lang=' + lang;
  const yearHref = await page.locator('[data-year-link]').getAttribute('href');
  check(`[${tag}] 年册链接保留当前语言`, yearHref === './' + yearPath, yearHref);
  check(`[${tag}] 指南无横向溢出`, !(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  const agent = await page.evaluate(() => ({
    empty: [...document.querySelectorAll('#agent [data-i18n], #agent [data-i18n-html]')].filter((el) => !el.textContent.trim()).length,
    copies: [...document.querySelectorAll('#agent [data-copy]')].map((b) => b.dataset.copy),
    jump: document.querySelector('.hero-alt')?.getAttribute('href'),
  }));
  check(
    `[${tag}] Agent 区块文字齐全，有 Claude Code 和 Codex 两段可复制的安装命令`,
    agent.empty === 0 && agent.copies.length === 2 && agent.copies[0].startsWith('/plugin install') && agent.copies[1].startsWith('codex plugin') && agent.jump === '#agent',
    JSON.stringify(agent),
  );
  await page.locator('#agent').screenshot({ path: `screenshots/site-guide-agent-${tag}.png` });
  await page.screenshot({ path: `screenshots/site-guide-${tag}.png`, fullPage: true });
  check(`[${tag}] 指南控制台无报错`, errors.length === 0, errors.join(' | '));
  await page.close();

  const year = await visit(yearPath, viewport, () => document.body.dataset.ready === 'true');
  const edition = await year.page.locator('#edition').textContent();
  check(`[${tag}] 年册只显示示例`, edition === (lang === 'en' ? 'Sample yearbook' : '示例年册')
    && await year.page.locator('#edition:not([data-private])').isVisible(), edition);
  check(`[${tag}] 年册首屏已绘制 2026 年山景`, await year.page.evaluate(() =>
    document.querySelector('#prologue h1').textContent === '2026' && document.querySelector('#dawn').width > 0));
  check(`[${tag}] 年册无横向溢出`, await year.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  check(`[${tag}] 年册控制台无报错`, year.errors.length === 0, year.errors.join(' | '));
  await year.page.close();
}

{
  const { page, errors } = await visit('demo/?lang=en', { width: 1440, height: 900 }, () => window.__badgeApp?.ready);
  const source = await page.locator('[data-source]').textContent();
  check('演示墙没有本机年册入口', await page.locator('.heat-traces').count() === 0);
  check('演示页显示示例数据，并有回到首页的链接', source.startsWith('Sample data') && (await page.locator('.source-link').getAttribute('href')).startsWith('../'), source);
  check(`演示页 ${CLAUDE_COUNT} 枚徽章都有缩略图`, (await page.locator('.tile:not(.is-loading)').count()) === CLAUDE_COUNT);
  check('演示页控制台无报错', errors.length === 0, errors.join(' | '));
  await page.close();
}

await browser.close();
server.close();
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);
