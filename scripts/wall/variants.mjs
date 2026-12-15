import { readFileSync, writeFileSync } from 'node:fs';
import { NAV_TIMEOUT, url, out, check, waitUntil, openWall } from './support.mjs';
import { waitProof } from './proof.mjs';

// ---------- 同意过头像的页面：海报带上头像和 @登录名（示例数据 + 注入的示例身份，用项目标志当头像） ----------
async function portrait(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  const avatar = `data:image/png;base64,${readFileSync(new URL('../../assets/logo.png', import.meta.url)).toString('base64')}`;
  await page.addInitScript((a) => (window.__AGENT_BADGES_IDENTITY__ = { login: 'sample-dev', avatar: a }), avatar);
  await openWall(page, '带头像的分享海报');
  await page.locator('[data-share]').click();
  await page.waitForFunction(() => window.__badgeApp.posterReady && window.__badgeApp.posterURL, null, { timeout: 60000 });
  const id = await page.evaluate(async (a) => {
    const img = new Image();
    img.src = a;
    await img.decode().catch(() => {});
    return { avatarLoads: img.naturalWidth > 0, hintHidden: document.querySelector('[data-poster-hint]').hidden, url: window.__badgeApp.posterURL };
  }, avatar);
  const png = Buffer.from(id.url.split(',')[1], 'base64');
  writeFileSync(`${out}/poster-identity.png`, png);
  check('同意过头像：海报照常生成（2160 宽），头像图能加载，不再提示加头像', png.readUInt32BE(16) === 2160 && id.avatarLoads && id.hintHidden, `${png.readUInt32BE(16)} · 头像 ${id.avatarLoads} · 提示隐藏 ${id.hintHidden}`);
  check('同意过头像的页面控制台无报错', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---------- 3D 图片解码失败：托盘一直用 SVG ----------
async function fallback(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  // 托盘换图前解码的是还没挂进页面的新图片，只让这些解码失败（陈列墙缩略图挂在格子里，照常解码）；记下托盘有没有加过 has-art
  await page.addInitScript(() => {
    window.__decodeTried = 0;
    window.__artSeen = false;
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = function () {
      if (this.isConnected) return decode.call(this);
      window.__decodeTried++;
      return Promise.reject(new DOMException('测试：解码失败', 'EncodingError'));
    };
    new MutationObserver(() => {
      if (document.querySelector('.proof-tray.has-art')) window.__artSeen = true;
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await openWall(page, '月章解码失败');
  await page.locator('.proof-pull').click();
  await waitProof(page, true);
  // 解码是图片画好之后的最后一步：等它被调过、再等落定动画走完，图片要来早就来了
  await waitUntil(page, '解码失败：托盘试过解码', () => window.__decodeTried > 0);
  await waitUntil(page, '解码失败：托盘里的动画走完', () => document.querySelector('.proof-tray').getAnimations({ subtree: true }).length === 0);
  const svgOnly = await page.evaluate(() => ({
    tried: window.__decodeTried,
    artSeen: window.__artSeen,
    hasArt: document.querySelector('.proof-tray').classList.contains('has-art'),
    medals: [...document.querySelectorAll('.proof-slot[data-m] .proof-medal')].map((el) => getComputedStyle(el).opacity),
  }));
  check(
    '3D 图片解码失败：托盘从没换上 3D 图片，SVG 月章都看得见',
    svgOnly.tried > 0 && !svgOnly.artSeen && !svgOnly.hasArt && svgOnly.medals.length > 0 && svgOnly.medals.every((o) => o === '1'),
    JSON.stringify(svgOnly),
  );
  check('解码失败时控制台无报错', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---------- 英文界面：铸币套装的读屏名字用英文状态，和铭牌上的字一致 ----------
async function english(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  // 直链会先进入详情，等整墙就绪反而会与缩略图暂停互相等待。
  const entry = new URL(url);
  entry.searchParams.set('brand', 'claude-code');
  entry.searchParams.set('theme', 'light');
  entry.hash = 'first-session';
  await page.goto(entry.href, { timeout: NAV_TIMEOUT });
  await page.locator('body.is-inspecting #overlay').waitFor({ timeout: NAV_TIMEOUT });
  await page.keyboard.press('Escape');
  await page.locator('#overlay').waitFor({ state: 'hidden' });
  await page.locator('[data-lang-switch] a[lang="en"]').click({ timeout: NAV_TIMEOUT });
  await waitUntil(page, '切换语言后进入英文展区', () =>
    new URL(location.href).searchParams.get('lang') === 'en' && window.__badgeApp?.brand === 'claude-code');
  check('从直链关闭详情再切换语言，保留工具和主题且不会重开旧徽章', await page.evaluate(() => {
    const { searchParams, hash } = new URL(location.href);
    return !hash && document.querySelector('#overlay').hidden && searchParams.get('source') === 'mock'
      && searchParams.get('theme') === 'light' && searchParams.get('brand') === 'claude-code';
  }));
  const en = await page.evaluate(() => {
    const box = document.querySelector('.proof');
    return {
      name: box.querySelector('.proof-case').getAttribute('aria-label'),
      year: box.querySelector('[data-year]').textContent,
      plaque: box.querySelector('[data-status]').textContent,
    };
  });
  check(
    '英文页面铸币套装的读屏名字是英文状态，和铭牌一致',
    /^\d{4} proof set · MINTING · \d+ \/ 12$/.test(en.name) && en.name === `${en.year} proof set · ${en.plaque}` && !/[一-鿿]/.test(en.name),
    `${en.name} | 铭牌 ${en.plaque}`,
  );
  check('英文界面控制台无报错', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---------- Codex 品牌 ----------
async function codex(browser) {
  const codexUrl = url.replace('source=mock', 'source=mock&brand=codex');
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await openWall(page, 'Codex', { address: codexUrl });
  await page.screenshot({ path: `${out}/codex-wall.png`, fullPage: true });
  const ids = await page.evaluate(() => window.__badgeApp.ids);
  const loaded = await page.locator('.tile:not(.is-loading) img[src^="data:image/png"]').count();
  check('Codex 陈列墙每枚徽章都有缩略图', loaded === ids.length && ids.length >= 20, `${loaded}/${ids.length}`);
  const active = page.locator('.brand-tab.is-active');
  const activeName = (await active.textContent()).trim();
  check('品牌切换器高亮 Codex 并标明当前页', activeName === 'Codex' && await active.getAttribute('aria-current') === 'page', activeName);
  // 不等另一面墙画完所有缩略图就后退，检查迟到的任务不会覆盖原来的陈列。
  const origin = await page.evaluate(() => performance.timeOrigin);
  await page.evaluate(() => window.__badgeApp.setFilter('unlocked'));
  const tools = page.locator('[data-brands]');
  const claude = tools.getByRole('link', { name: 'Claude Code', exact: true });
  const target = new URL(await claude.getAttribute('href'), page.url());
  check('工具切换仍有能单独打开的示例链接',
    target.searchParams.get('brand') === 'claude-code' && target.searchParams.get('source') === 'mock'
      && target.searchParams.get('lang') === 'zh', target.search);
  const showing = ([brand, id]) => {
    const selected = document.querySelectorAll('.brand-tab[aria-current="page"]');
    return selected.length === 1 && selected[0].classList.contains('is-active')
      && new URL(selected[0].href).searchParams.get('brand') === brand
      && new URL(location.href).searchParams.get('brand') === brand
      && window.__badgeApp?.brand === brand && window.__badgeApp.ids.includes(id)
      && document.querySelector(`#series .tile[data-id="${id}"]`)?.getClientRects().length > 0;
  };
  await claude.click();
  await waitUntil(page, '切到 Claude Code 展区', showing, ['claude-code', 'first-session']);
  check('点击切换不刷新页面，地址、选中工具和徽章同步',
    await page.evaluate(showing, ['claude-code', 'first-session']) && await page.evaluate(() => performance.timeOrigin) === origin);
  await page.goBack({ timeout: NAV_TIMEOUT });
  await waitUntil(page, '快速后退回到 Codex 展区', showing, ['codex', 'first-thread']);
  await waitUntil(page, '原展区缩略图就绪', () => window.__badgeApp?.ready);
  check('快速后退恢复同一页面的 Codex 徽章和选中状态',
    await page.evaluate(showing, ['codex', 'first-thread']) && await page.evaluate(() => performance.timeOrigin) === origin
      && await page.locator('#series .tile[data-id="first-session"]').count() === 0);
  check('切回后保留原展区的筛选和全部缩略图',
    await page.locator('[data-filter="unlocked"]').getAttribute('aria-checked') === 'true'
      && await page.locator('.tile img[src^="data:image/png"]').count() === loaded);
  await page.evaluate(() => window.__badgeApp.setFilter('all'));
  const masked = await page.locator('.tile[data-id="compactor"] .tile-title').textContent();
  check('Codex 未解锁的隐藏徽章显示 ???', masked === '???', masked);
  await page.evaluate(() => window.__badgeApp.open('compactor', { award: false }));
  await page.locator('#overlay').waitFor({ state: 'visible' });
  check('语言链接跟随当前徽章，切换工具不携带原徽章', await page.evaluate(() =>
    [...document.querySelectorAll('[data-lang-switch] a')].every(a => a.hash === '#compactor') &&
    [...document.querySelectorAll('[data-brands] a')].every(a => !a.hash)));
  const desc = await page.locator('[data-desc]').textContent();
  check('隐藏成就文案使用当前品牌名', desc.includes('Codex') && !desc.includes('Claude'), desc);
  // 详情仍在关闭动画中时快速前进、后退，最后的地址必须胜出。
  await page.goForward({ timeout: NAV_TIMEOUT });
  await page.goBack({ timeout: NAV_TIMEOUT });
  await waitUntil(page, '后退恢复原徽章详情', () =>
    location.hash === '#compactor' && document.body.classList.contains('is-inspecting') && window.__badgeApp?.brand === 'codex');
  check('快速前进、后退后地址与徽章详情一致', await page.evaluate(() =>
    location.hash === '#compactor' && document.body.classList.contains('is-inspecting') &&
    window.__badgeApp?.brand === 'codex' && document.querySelector('[data-desc]').textContent.includes('Codex')));
  check('Codex 控制台无报错', errors.length === 0, errors.join(' | '));
  await page.close();
}

export async function variants(browser) {
  await portrait(browser);
  await fallback(browser);
  await english(browser);
  await codex(browser);
}
