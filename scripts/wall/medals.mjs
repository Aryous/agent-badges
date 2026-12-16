import { waitProof, proofState, proofCycle, dragProof } from './proof.mjs';
import { check, WAIT_TIMEOUT, waitUntil } from './support.mjs';
import { collectionPage, checkReliefFaces } from './collection-page.mjs';

async function watchTray(page) {
  // 月章换成 3D 图片的每一次：记下当时有几张图、是不是都解码好了（所有活跃月份一起换）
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
}

export async function medals(browser) {
  const { page, finish } = await collectionPage(browser, 'medals', '月章托盘', watchTray);
  await page.locator('.proof').evaluate(box => box.scrollIntoView({ block: 'center', behavior: 'instant' }));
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
  // 首次开合已经触发制图。让整盘图片在关盖时就绪，否则中途换图会走淡入而不会播放落定动画。
  await waitUntil(page, '月章换成 3D 图片', () => document.querySelector('.proof-tray').classList.contains('has-art'));
  // 慢帧下滑盖移开时最后一枚可能已落定。只暂停此槽的两层真实动画，点击后由页面接管。
  const lastM = await page.evaluate(() => {
    const box = document.querySelector('.proof');
    const slot = [...box.querySelectorAll('.proof-slot[data-m]')].at(-1);
    new MutationObserver((_, observer) => {
      if (!box.classList.contains('is-revealing')) return;
      observer.disconnect();
      for (const animation of slot.getAnimations({ subtree: true })) {
        if (animation.animationName !== 'proof-settle') continue;
        const { delay, activeDuration } = animation.effect.getComputedTiming();
        animation.pause();
        animation.currentTime = delay + activeDuration / 2;
      }
    }).observe(box, { attributes: true, attributeFilter: ['class'] });
    return slot.dataset.m;
  });
  await page.locator('.proof-pull').click();
  const swaps = await page.evaluate(() => window.__artSwaps);
  check('月章换成 3D 图片：每个铸好的月份一张，换上时全部已经解码（一起换，不逐枚跳）', swaps.length > 0 && swaps.every((w) => w.imgs === w.slots && w.imgs > 0 && w.ready), JSON.stringify(swaps));

  // 落定还没播完就点开：抬起会停掉落定动画，交给单枚查看以后不能再从头播一遍（不然飞回来时凹槽里是透明的）。
  // 挑最后一枚（落定最晚），等滑盖让开、它还在落定时点它的正中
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

  const scheme = await page.locator('html').getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  await page.evaluate(() => {
    const toggle = document.querySelector('[data-light-switch]');
    for (let i = 0; i < 3; i++) toggle.click();
  });
  await waitUntil(page, '快速切换三次后切到另一种光线', (theme) =>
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

  // 慢帧可能在同一轮分发开始和结束事件。记录同一枚月章的完整播放过程。
  await page.evaluate(() => {
    const w = (window.__reopenSettle = { started: false, elapsed: 0 });
    const tray = document.querySelector('.proof-tray');
    const on = (e) => {
      if (e.animationName !== 'proof-settle' || !e.target.classList.contains('proof-art') || !e.target.closest('.proof-slot[data-m]')) return;
      w.started = true;
      e.target.addEventListener('animationend', end => {
        if (end.animationName === 'proof-settle' && end.target === e.target) w.elapsed = end.elapsedTime;
      }, { once: true });
      tray.removeEventListener('animationstart', on);
    };
    tray.addEventListener('animationstart', on);
  });
  await page.locator('.proof-pull').click();
  await waitUntil(page, '重新拉开后 3D 月章完成落定', () => window.__reopenSettle.elapsed > 0);
  await waitUntil(page, '重新拉开后滑盖和托盘里的动画走完', () => ['.proof-sheet', '.proof-tray'].every((s) => document.querySelector(s).getAnimations({ subtree: true }).length === 0));
  const reopen = await page.evaluate(() => ({
    ...window.__reopenSettle,
    art: document.querySelector('.proof-tray').classList.contains('has-art'),
    settled: [...document.querySelectorAll('.proof-slot[data-m]')].every(slot =>
      slot.classList.contains('is-settled') && getComputedStyle(slot.querySelector('.proof-art')).opacity === '1'),
  }));
  check('关上再拉开：3D 月章的落定动画重新播放', reopen.art && reopen.started && reopen.elapsed > 0 && reopen.settled, JSON.stringify(reopen));
  await page.locator('.proof-pull').click();
  await waitUntil(page, '礼盒再次收起', () => !document.querySelector('.proof').classList.contains('is-shown'));

  await page.mouse.move(5, 5);
  await page.locator('.proof').evaluate((box) => box.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await waitProof(page, false);
  const reach = Math.round(proofClosed.boxH * 0.7);
  await dragProof(page, '拉环短拉时滑盖跟手，停住松手后回弹', -60, false);
  await dragProof(page, '上拉过半时滑盖跟手，松手后托盘可操作', -reach, true);
  await dragProof(page, '下拉过半时滑盖跟手，松手后热力图恢复可用', reach, false);
  await finish();
}
