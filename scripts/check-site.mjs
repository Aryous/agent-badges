// 检查构建好的 GitHub Pages 站点（先运行 npm run build:site）：
// 铸造、收藏、留痕、隐私、安装和两个示例都能正常显示，手机上不横向溢出，全站只用示例数据。
import { launchChrome } from './browser.mjs';
import { injectedGlobals, personalDataIn } from './demo-guard.mjs';
import { hasSiteAnalytics, withSiteAnalytics } from './site-analytics.mjs';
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
  const html = readFileSync(path, 'utf8');
  const leak = personalDataIn(html);
  if (leak) throw new Error(`${path}：${leak}`);
  if (hasSiteAnalytics(html) !== (file !== 'guide.html')) throw new Error(`${path}：访问统计范围不符`);
}
// 对照 npm 实际分发的文件，离线模板不得带统计，公开示例只允许增加官网脚本。
for (const [template, demo] of [['dist/index.html', 'demo/index.html'], ['dist/year.html', 'year.html']]) {
  const expected = withSiteAnalytics(readFileSync(template, 'utf8'));
  if (readFileSync(join(ROOT, demo), 'utf8') !== expected) throw new Error(`${demo} 与离线模板不符`);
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

// 旧指南在模块脚本中跳转。首次 load 可能仍在中转页，先核对最终地址，再等首页初始化。
async function navigate(page, path) {
  await page.goto(base + path, { timeout: NAV_TIMEOUT });
  if (path.startsWith('guide.html?')) {
    await page.waitForURL(base + path.slice('guide.html'.length), { timeout: NAV_TIMEOUT });
  }
}

async function visit(path, viewport, ready, options = {}) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2, ...options });
  const errors = [];
  await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => errors.push(`请求失败 ${r.url()}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await navigate(page, path);
  await page.waitForFunction(ready, null, { timeout: NAV_TIMEOUT });
  const injected = await page.evaluate(keys => keys.filter(key => key in window), injectedGlobals);
  check(`[${path}] 未注入个人数据或身份`, injected.length === 0, injected.join(', '));
  return { page, errors };
}

const viewports = [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]];
const yearCommand = 'npx agent-badges@latest year 2026';
const setup = [
  ['plugin', { en: 'use-it-in-claude-code-and-codex', zh: '在-claude-code-和-codex-里用' }, [
    '/plugin install agent-badges --marketplace Aryous/agent-badges',
    'codex plugin marketplace add Aryous/agent-badges && codex plugin add agent-badges@agent-badges',
  ]],
  ['terminal', { en: 'quick-start', zh: '快速开始' }, ['npx agent-badges', yearCommand]],
];

// 用替身接收复制操作，不读写测试机器的剪贴板。
function mockClipboard() {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true, value: { writeText: async (text) => { window.__copied = text; } },
  });
}

// 记录实际启动的退场过渡，避免按固定延时采样而错过慢设备上的首帧。
async function checkDismiss(page, tag, mode, method, motion) {
  const dialog = page.locator('#setup');
  await page.waitForFunction(() => {
    const el = document.querySelector('#setup[open]');
    return el && getComputedStyle(el).opacity === '1';
  });
  await dialog.evaluate(el => {
    const seen = new Set();
    const record = event => {
      if (event.target === el) seen.add([event.pseudoElement, event.propertyName].filter(Boolean).join(' '));
    };
    el.addEventListener('transitionrun', record);
    el.addEventListener('close', () => {
      el.removeEventListener('transitionrun', record);
      window.__exitEffects = [...seen];
    }, { once: true });
    window.__exitEffects = null;
  });
  if (method === 'Esc') await page.keyboard.press('Escape');
  else if (method === '遮罩') await page.mouse.click(4, 4);
  else await dialog.locator('.close').click();
  await page.waitForFunction(() => window.__exitEffects !== null);
  const effects = await page.evaluate(() => window.__exitEffects);
  const animated = ['transform', 'opacity', '::backdrop opacity'].every(name => effects.includes(name));
  check(`[${tag}] ${method} 关闭 ${mode}，${motion ? '弹窗与遮罩一起淡出' : '减少动态时直接关闭'}并恢复焦点`,
    (motion ? animated : !effects.length) && await page.locator(`[data-setup="${mode}"]`).evaluate(el => el === document.activeElement));
}

// 减少动态效果时，第一帧就会就位。等模型画出指定一面，再让截图沿用三维场景的等待上限。
async function captureFace(page, tag, back) {
  const model = page.locator(`#inspect[open].inspect-ready #model[aria-pressed="${back}"]`);
  await model.locator('canvas').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
  const face = back ? 'engraving' : 'badge';
  return model.screenshot({ path: `screenshots/site-${face}-${tag}.png`, timeout: NAV_TIMEOUT });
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
  // 开场的铸造模型只负责动画，点开收藏墙后要能看实物的两面并切换到另一枚。
  await page.locator('#home').click({ timeout: NAV_TIMEOUT });
  const front = await captureFace(page, tag, false);
  const firstName = await page.locator('#viewName').textContent();
  await page.locator('#model').click({ timeout: NAV_TIMEOUT });
  const back = await captureFace(page, tag, true);
  check(`[${tag}] 翻面后实物画面发生变化`, !front.equals(back));
  await page.keyboard.press('ArrowRight');
  await page.locator('#model[aria-pressed="false"] canvas').waitFor({ timeout: NAV_TIMEOUT });
  check(`[${tag}] 首枚徽章可翻面，切换藏品后回到正面`, firstName && firstName !== await page.locator('#viewName').textContent());
  await page.keyboard.press('Escape');
  await page.locator('#inspect').waitFor({ state: 'hidden', timeout: NAV_TIMEOUT });
  for (const [key, count] of [['claude-code', CLAUDE_COUNT], ['codex', CODEX_COUNT], ['all', total]]) {
    await page.locator(`#vault [data-tool="${key}"]`).click();
    check(`[${tag}] 切换 ${key} 后显示 ${count} 枚徽章`, await images.count() === count);
  }
  await page.locator('#traces').scrollIntoViewIfNeeded();
  await page.locator('#traces[data-ready]').waitFor({ timeout: NAV_TIMEOUT });
  check(`[${tag}] 减少动态效果时河流和封面独立排版`, await page.evaluate(() => {
    const rect = s => document.querySelector(s).getBoundingClientRect();
    return rect('#currents').bottom <= rect('.board').top && !document.querySelector('.invitation').inert &&
      !rect('.impression').height && rect('#year').bottom <= rect('#cta').top + 1;
  }));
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
    const readme = 'https://github.com/Aryous/agent-badges' + (lang === 'zh' ? '/blob/main/README.zh-CN.md' : '');
    const privacy = await dialog.locator('.setup-privacy').textContent();
    check(`[${tag}] ${mode} 说明使用统计的范围和离线保存方式`,
      (lang === 'zh' ? ['使用统计', '不收录对话原文和代码', '离线'] : ['usage stats', 'conversations and code', 'offline'])
        .every(term => privacy.includes(term)));
    check(`[${tag}] ${mode} 使用本页弹窗，帮助直达对应语言的说明`,
      decodeURI(guide) === readme + '#' + section[lang] &&
      await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().width <= innerWidth), guide);
    if (mode === 'plugin') {
      check(`[${tag}] 插件给出对应语言的对话示例`, (await dialog.locator('.ask').textContent()).includes('2026') &&
        (await dialog.locator('.reply').textContent()).includes(lang === 'zh' ? '夜猫子' : 'Night Owl'));
      await page.screenshot({ path: `screenshots/site-setup-${tag}.png` });
    }
    check(`[${tag}] ${mode} 展示两条可复制的命令`, commands.length === expected.length &&
      await copies.count() === expected.length && expected.every((cmd, i) => commands[i] === cmd), JSON.stringify(commands));
    for (const [i, command] of expected.entries()) {
      await copies.nth(i).click();
      check(`[${tag}] ${mode} 复制第 ${i + 1} 条命令与显示一致`, await page.evaluate(() => window.__copied) === command);
    }
    await checkDismiss(page, tag, mode, 'Esc', false);
  }
  await page.goto(base + '?lang=zh', { timeout: NAV_TIMEOUT });
  await page.waitForFunction(() => window.mintReady, null, { timeout: NAV_TIMEOUT });
  await checkLanguage('zh');
  check(`[${tag}] 首页控制台无报错`, errors.length === 0, errors.join(' | '));
  await page.close();
}

