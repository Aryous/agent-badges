import { out, check, waitUntil, waitAwardDone, infoTextAt, leaveWithPanelOpen, openWall, session } from './support.mjs';
import { proofCycle } from './proof.mjs';

// ---------- 手机 ----------
async function phone(browser) {
  const { page, errors } = await session(browser, { width: 390, height: 844 }, 'mobile');
  const wallOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check('手机端陈列墙（含热力图）无横向溢出', !wallOverflow);
  for (const name of ['Claude Code', 'Codex']) {
    const tab = page.locator('[data-brands]').getByRole('link', { name, exact: true });
    check(`手机顶栏：${name} 链接保留可访问名称并显示伙伴图标`,
      await tab.count() === 1 && await tab.locator('svg[aria-hidden="true"]').isVisible());
  }
  const targets = await page.locator('.brand-tab').evaluateAll((tabs) => {
    const rects = tabs.map((a) => a.getBoundingClientRect());
    const left = document.querySelector('.topbar .brand').getBoundingClientRect().right;
    const right = document.querySelector('.topbar-right').getBoundingClientRect().left;
    return rects.every((r, i) => r.width >= 44 && r.height >= 44 && r.left >= (rects[i - 1]?.right ?? left) && r.right <= right);
  });
  check('手机顶栏：工具切换热区至少 44 × 44 且与相邻控件不重叠', targets);
  // 手机：礼盒和板子一样高，托盘仍是 6 × 2，在礼盒里横向滑动
  const m = await proofCycle(page);
  check(
    '手机 390：铸币套装打开中途、打开后、关上后都和板子一样高，托盘 6 列可以横向滑动，页面无横向溢出',
    m.mid.boxH === m.mid.plateH && m.open.boxH === m.open.plateH && m.back.boxH === m.back.plateH && m.open.cols === 6 && m.open.slides && !m.open.overflow,
    `中途 ${m.mid.boxH} / ${m.mid.plateH} · 开 ${m.open.boxH} / ${m.open.plateH} · 关 ${m.back.boxH} · ${m.open.cols} 列 · 滑动 ${m.open.slides}`,
  );
  await page.evaluate(() => window.__badgeApp.open('seven-day-streak'));
  await waitAwardDone(page);
  await page.screenshot({ path: `${out}/mobile-inspect.png` });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check('手机端无横向溢出', !overflow);
  // 导出面板：在屏幕正中，两侧留白；盖住的说明文字淡出，Esc 收起后淡回来
  await page.locator('[data-export-toggle]').click();
  const mTextOpen = await infoTextAt(page, '0');
  const mPanel = await page.evaluate(() => {
    const r = document.querySelector('#export-panel').getBoundingClientRect();
    return { off: r.left + r.width / 2 - innerWidth / 2, left: r.left, right: innerWidth - r.right };
  });
  await page.screenshot({ path: `${out}/mobile-export-panel.png` });
  await page.keyboard.press('Escape');
  const mTextBack = await infoTextAt(page, '1');
  const mClosed = !(await page.locator('#export-panel').isVisible());
  check(
    '手机 390：导出面板在屏幕正中、两侧至少 16px，打开时说明文字淡出，Esc 收起后淡回来',
    Math.abs(mPanel.off) <= 1 && mPanel.left >= 16 && mPanel.right >= 16 && mTextOpen.every((o) => o === '0') && mTextBack.every((o) => o === '1') && mClosed,
    `偏 ${mPanel.off.toFixed(1)}px · 左 ${mPanel.left.toFixed(0)} 右 ${mPanel.right.toFixed(0)} · ${mTextOpen.join(',')} → ${mTextBack.join(',')}`,
  );
  const mLeave = await leaveWithPanelOpen(page);
  check('手机 390：导出面板开着时退出单枚查看，说明文字不回闪', mLeave.peak <= mLeave.open + 0.005,
    `打开时 ${mLeave.open} · 峰值 ${mLeave.peak.toFixed(3)}（${mLeave.n} 帧）· ${mLeave.series}`);
  check('手机端控制台无报错', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---------- 中等宽度（820）：铭牌栏仍在左边，托盘放不下 6 枚，在礼盒里横向滑动 ----------
async function tablet(browser) {
  const page = await browser.newPage({ viewport: { width: 820, height: 1000 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await openWall(page, '平板', { layoutOnly: true });
  const m = await proofCycle(page);
  check(
    '中等宽度 820：铸币套装打开中途、打开后、关上后都和板子一样高，托盘 6 列可以横向滑动，页面无横向溢出',
    m.mid.boxH === m.mid.plateH && m.open.boxH === m.open.plateH && m.back.boxH === m.back.plateH && m.open.cols === 6 && m.open.slides && !m.open.overflow && !m.closed.overflow,
    `中途 ${m.mid.boxH} / ${m.mid.plateH} · 开 ${m.open.boxH} / ${m.open.plateH} · 关 ${m.back.boxH} · ${m.open.cols} 列 · 滑动 ${m.open.slides}`,
  );
  check('中等宽度控制台无报错', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---------- 减少动态效果（手机 390）：铸币套装和热力图都直接切换 ----------
async function reduced(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await openWall(page, '减少动态效果');
  const toggle = page.locator('[data-light-switch]');
  await toggle.click();
  check('减少动态效果时日月币直接翻面', await toggle.evaluate((el) =>
    !document.documentElement.classList.contains('relighting') && el.getAnimations({ subtree: true }).length === 0));
  await page.locator('.proof-pull').click();
  // 点下去之后立刻读：不等任何一帧动画
  const opened = await page.evaluate(() => {
    const box = document.querySelector('.proof');
    const sheet = box.querySelector('.proof-sheet');
    return {
      anims: box.getAnimations({ subtree: true }).map((a) => a.transitionProperty ?? a.animationName),
      boxH: box.offsetHeight,
      plateH: box.querySelector('.heat-plate').offsetHeight,
      slid: Math.abs(new DOMMatrix(getComputedStyle(sheet).transform).m42 + sheet.offsetHeight - 6) < 0.5,
      heightTransition: getComputedStyle(box).transitionProperty.includes('height') && parseFloat(getComputedStyle(box).transitionDuration) > 0,
    };
  });
  check('减少动态效果：铸币套装直接打开，盒子高度没有过渡、等于板子', opened.anims.length === 0 && opened.slid && opened.boxH === opened.plateH && !opened.heightTransition, JSON.stringify(opened));
  // 点开月章：不抬起、不从原位起飞，遮罩照常整体淡入；Esc 照常关上
  await waitUntil(page, '减少动态效果：月章换成 3D 图片', () => document.querySelector('.proof-tray').classList.contains('has-art'));
  const rmSlot = page.locator('.proof-slot[data-m]').first();
  await rmSlot.click();
  await waitUntil(page, '减少动态效果：月章打开', () => document.body.classList.contains('is-inspecting'));
  const rmOpen = await page.evaluate(() => ({
    tile: document.querySelector('#overlay').classList.contains('is-tile'),
    shown: !document.querySelector('#overlay').hidden,
    out: document.querySelector('.proof-slot[data-m]').classList.contains('is-out'),
  }));
  await page.keyboard.press('Escape');
  await waitUntil(page, '减少动态效果：月章关上', () => document.querySelector('#overlay').hidden);
  const rmClosed = await page.evaluate(() => ({ inspecting: document.body.classList.contains('is-inspecting'), tile: document.querySelector('#overlay').classList.contains('is-tile') }));
  check('减少动态效果：点开月章不从原位起飞（遮罩没有 is-tile、托盘那一格不留空），Esc 照常关上', rmOpen.shown && !rmOpen.tile && !rmOpen.out && !rmClosed.inspecting && !rmClosed.tile, JSON.stringify({ rmOpen, rmClosed }));
  await page.locator('.proof-pull').click();
  await page.locator('.heat-legend .heat-brand[data-id="codex"]').click();
  await page.locator('.heat-years [data-d="-1"]').click();
  const heat = await page.evaluate(() => ({
    anims: document.querySelector('.heat').getAnimations({ subtree: true }).length,
    first: document.querySelector('.heat-cell[data-date]').dataset.date,
    year: document.querySelector('.heat-year').textContent.trim(),
  }));
  check('减少动态效果：切换工具和年份直接切换，没有淡入淡出和数字滚动', heat.anims === 0 && heat.first === '2025-01-01' && heat.year === '2025', JSON.stringify(heat));
  check('减少动态效果控制台无报错', errors.length === 0, errors.join(' | '));
  await page.close();
}

export async function mobile(browser) {
  await phone(browser);
  await tablet(browser);
  await reduced(browser);
}
