import { writeFileSync } from 'node:fs';
import { SHELF, shelfLayout } from '../../src/viewer/shelf-layout.js';
import { PLATE } from '../../src/brands/shared/enamel.js';
import { waitSpinRest, out, check, WAIT_TIMEOUT, waitUntil, waitAwardDone, openWall } from './support.mjs';
import { waitProof, proofState, proofCycle, dragProof } from './proof.mjs';

// 双面浮雕的背面独立组装。两面各留一张特写，再转回正面核对吸附状态。
async function checkReliefFaces(page, id, name) {
  const faces = [];
  for (const [side, angle] of [['back', Math.PI], ['front', 0]]) {
    await page.evaluate(a => window.__badgeApp.setAngle(a), angle);
    await waitSpinRest(page);
    faces.push(await page.evaluate(() => window.__badgeApp.face));
    await page.screenshot({ path: `${out}/desktop-${id}-${side}.png` });
  }
  check(`${name}可以翻到背面再回到正面`, faces[0] === 'back' && faces[1] === 'front', faces.join(' → '));
}

// ---------- 档案、热力图、筛选、海报 ----------
export async function collection(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  // 打开到铸币挂上这段时间，逐帧看兜底刻度环有没有露出来（露出来就是打开时闪一下）
  await page.addInitScript(() => {
    window.__ringSeen = false;
    const watch = () => {
      const fig = document.querySelector('[data-coin]');
      if (fig?.classList.contains('has-coin')) return;
      const ticks = fig?.querySelector('.profile-ticks');
      if (ticks && getComputedStyle(ticks).visibility !== 'hidden' && getComputedStyle(ticks).display !== 'none') window.__ringSeen = true;
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  // 月章换成 3D 图片的每一次：记下当时有几张图、是不是都解码好了（要求 12 枚一起换，不逐枚跳）
  await page.addInitScript(() => {
    window.__artSwaps = [];
    new MutationObserver((list) => {
      for (const m of list) {
        const el = m.target;
        if (!el.classList?.contains('proof-tray') || !el.classList.contains('has-art') || (m.oldValue ?? '').includes('has-art')) continue;
        const imgs = [...el.querySelectorAll('.proof-art img')];
        window.__artSwaps.push({ imgs: imgs.length, ready: imgs.every((i) => i.complete && i.naturalWidth > 0), slots: el.querySelectorAll('.proof-slot[data-m]').length });
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  });
  await openWall(page, '档案与热力图');

  const ringCount = Number(await page.locator('.profile-count b').textContent());
  const unlockedTiles = await page.locator('.tile:not(.is-locked)').count();
  check('档案的解锁数与陈列墙一致', ringCount === unlockedTiles, `${ringCount} vs ${unlockedTiles}`);
  await waitUntil(page, '全解锁徽章挂上', () => document.querySelector('[data-coin]')?.classList.contains('has-coin'));
  const coin = await page.evaluate(() => {
    const fig = document.querySelector('[data-coin]');
    const canvas = fig?.querySelector('canvas');
    return { has: fig?.classList.contains('has-coin'), canvas: !!canvas && !canvas.hidden && canvas.clientWidth > 0, role: fig?.getAttribute('role'), label: fig?.getAttribute('aria-label') ?? '' };
  });
  check('打开页面时不先露兜底刻度环，铸币直接淡入', !(await page.evaluate(() => window.__ringSeen)));
  check('概览区的全解锁徽章是实时画布，说明文字里的解锁数与陈列墙一致', coin.has && coin.canvas && coin.role === 'button' && Number(coin.label.match(/\d+/)?.[0]) === unlockedTiles, JSON.stringify(coin));

  // 拖动铸币不打开单枚查看；点击才打开，标题是「全解锁」，它不进陈列墙
  const figBox = await page.locator('[data-coin]').boundingBox();
  const cx = figBox.x + figBox.width / 2;
  const cy = figBox.y + figBox.width / 2; // figure 下方还有说明文字，点铸币正中
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 40, cy, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  check('拖动全解锁徽章不打开单枚查看', !(await page.locator('#overlay').isVisible()));
  await page.mouse.click(cx, cy);
  await page.locator('#overlay').waitFor({ state: 'visible' });
  await waitAwardDone(page);
  const coinTitle = await page.locator('[data-title]').textContent();
  const coinMeter = await page.locator('[data-meter-text]').textContent();
  const notOnWall = await page.evaluate(() => !window.__badgeApp.ids.includes('completionist') && !document.querySelector('.tile[data-id="completionist"]'));
  check('点开全解锁徽章，标题是「全解锁」，进度写下一阶段', coinTitle === '全解锁' && coinMeter.includes(`${unlockedTiles} / `) && coinMeter.includes('下一阶段'), `${coinTitle} · ${coinMeter}`);
  check('全解锁徽章不进陈列墙', notOnWall && (await page.locator('.tile').count()) === (await page.evaluate(() => window.__badgeApp.ids.length)));
  await page.keyboard.press('Escape');
  await page.locator('#overlay').waitFor({ state: 'hidden' });
  // 键盘：焦点回到铸币，Enter 再次打开
  const refocused = await page.evaluate(() => document.activeElement?.matches('[data-coin]'));
  await page.keyboard.press('Enter');
  await page.locator('#overlay').waitFor({ state: 'visible' });
  check('关上后焦点回到铸币，Enter 再次打开', refocused && (await page.locator('[data-title]').textContent()) === '全解锁');
  await page.keyboard.press('Escape');
  await page.locator('#overlay').waitFor({ state: 'hidden' });
  // 自动化接口也能打开全解锁徽章，和点它一样
  const viaApi = await page.evaluate(() => {
    try {
      window.__badgeApp.open('completionist', { award: false });
      return null;
    } catch (e) {
      return e.message;
    }
  });
  await page.locator('#overlay').waitFor({ state: 'visible' });
  const apiTitle = await page.locator('[data-title]').textContent();
  check('__badgeApp.open(\'completionist\') 打开全解锁徽章', viaApi === null && apiTitle === '全解锁', viaApi ?? apiTitle);
  await checkReliefFaces(page, 'completionist', '全解锁徽章');
  await page.keyboard.press('Escape');
  await page.locator('#overlay').waitFor({ state: 'hidden' });
  const proofName = await page.evaluate(() => document.querySelector('.proof-case').getAttribute('aria-label'));
  check('中文页面铸币套装的读屏名字是中文状态', /铸造中 · \d+ \/ 12$/.test(proofName) && !/MINTING|SEALED/.test(proofName), proofName);
  const recent = await page.locator('[data-recent] .profile-item').count();
  const next = await page.locator('[data-next] .profile-item img[src^="data:image/png"]').count();
  check('最近获得、即将解锁各 3 枚，且带缩略图', recent === 3 && next === 3, `${recent} / ${next}`);
  check('展台、未解锁预览和陈列墙复用同一枚徽章的短遮罩地址', await page.evaluate(() => {
    const mask = el => el.style.getPropertyValue('--mask');
    const masks = new Map([...document.querySelectorAll('.tile')].map(tile =>
      [tile.dataset.id, mask(tile.querySelector('.tile-art'))]));
    return [...masks.values()].every(url => url.includes('blob:') && url.length < 256) &&
      [...document.querySelectorAll('.showpiece, [data-next] .is-locked')].every(el =>
        mask(el) === masks.get(el.closest('[data-id]').dataset.id));
  }));

  // 切换光线、再换一枚查看，原位、日期和键盘焦点都应保留。
  const selected = page.locator('[data-recent] [aria-current="true"]');
  const nextId = await page.locator('[data-recent] [data-place="right"]').getAttribute('data-id');
  await page.locator('[data-step="1"]').click();
  const caption = await page.locator('.showcase-caption').textContent();
  const scheme = await page.locator('html').getAttribute('data-theme');
  // 在换色事件中读取整套样式，避免软件渲染错过短动画。
  await page.evaluate(() => document.addEventListener('wall-theme', () => {
    const style = el => getComputedStyle(el);
    const glints = [...document.querySelectorAll('.tile-art, .showpiece')].filter(el =>
      getComputedStyle(el, '::after').animationName === 'light-sweep');
    window.__lighting = {
      glints: glints.length,
      center: Boolean(glints[0]?.closest('[data-place="center"]')),
      recoloring: [document.body, document.querySelector('.topbar'), document.querySelector('.heat-cell.is-lit')]
        .some(el => style(el).transitionDuration !== '0s'),
    };
  }, { once: true }));
  await page.locator('[data-light-switch]').click();
  await waitUntil(page, '陈列台光线稳定', () => window.__lighting && !document.documentElement.classList.contains('relighting'));
  const lighting = await page.evaluate(() => window.__lighting);
  check('切换主题时文字、底色与热力图同步换色，只有中央徽章扫光',
    lighting?.glints === 1 && lighting.center && !lighting.recoloring, JSON.stringify(lighting));
  const switched = await page.locator('html').getAttribute('data-theme');
  check('日月切换后不丢失展台的选择和日期',
    switched === (scheme === 'light' ? 'dark' : 'light') && (await selected.getAttribute('data-id')) === nextId
      && caption === await page.locator('.showcase-caption').textContent() && /\d{4}\.\d{2}\.\d{2}/.test(caption));
  await selected.press('Enter');
  await page.locator('#overlay').waitFor({ state: 'visible' });
  const openedId = new URL(page.url()).hash.slice(1);
  await page.keyboard.press('Escape');
  await page.locator('#overlay').waitFor({ state: 'hidden' });
  check('展台打开对应徽章，关闭后焦点回到展台', openedId === nextId && await selected.evaluate((el) => el === document.activeElement));
  await page.keyboard.press('ArrowLeft');
  check('方向键切回最新获得的一枚', await selected.evaluate((el) => el === el.parentElement.firstElementChild));
  await page.locator('.wall-actions a[href="#heat-slot"]').click();

  const days = await page.locator('.heat-cell[data-date]').count();
  check('热力图一年 365 或 366 格', days === 365 || days === 366, String(days));
  // 年份步进：点「上一年」切到 2025 再点「下一年」切回；点阵淡出、重建、淡入，统计行淡一下再换数字
  const step = (d) => page.locator(`.heat-years [data-d="${d}"]`);
  const yearSettled = (y) =>
    waitUntil(page, `点阵换成 ${y} 年`, (y) => {
      const grid = document.querySelector('.heat-grid');
      return document.querySelector('.heat-cell[data-date]')?.dataset.date === `${y}-01-01` && !grid.classList.contains('is-fading') && !document.querySelector('.heat-summary').classList.contains('is-swapping') && grid.getAnimations({ subtree: true }).length === 0;
    }, y);
  const summary2026 = await page.locator('[data-summary]').textContent();
  const nextAt2026 = await step(1).getAttribute('aria-disabled');
  await step(-1).click();
  await yearSettled(2025);
  const at2025 = await page.evaluate(() => ({
    year: document.querySelector('.heat-years').dataset.year,
    shown: document.querySelector('.heat-year').textContent.trim().slice(-4),
    prev: document.querySelector('.heat-years [data-d="-1"]').getAttribute('aria-disabled'),
    summary: document.querySelector('[data-summary]').textContent,
    first: document.querySelector('.heat-cell[data-date]').dataset.date,
  }));
  check(
    '年份步进：点「上一年」切到 2025，日历和汇总跟着变；到头的一侧 aria-disabled',
    at2025.first === '2025-01-01' && at2025.year === '2025' && at2025.shown === '2025' && at2025.summary !== summary2026 && at2025.prev === 'true' && nextAt2026 === 'true',
    JSON.stringify({ ...at2025, nextAt2026 }),
  );
  await page.screenshot({ path: `${out}/desktop-heatmap-2025.png` });
  await step(1).click();
  await yearSettled(2026);
  const back2026 = await page.evaluate(() => ({ year: document.querySelector('.heat-years').dataset.year, summary: document.querySelector('[data-summary]').textContent, next: document.querySelector('.heat-years [data-d="1"]').getAttribute('aria-disabled') }));
  check('年份步进：点「下一年」切回 2026，汇总复原', back2026.year === '2026' && back2026.summary === summary2026 && back2026.next === 'true', JSON.stringify(back2026));

  const marker = page.locator('.heat-cell.is-unlock').first();
  await marker.hover();
  await page.locator('[data-tip]').waitFor({ state: 'visible' });
  const tip = await page.locator('[data-tip]').textContent();
  check('悬停解锁日显示日期、用量和徽章名', /2026 年/.test(tip) && tip.includes('解锁徽章'), tip.replace(/\s+/g, ' ').slice(0, 80));
  await page.screenshot({ path: `${out}/desktop-heatmap-tip.png` });

  // 工具开关在图例里：切换时圆点不重建（同一个 DOM 节点），只改颜色
  await page.evaluate(() => (window.__heatCell = document.querySelector('.heat-cell.is-lit[data-date]')));
  const codexToggle = page.locator('.heat-legend .heat-brand[data-id="codex"]');
  await codexToggle.click();
  const off = await codexToggle.getAttribute('aria-pressed');
  const ccToggle = page.locator('.heat-legend .heat-brand[data-id="claude-code"]');
  await ccToggle.click(); // 只剩一个时不能关掉
  const stillOn = await ccToggle.getAttribute('aria-pressed');
  check('热力图可以在图例里按工具开关，至少保留一个', off === 'false' && stillOn === 'true', `${off} / ${stillOn}`);
  await codexToggle.click();
  const sameNode = await page.evaluate(() => {
    const c = window.__heatCell;
    return c.isConnected && c === document.querySelector(`.heat-cell[data-date="${c.dataset.date}"]`);
  });
  check('切换工具前后同一个圆点还是同一个 DOM 节点（点阵没有重建）', sameNode);

  // 年度铸币套装：点拉环，板子滑上去露出礼盒；再点一下原路关上
  const { closed: proofClosed, mid: proofMid, open: proofOpen, back: proofBack } = await proofCycle(page);
  check('关闭抽屉时月章不穿透热力图', await page.locator('.proof-art').evaluateAll((arts) =>
    arts.every((art) => getComputedStyle(art).visibility === 'hidden')));
  check(
    '点拉环打开铸币套装：aria-expanded，月章数等于有活动的月份数，礼盒和板子一样高',
    proofClosed.expanded === 'false' && proofClosed.caseInert && proofOpen.expanded === 'true' && proofOpen.controls === 'region' && proofOpen.medals === proofOpen.months && proofOpen.months > 0 && proofOpen.plateInert && !proofOpen.caseInert && proofOpen.boxH === proofOpen.plateH,
    `${proofOpen.medals} 枚 / ${proofOpen.months} 个月 · 高 ${proofOpen.boxH} / ${proofOpen.plateH}`,
  );
  check(
    '电脑 1440：打开中途和打开后盒子都和板子一样高，托盘 6 × 2 不用滑动，拉环和第一排铸币之间至少 16px',
    proofMid.boxH === proofMid.plateH && proofOpen.cols === 6 && proofOpen.rows === 2 && !proofOpen.slides && proofOpen.clearance >= 16,
    `中途 ${proofMid.boxH} / ${proofMid.plateH}（${proofMid.sliding ? `滑到 ${proofMid.ty.toFixed(0)}px` : '没赶上过渡'}）· ${proofOpen.cols} × ${proofOpen.rows} · 拉环下 ${proofOpen.clearance?.toFixed(1)}px`,
  );
  check('再点一下原路关上，板子上的控件又能用', proofBack.expanded === 'false' && !proofBack.plateInert && proofBack.caseInert && proofBack.boxH === proofBack.plateH, JSON.stringify(proofBack));

  // 年度铸币套装：3D 月章、悬停、点开飞出、Esc 飞回
  await page.locator('.proof-pull').click();
  await waitUntil(page, '月章换成 3D 图片', () => document.querySelector('.proof-tray').classList.contains('has-art'));
  const swaps = await page.evaluate(() => window.__artSwaps);
  check('月章换成 3D 图片：每个铸好的月份一张，换上时全部已经解码（一起换，不逐枚跳）', swaps.length > 0 && swaps.every((w) => w.imgs === w.slots && w.imgs > 0 && w.ready), JSON.stringify(swaps));

  // 落定还没播完就点开：抬起会停掉落定动画，交给单枚查看以后不能再从头播一遍（不然飞回来时凹槽里是透明的）。
  // 挑最后一枚（落定最晚），等滑盖让开、它还在落定时点它的正中
  const lastM = await page.evaluate(() => [...document.querySelectorAll('.proof-slot[data-m]')].at(-1).dataset.m);
  await waitUntil(page, '滑盖让开、最后一枚还在落定', (m) => {
    const art = document.querySelector(`.proof-slot[data-m="${m}"] .proof-art`);
    const r = art.getBoundingClientRect();
    const reachable = art.closest('.proof-slot').contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    return reachable && art.getAnimations().some((a) => a.animationName === 'proof-settle');
  }, lastM);
  const early = await page.evaluate((m) => {
    const slot = document.querySelector(`.proof-slot[data-m="${m}"]`);
    const art = slot.querySelector('.proof-art');
    const r = art.getBoundingClientRect();
    const w = (window.__earlyWatch = { during: false, lifted: false, replayed: false, done: false, opacity: '' });
    // 抬起只有 0.19 秒，慢的一帧会错过：用 class 变动来记。加上 is-lifting 那一刻，旧的 class 里还没有 is-settled，才算落定中点开的
    new MutationObserver((list, obs) => {
      for (const r of list) {
        if (w.lifted || (r.oldValue ?? '').includes('is-lifting') || !slot.classList.contains('is-lifting')) continue;
        w.lifted = true;
        w.during = !(r.oldValue ?? '').includes('is-settled');
        obs.disconnect();
      }
    }).observe(slot, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    const tick = () => {
      // 抬起时停掉落定动画是对的；抬起结束以后又出现，就是重播了
      if (w.lifted && !slot.classList.contains('is-lifting') && art.getAnimations().some((a) => a.animationName === 'proof-settle')) w.replayed = true;
      if (!window.__escAt || performance.now() - window.__escAt < 1200) return requestAnimationFrame(tick);
      w.opacity = getComputedStyle(art).opacity;
      w.done = true;
    };
    requestAnimationFrame(tick);
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, lastM);
  await page.mouse.click(early.x, early.y);
  await waitUntil(page, '落定中点开的月章打开', () => document.body.classList.contains('is-inspecting'));
  await page.waitForTimeout(300);
  await page.evaluate(() => (window.__escAt = performance.now()));
  await page.keyboard.press('Escape');
  await waitUntil(page, '落定中点开的月章关上', () => document.querySelector('#overlay').hidden);
  await waitUntil(page, '落定中点开的月章：Esc 后 1.2 秒', () => window.__earlyWatch.done);
  const earlyWatch = await page.evaluate(() => window.__earlyWatch);
  check('落定还没播完就点开月章：落定动画不从头重播，飞回后不透明', earlyWatch.during && earlyWatch.lifted && !earlyWatch.replayed && earlyWatch.opacity === '1', JSON.stringify(earlyWatch));

  // 等滑盖和落定动画都走完（软件渲染一帧要一两秒，不能按固定时间等）
  await waitUntil(page, '滑盖和托盘里的动画走完', () => ['.proof-sheet', '.proof-tray'].every((s) => document.querySelector(s).getAnimations({ subtree: true }).length === 0));

  await page.evaluate(() => {
    const toggle = document.querySelector('[data-light-switch]');
    for (let i = 0; i < 3; i++) toggle.click();
  });
  await waitUntil(page, '快速切换三次后恢复原来的光线', (theme) =>
    document.documentElement.dataset.theme === theme && !document.documentElement.classList.contains('relighting'), scheme);
  const preserved = await proofState(page);
  check('连续切换光线不影响打开的托盘、已选年份和月章',
    preserved.expanded === 'true' && preserved.year === proofOpen.year && preserved.medals === proofOpen.medals
      && await page.locator('html').getAttribute('data-theme') === scheme);

  // 扫光计时结束时浏览器可能仍在合成换色快照。等过渡结束，再让真实鼠标命中托盘里那颗珠子。
  await page.waitForFunction(() => !document.activeViewTransition &&
    !document.getAnimations().some(a => a.animationName === 'room-light'), null, { timeout: WAIT_TIMEOUT });
  await page.locator('.proof').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const bead = page.locator('.proof-tray.has-art .proof-slot[data-m] .proof-hit circle[data-date]').first();
  const date = await bead.getAttribute('data-date');
  const [year, month, day] = date.split('-').map(Number);
  const detail = page.locator('.heat-tip .heat-tip-date');
  await bead.hover({ timeout: WAIT_TIMEOUT });
  await detail.waitFor({ state: 'visible', timeout: WAIT_TIMEOUT });
  const shown = await detail.textContent();
  check('悬停 3D 月章上的珠子，显示当天的详情',
    await bead.evaluate(el => el.matches(':hover')) && shown.startsWith(`${year} 年 ${month} 月 ${day} 日`), `${date} → ${shown}`);
  await page.mouse.move(5, 5);
  await page.locator('.heat-tip').waitFor({ state: 'hidden', timeout: WAIT_TIMEOUT });

  const slotM = await page.evaluate(() => document.querySelector('.proof-slot[data-m]').dataset.m);
  await page.locator(`.proof-slot[data-m="${slotM}"]`).click();
  await waitUntil(page, '月章打开', () => document.body.classList.contains('is-inspecting'));
  await page.waitForTimeout(700);
  const medalOpen = await page.evaluate((m) => ({
    title: document.querySelector('[data-title]').textContent,
    facts: document.querySelectorAll('[data-medal-facts] div').length,
    factsShown: !document.querySelector('[data-medal-facts]').hidden,
    descHidden: document.querySelector('[data-desc]').hidden,
    replayHidden: document.querySelector('[data-replay]').hidden,
    hash: location.hash,
    out: document.querySelector(`.proof-slot[data-m="${m}"]`).classList.contains('is-out'),
  }), slotM);
  check(
    '点开月章：单枚查看显示月份和三行数字，没有说明和重播，地址栏不写 hash，托盘里留空凹槽',
    medalOpen.title === `${Number(slotM) + 1} 月` && medalOpen.facts === 3 && medalOpen.factsShown && medalOpen.descHidden && medalOpen.replayHidden && medalOpen.hash === '' && medalOpen.out,
    JSON.stringify(medalOpen),
  );
  await checkReliefFaces(page, 'month-medal', '月章');

  // 从按下 Esc 起逐帧看，直到那一格去掉 is-out（月章落回凹槽）后再看 0.4 秒：3D 图片不能重播落定动画
  await page.evaluate((m) => {
    const slot = document.querySelector(`.proof-slot[data-m="${m}"]`);
    const art = slot.querySelector('.proof-art');
    const w = (window.__settleWatch = { back: false, replayed: false, done: false, opacity: '' });
    let backAt = 0;
    const t0 = performance.now();
    new MutationObserver((list, obs) => {
      if (!list.some((r) => (r.oldValue ?? '').includes('is-out')) || slot.classList.contains('is-out')) return;
      w.back = true;
      backAt = performance.now();
      obs.disconnect();
    }).observe(slot, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    const tick = () => {
      if (art.getAnimations().some((a) => a.animationName === 'proof-settle')) w.replayed = true;
      // 一直没落回来也不无限等：20 秒后收尾，back 是 false，检查照常失败
      const over = w.back ? performance.now() - backAt >= 400 : performance.now() - t0 >= 20000;
      if (!over) return requestAnimationFrame(tick);
      w.opacity = getComputedStyle(art).opacity;
      w.done = true;
    };
    requestAnimationFrame(tick);
  }, slotM);
  await page.keyboard.press('Escape');
  await waitUntil(page, '月章关上', () => document.querySelector('#overlay').hidden);
  const medalBack = await page.evaluate((m) => {
    const slot = document.querySelector(`.proof-slot[data-m="${m}"]`);
    return { focused: document.activeElement === slot, out: slot.classList.contains('is-out'), tile: document.querySelector('#overlay').classList.contains('is-tile') };
  }, slotM);
  check('Esc 关上：焦点回到那一格，凹槽里的月章回来了', medalBack.focused && !medalBack.out && !medalBack.tile, JSON.stringify(medalBack));
  await waitUntil(page, '月章落回凹槽后 0.4 秒', () => window.__settleWatch.done);
  const settle = await page.evaluate(() => window.__settleWatch);
  check('飞回落定后月章不透明，落定动画没有重播', settle.back && !settle.replayed && settle.opacity === '1', JSON.stringify(settle));

  await page.locator(`.proof-slot[data-m="${slotM}"]`).focus();
  await page.keyboard.press('Enter');
  await waitUntil(page, '键盘打开月章', () => document.body.classList.contains('is-inspecting'));
  check('月章可以用键盘打开', await page.evaluate(() => document.body.classList.contains('is-inspecting')));
  await page.keyboard.press('Escape');
  await waitUntil(page, '键盘打开的月章关上', () => document.querySelector('#overlay').hidden);

  // 月章关上后马上点开陈列墙上的徽章：照旧写 hash、显示说明，不带月章的样式和信息
  await page.locator('.tile:not(.is-locked)').first().click();
  await waitUntil(page, '陈列墙徽章打开', () => document.body.classList.contains('is-inspecting'));
  await page.waitForTimeout(700);
  const wallAfter = await page.evaluate(() => ({
    hash: location.hash,
    tile: document.querySelector('#overlay').classList.contains('is-tile'),
    desc: !document.querySelector('[data-desc]').hidden,
    facts: document.querySelector('[data-medal-facts]').hidden,
    legend: document.querySelector('[data-medal-legend]').hidden,
  }));
  check('月章关上后点开陈列墙徽章：写 hash、显示说明，月章的数字和图例都藏起来', wallAfter.hash.length > 1 && !wallAfter.tile && wallAfter.desc && wallAfter.facts && wallAfter.legend, JSON.stringify(wallAfter));
  await page.keyboard.press('Escape');
  await waitUntil(page, '陈列墙徽章关上', () => document.querySelector('#overlay').hidden);

  await page.locator('.proof-pull').click(); // 收起礼盒，后面的检查照旧在热力图上
  await waitUntil(page, '礼盒收起', () => !document.querySelector('.proof').classList.contains('is-shown'));

  // 再拉开一次：已经是 3D 图片，落定动画照样从头播（关上时摘掉了 is-settled）。在动画开始那一刻读，不按固定时间等
  await page.evaluate(() => {
    const w = (window.__reopenSettle = { started: false, running: false });
    const tray = document.querySelector('.proof-tray');
    const on = (e) => {
      if (e.animationName !== 'proof-settle' || !e.target.classList.contains('proof-art') || !e.target.closest('.proof-slot[data-m]')) return;
      w.started = true;
      w.running = e.target.getAnimations().some((a) => a.animationName === 'proof-settle' && a.playState === 'running');
      tray.removeEventListener('animationstart', on);
    };
    tray.addEventListener('animationstart', on);
  });
  await page.locator('.proof-pull').click();
  await waitUntil(page, '重新拉开后 3D 月章开始落定', () => window.__reopenSettle.started);
  const reopen = await page.evaluate(() => ({ ...window.__reopenSettle, art: document.querySelector('.proof-tray').classList.contains('has-art') }));
  check('关上再拉开：3D 月章的落定动画重新播放', reopen.art && reopen.started && reopen.running, JSON.stringify(reopen));
  // 落定播完（也就过了拉环忙碌的那 1 秒）再关上，后面的检查照旧在热力图上
  await waitUntil(page, '重新拉开后滑盖和托盘里的动画走完', () => ['.proof-sheet', '.proof-tray'].every((s) => document.querySelector(s).getAnimations({ subtree: true }).length === 0));
  await page.locator('.proof-pull').click();
  await waitUntil(page, '礼盒再次收起', () => !document.querySelector('.proof').classList.contains('is-shown'));

  await page.mouse.move(5, 5);
  await page.locator('.proof').evaluate((box) => box.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await waitProof(page, false);
  const reach = Math.round(proofClosed.boxH * 0.7);
  await dragProof(page, '拉环短拉时滑盖跟手，停住松手后回弹', -60, false);
  await dragProof(page, '上拉过半时滑盖跟手，松手后托盘可操作', -reach, true);
  await dragProof(page, '下拉过半时滑盖跟手，松手后热力图恢复可用', reach, false);

  await marker.click();
  await page.locator('#overlay').waitFor({ state: 'visible' });
  check('点击解锁标记打开对应徽章', await page.locator('#overlay').isVisible());
  await page.keyboard.press('Escape');
  await page.locator('#overlay').waitFor({ state: 'hidden' });

  const visible = () => page.evaluate(() => [...document.querySelectorAll('.tile')].filter((t) => !t.hidden).length);
  const total = await page.locator('.tile').count();
  await page.locator('[data-filter="unlocked"]').click();
  const nUnlocked = await visible();
  const lockedShown = await page.locator('.tile.is-locked:not([hidden])').count();
  await page.locator('[data-filter="locked"]').click();
  const nLocked = await visible();
  await page.locator('[data-filter="all"]').click();
  check('筛选：已获得 + 未解锁 = 全部，且互不混入', nUnlocked + nLocked === total && nUnlocked === unlockedTiles && lockedShown === 0, `${nUnlocked} + ${nLocked} / ${total}`);

  await page.locator('[data-share]').click();
  await page.waitForFunction(() => window.__badgeApp.posterReady && window.__badgeApp.posterURL, null, { timeout: 60000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/desktop-poster.png` });
  const posterPNG = async () => Buffer.from((await page.evaluate(() => window.__badgeApp.posterURL)).split(',')[1], 'base64');
  const buf = await posterPNG();
  writeFileSync(`${out}/poster.png`, buf);
  check('分享海报是 2160 像素宽的 PNG', buf.readUInt32BE(16) === 2160, `${buf.readUInt32BE(16)}×${buf.readUInt32BE(20)}`);
  const pm = await page.evaluate(() => ({ modes: window.__badgeApp.posterModes, mode: window.__badgeApp.posterMode, brand: window.__badgeApp.brand, buttons: document.querySelectorAll('[data-poster-modes] button').length }));
  check('两个工具都有数据：弹窗里有三段切换，默认是当前工具', pm.modes.length === 3 && pm.buttons === 3 && pm.mode === pm.brand, JSON.stringify(pm));
  const previewW = await page.evaluate(() => document.querySelector('[data-poster-preview] img')?.naturalWidth);
  check('预览是缩小的图（720 宽），下载才用原尺寸', previewW === 720, String(previewW));
  await page.locator('[data-poster-modes] [data-mode="duo"]').click();
  await page.waitForFunction(() => window.__badgeApp.posterMode === 'duo' && window.__badgeApp.posterReady, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__badgeApp.posterURL, null, { timeout: 30000 });
  const duo = await posterPNG();
  writeFileSync(`${out}/poster-duo.png`, duo);
  check('两个一起：新海报同样 2160 宽，高度和单个工具不同', duo.readUInt32BE(16) === 2160 && duo.readUInt32BE(20) !== buf.readUInt32BE(20), `${duo.readUInt32BE(16)}×${duo.readUInt32BE(20)}`);
  const rendersBefore = await page.evaluate(() => window.__badgeApp.posterRenders);
  await page.locator(`[data-poster-modes] [data-mode="${pm.modes[0]}"]`).click();
  await page.waitForFunction((m) => window.__badgeApp.posterMode === m && window.__badgeApp.posterReady, pm.modes[0], { timeout: 30000 });
  check('切回画过的形式直接用缓存，不重画', (await page.evaluate(() => window.__badgeApp.posterRenders)) === rendersBefore);
  await page.keyboard.press('Escape');
  check('Esc 关闭海报', !(await page.locator('#poster').isVisible()));

  // GitHub 主页图：总览板 + 每个工具一块陈列板，板外透明，1440 像素宽
  // 点击本身会启动首批三维绘制，软件渲染时浏览器可能要等这一批结束才返回。
  await page.locator('[data-shelf]').click({ timeout: WAIT_TIMEOUT });
  // 逐枚渲染几十枚徽章：真实显卡约 5 秒，软件渲染（CI）要几分钟
  await page.waitForFunction(() => window.__badgeApp.shelfURL, null, { timeout: 600000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/desktop-shelf.png` });
  const shelfURL = await page.evaluate(() => window.__badgeApp.shelfURL);
  const shelf = Buffer.from(shelfURL.split(',')[1], 'base64');
  writeFileSync(`${out}/shelf.png`, shelf);
  // 右下角（板外）应该透明；第一块陈列板的第一枚徽章中心不是板面的颜色（徽章确实画上去了）。
  // 总览板的高度随一年的周数差 1 像素多，取 53 周算位置，落在徽章中间不受影响
  const first = shelfLayout({ weeks: 53, counts: [1] }).plates[0];
  const firstBadge = [(first.items[0].x + first.badge / 2) * SHELF.scale, (first.y + first.items[0].y + first.badge / 2) * SHELF.scale].map(Math.round);
  const [shelfCorner, badgePixel] = await page.evaluate(async ([src, first]) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    return [g.getImageData(c.width - 2, c.height - 2, 1, 1).data[3], [...g.getImageData(first[0], first[1], 1, 1).data]];
  }, [shelfURL, firstBadge]);
  const plateRGB = [1, 3, 5].map((i) => parseInt(PLATE.plate.slice(i, i + 2), 16));
  const fromPlate = Math.hypot(...plateRGB.map((v, i) => v - badgePixel[i]));
  check('主页图是 1440 像素宽、板外透明的 PNG', shelf.readUInt32BE(16) === SHELF.width * SHELF.scale && shelfCorner === 0, `${shelf.readUInt32BE(16)}×${shelf.readUInt32BE(20)}，右下角透明度 ${shelfCorner}`);
  check('主页图里画出了徽章', badgePixel[3] > 200 && fromPlate > 40, `第一枚中心 rgba(${badgePixel.join(', ')})，和板面相差 ${fromPlate.toFixed(0)}`);
  check('主页徽章图面板有提示文字，可以下载', (await page.locator('[data-shelf-status]').textContent()).length > 0 && (await page.locator('[data-shelf-download]').isEnabled()));
  await page.keyboard.press('Escape');
  check('Esc 关闭主页徽章图', !(await page.locator('#shelf').isVisible()));
  // 放在最后：铸币的 WebGL 上下文丢了，换回刻度环（读屏重新读得到下方的数字）
  const lost = await page.evaluate(async () => {
    const fig = document.querySelector('[data-coin]');
    fig.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
    await new Promise((r) => setTimeout(r, 300));
    return { has: fig.classList.contains('has-coin'), canvasHidden: fig.querySelector('canvas').hidden, ticks: getComputedStyle(fig.querySelector('.profile-ticks')).display !== 'none', countHidden: fig.querySelector('.profile-count').getAttribute('aria-hidden') };
  });
  check('全解锁徽章的上下文丢了就换回刻度环', !lost.has && lost.canvasHidden && lost.ticks && lost.countHidden === null, JSON.stringify(lost));
  check('展示层控制台无报错', errors.length === 0, errors.join(' | '));
  await page.close();
}