for (const [tag, viewport] of viewports) {
  const lang = tag === 'desktop' ? 'en' : 'zh';
  const yearPath = 'year.html?lang=' + lang;
  const { page, errors } = await visit('guide.html?lang=' + lang + '#year', viewport,
    () => window.mintReady && document.querySelector('#traces[data-ready]'), { deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  await page.waitForFunction(() => !document.querySelector('.invitation').inert && document.querySelector('.board').width >= 500);
  const link = page.locator('.invitation [data-read]');
  check(`[${tag}] 题字以徽章串起这一年`, await page.locator('#edition-title').textContent() ===
    (lang === 'zh' ? '一枚枚徽章，串起你和 AI 的这一年。' : 'Your year with AI, badge by badge.'));
  check(`[${tag}] 旧指南深链直达同语种年册预览`, page.url() === base + '?lang=' + lang + '#year' &&
    await link.getAttribute('href') === './' + yearPath && await page.locator('.binding').getAttribute('href') === './' + yearPath, page.url());
  check(`[${tag}] 山景和两张内页都已印制，合书后封面和按钮可点击且不重叠`, await page.evaluate(() => {
    const visible = s => {
      const el = document.querySelector(s);
      const r = el.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
        el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    };
    const book = document.querySelector('.board').getBoundingClientRect();
    const text = document.querySelector('.invitation').getBoundingClientRect();
    return ['#range', '.verso', '.recto'].every(s => document.querySelector(s).width >= 500) &&
      visible('.gilt') && visible('.invitation a') && (text.right <= book.left || book.bottom < text.top);
  }));
  await page.screenshot({ path: `screenshots/site-edition-${tag}.png` });
  await page.keyboard.press('Tab');
  check(`[${tag}] 从年册书签按 Tab 可直接翻阅示例`, await link.evaluate(el => document.activeElement === el));
  await link.evaluate(el => el.blur());
  const seek = u => page.evaluate(u => {
    const el = document.querySelector('#traces');
    scrollTo(0, el.offsetTop + el.querySelector('#year').offsetTop * u);
  }, u);
  await seek(.68);
  await page.waitForFunction(() => !document.querySelector('.binding').inert &&
    document.querySelector('.invitation').inert && Number(document.querySelector('.binding').style.opacity) > .99);
  check(`[${tag}] 书摊开时两页均完整，点击书页可进入示例`, await page.evaluate(() => {
    const recto = document.querySelector('.recto').getBoundingClientRect();
    const verso = document.querySelector('.verso').getBoundingClientRect();
    return [verso, recto].every(r => r.top > 0 && r.bottom < innerHeight && r.left > 0 && r.right < innerWidth &&
      document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.binding')) && verso.x < recto.x;
  }));
  await page.screenshot({ path: `screenshots/site-spread-${tag}.png` });
  await seek(.29);
  await page.waitForFunction(() => document.querySelector('#currents').width >= innerWidth && document.querySelector('.invitation').inert);
  const desc = await page.locator('#currents').getAttribute('aria-label');
  check(`[${tag}] 回滚到合流时保留两种工具和日期，隐藏的书不可点击`,
    ['Codex', 'Claude Code', '2026-'].every(name => desc.includes(name)) &&
    await page.locator('.gilt').evaluate(el => getComputedStyle(el).pointerEvents === 'none'));
  await page.screenshot({ path: `screenshots/site-flow-${tag}.png` });
  await seek(.09);
  await page.waitForFunction(() => Number(document.querySelector('#home').style.scale) > 0 && Number(document.querySelector('#home').style.scale) < 1);
  await seek(0);
  await page.locator('#vault:not([inert])').waitFor({ timeout: NAV_TIMEOUT });
  check(`[${tag}] 反向滚动后徽章回到原尺寸`, await page.locator('#home').evaluate(el => !el.style.scale));
  const seal = t => page.evaluate(t => {
    const from = document.querySelector('#traces').offsetTop + document.querySelector('#year').offsetTop;
    scrollTo(0, from + (document.querySelector('#cta').offsetTop - from) * t);
  }, t);
  await seal(.45);
  await page.locator('.seal-coin').waitFor();
  check(`[${tag}] 封面章升到中央，合书入口退出点击区域`, await page.evaluate(() => {
    const coin = document.querySelector('.seal-coin');
    const r = coin.getBoundingClientRect();
    return coin.width >= 500 && r.top > 0 && r.bottom < innerHeight && r.left > 0 && r.right < innerWidth &&
      Math.abs(r.left + r.width / 2 - innerWidth / 2) < 2 && document.querySelector('.binding').inert &&
      document.querySelector('.invitation').inert;
  }));
  await page.screenshot({ path: `screenshots/site-seal-${tag}.png` });
  await seal(.845);
  await page.waitForFunction(() => Number(document.querySelector('.seal-stamp').style.opacity) > .5);
  check(`[${tag}] 落印时纪念章和页尾金印同心`, await page.evaluate(() => {
    const r = document.querySelector('.seal-coin').getBoundingClientRect();
    const s = document.querySelector('.seal-stamp').getBoundingClientRect();
    return Math.abs(r.x + r.width / 2 - s.x - s.width / 2) < 2 &&
      Math.abs(r.y + r.height / 2 - s.y - s.height / 2) < 2;
  }));
  await seal(1);
  await page.locator('.seal-coin').waitFor({ state: 'hidden' });
  check(`[${tag}] 金印下的安装按钮可点击，隐私说明紧随按钮`, await page.evaluate(lang => {
    const button = document.querySelector('#cta [data-setup]');
    const privacy = document.querySelector('.actions + #privacy');
    const r = button.getBoundingClientRect();
    const p = privacy.getBoundingClientRect();
    return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) &&
      privacy.textContent.includes(lang === 'zh' ? '本机生成 · 无需上传 · 离线收藏' : 'Made on your device') &&
      privacy.textContent.includes('Cloudflare Web Analytics') &&
      p.top > r.bottom && p.bottom < innerHeight && document.documentElement.scrollWidth <= innerWidth;
  }, lang));
  await seal(0);
  await page.waitForFunction(() => !document.querySelector('.binding').inert);
  check(`[${tag}] 回滚后章归封面，恢复画册入口`, await page.evaluate(() =>
    !document.querySelector('.invitation').inert && getComputedStyle(document.querySelector('.coin-bed')).opacity === '0'));
  await navigate(page, 'guide.html?lang=' + lang + '#privacy');
  await page.waitForFunction(() => window.mintReady && !document.querySelector('#cta').inert &&
    document.querySelector('#privacy').getBoundingClientRect().top < innerHeight, null, { timeout: NAV_TIMEOUT });
  check(`[${tag}] 旧隐私链接仍可看到安装入口和说明`, await page.evaluate(() =>
    document.querySelector('.actions').getBoundingClientRect().top >= 0 &&
    document.querySelector('#privacy').getBoundingClientRect().bottom <= innerHeight));
  const legacy = tag === 'desktop' ? '' : 'guide.html';
  await navigate(page, legacy + '?lang=' + lang + '#agent');
  await page.locator('#setup[open] .ask').waitFor({ timeout: NAV_TIMEOUT });
  check(`[${tag}] 旧安装书签在主页打开插件弹窗`, page.url() === base + '?lang=' + lang + '#agent');
  await checkDismiss(page, tag, 'plugin', 'Esc', true);
  await page.waitForFunction(() => location.hash === '#cta');
  check(`[${tag}] 关闭后回到安装插件按钮`, await page.locator('[data-setup="plugin"]').evaluate(el => el === document.activeElement));
  await page.locator('[data-setup="plugin"]').click();
  await checkDismiss(page, tag, 'plugin', '关闭按钮', true);
  await page.locator('[data-setup="terminal"]').click();
  await checkDismiss(page, tag, 'terminal', '遮罩', true);
  check(`[${tag}] 合并后的官网无报错`, errors.length === 0, errors.join(' | '));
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
