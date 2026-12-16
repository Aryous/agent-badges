import { writeFileSync } from 'node:fs';
import { out, check, dismissInspector, waitAccumulated, waitUntil, waitAwardDone, waitSpinRest, positionFace, infoTextAt, leaveWithPanelOpen, waitFrameShown, session } from './support.mjs';

/**
 * 快速甩动后松手：手以固定速度移动，位置按墙钟时间算，每步之间不睡眠。
 * 应用用「两次 pointermove 的位移 / 两次处理的间隔」估算松手速度（src/viewer/inspector.js），
 * 而指针移动按帧派发，每一步都要等一帧才被处理、才返回。原来每步固定 70 像素，软件渲染一帧一两秒时
 * 只相当于每秒几十像素的慢拖（CI 上测出 0.8 rad/s）。位置按时间算后，每步位移和帧间隔成正比，
 * 测出的速度只取决于手速。
 * 松手：末步移动和松手直接用 CDP 连发、不等末步返回。松手是离散事件，会立刻冲出排队中的末步再处理自己，
 * 两者紧挨着；否则松手要排在一整帧的渲染之后，和末步隔开上百毫秒，触发应用「松手前停顿超过 90ms 视为没甩」。
 * 末步只走上一步被处理后这几毫秒的路，和它被处理的时刻一致。不经过 page.mouse，Playwright 的鼠标状态不受影响。
 * 拖动时指针被画布捕获，位置跑出视口也照常收到。
 */
async function fling(page, x, y, pxPerSecond = 2000) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, px, buttons) =>
    cdp.send('Input.dispatchMouseEvent', { type, x: px, y, button: type === 'mouseMoved' && !buttons ? 'none' : 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1 });
  await send('mouseMoved', x, 0);
  await send('mousePressed', x, 1);
  const t0 = Date.now();
  let px = x;
  let handled = t0;
  for (let n = 1; n < 6 || Date.now() - t0 < 100; n++) {
    px = x + ((Date.now() - t0) / 1000) * pxPerSecond;
    await send('mouseMoved', px, 1);
    handled = Date.now();
  }
  px += ((Date.now() - handled) / 1000) * pxPerSecond;
  await Promise.all([send('mouseMoved', px, 1), send('mouseReleased', px, 0)]);
  await cdp.detach();
}

// ---------- 桌面 ----------
export async function desktop(browser) {
  const { page, errors } = await session(browser, { width: 1440, height: 900 }, 'desktop');
  const ids = await page.evaluate(() => window.__badgeApp.ids);
  const tiles = await page.locator('.tile').count();
  const loaded = await page.locator('.tile:not(.is-loading) img[src^="data:image/png"]').count();
  check('陈列墙每枚徽章都有一张缩略图', tiles === ids.length && loaded === ids.length, `${loaded}/${tiles} 张，共 ${ids.length} 枚`);

  // 悬停倾斜
  const firstTile = page.locator('.tile:not(.is-locked)').first();
  await firstTile.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const box = await firstTile.boundingBox();
  await firstTile.hover({ position: { x: box.width * 0.8, y: box.height * 0.25 } });
  // 静止时也有透视矩阵。必须真实命中并发生旋转，仅平移不能通过。
  await waitUntil(page, '悬停倾斜完成', () => {
    const art = document.querySelector('.tile:hover .tile-art');
    return art && !art.getAnimations().length;
  });
  const tilt = await firstTile.evaluate(el => {
    const m = new DOMMatrixReadOnly(getComputedStyle(el.querySelector('.tile-art')).transform);
    return el.matches(':hover') ? Math.abs(m.m13) + Math.abs(m.m23) : 0;
  });
  check('悬停时徽章倾斜', tilt > 0.01, tilt.toFixed(3));
  await page.screenshot({ path: `${out}/desktop-wall-hover.png` });

  // 真实点击网格打开，Esc 返回
  await page.evaluate(() => {
    const overlay = document.querySelector('#overlay');
    // 记录淡入开始的那一帧，等点击返回后再读可能已经转过了半圈。
    const observer = new MutationObserver(() => {
      if (!overlay.classList.contains('is-open')) return;
      observer.disconnect();
      window.__awardStart = window.__badgeApp.face;
    });
    observer.observe(overlay, { attributes: true, attributeFilter: ['class'] });
  });
  await firstTile.click();
  await waitUntil(page, '首帧画好后淡入', () => window.__awardStart);
  const firstFace = await page.evaluate(() => window.__awardStart);
  const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  check('徽章从飞入起点淡入，减少动态效果时直接显示正面', firstFace === (reduced ? 'front' : 'back'), firstFace);
  const overlayOpen = await page.locator('#overlay').isVisible();
  await dismissInspector(page);
  const overlayClosed = !(await page.locator('#overlay').isVisible());
  check('点击网格打开单枚查看，Esc 回到陈列墙', overlayOpen && overlayClosed);

  // 静止时超采样：停稳后叠上更细腻的画面，一拖动就收起
  {
    await page.evaluate(() => window.__badgeApp.open('first-session', { award: false }));
    const moving = await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() =>
      resolve(getComputedStyle(document.querySelector('#stage-accum')).visibility))));
    await page.screenshot({ path: `${out}/desktop-inspect-moving.png` });
    const settled = await waitAccumulated(page);
    await page.screenshot({ path: `${out}/desktop-inspect-settled.png` });
    const box = await page.locator('#stage').boundingBox();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.45);
    await page.mouse.down();
    // 拖动过程中逐帧采样。等最后一次鼠标调用返回再读，慢机可能已经在新角度重新收敛。
    await page.evaluate(() => {
      const app = window.__badgeApp;
      const start = app.spin.angle;
      window.__dragHidden = false;
      function sample() {
        if (!app.spin.dragging) return;
        if (Math.abs(app.spin.angle - start) > 0.01 && getComputedStyle(document.querySelector('#stage-accum')).visibility === 'hidden') {
          window.__dragHidden = true;
          return;
        }
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    await page.mouse.move(box.x + box.width * 0.5 + 120, box.y + box.height * 0.45, { steps: 6 });
    await waitUntil(page, '移动视角后超采样层收起', () => window.__dragHidden);
    await page.mouse.up();
    check('单枚查看：停稳后叠上超采样画面，拖动时立刻收起', moving === 'hidden' && settled === 'visible', `${moving} → ${settled} → hidden`);
    await dismissInspector(page);
  }

  // 隐藏徽章和分级徽章在墙上的表现
  const wallInfo = await page.evaluate(() =>
    [...document.querySelectorAll('.tile')].map((t) => ({
      id: t.dataset.id,
      title: t.querySelector('.tile-title').textContent,
      metal: t.dataset.metal ?? null,
    })),
  );
  const masked = wallInfo.filter((t) => t.id === 'model-collector');
  if (masked.length) check('未解锁的隐藏徽章在墙上显示 ???', masked[0].title === '???', masked[0].title);
  const tieredTile = wallInfo.find((t) => t.id === 'sessions');
  if (tieredTile) check('分级徽章在墙上显示等级', Boolean(tieredTile.metal), tieredTile.metal ?? '无');

  // 交互抽查 3 枚代表：圆形、六边形、星芒（覆盖已解锁和未解锁）
  const sample = ['first-session', 'seven-day-streak', 'subagent-commander'].filter((id) => ids.includes(id));
  for (const id of sample) {
    await page.evaluate((id) => window.__badgeApp.open(id), id);
    await page.waitForTimeout(400); // 只用于截图，不做检查
    await page.screenshot({ path: `${out}/desktop-${id}-award-mid.png` });
    // 获得动画要播完：播放期间拖动会被忽略，下面的吸附检查就成了空测
    await waitAwardDone(page);
    await page.screenshot({ path: `${out}/desktop-${id}-front.png` });

    // 拖动半圈后应吸附到背面
    const vw = page.viewportSize().width;
    const initial = await page.evaluate(() => window.__badgeApp.spin.angle);
    await page.mouse.move(vw / 2 - 100, 330);
    await page.mouse.down();
    await page.mouse.move(vw / 2 - 100 + 288, 354, { steps: 4 });
    const held = await page.evaluate(() => window.__badgeApp.spin);
    await page.waitForTimeout(150); // 停顿后松手，不甩动
    await page.mouse.up();
    const { face, spin } = await waitSpinRest(page);
    const moved = held.dragging && Math.abs(held.angle - initial) > Math.PI / 2 && Math.abs(held.tilt) > 0.02;
    check(`${id} 拖动半圈后吸附到背面并回正`, moved && face === 'back',
      `dragged=${moved} angle=${spin.angle.toFixed(3)} tilt=${spin.tilt.toFixed(3)} face=${face}`);
    // 保留用户拖动的结果，不用定角接口覆盖它。
    await page.screenshot({ path: `${out}/desktop-${id}-back.png` });

    if (id === sample[0]) {
      // 快速甩动：松手后应继续惯性转动，最终仍吸附到正/背面
      await positionFace(page, 'front');
      await fling(page, 500, 330);
      const released = await page.evaluate(() => window.__badgeApp.spin);
      const { spin: settled } = await waitSpinRest(page);
      // 只看松手后有没有继续转，不看具体速度：慢机器上读数时刻会落后好几帧，速度读数不可靠。
      // 没有惯性时松手后只会吸附到最近的正/背面，最多 0.5π；有惯性时实测约 2.3π
      const coast = Math.abs(settled.angle - released.angle);
      check('甩动后惯性转动', coast > Math.PI, `松手后又转了 ${(coast / Math.PI).toFixed(2)}π`);
      check('惯性结束后吸附', Math.abs(Math.sin(settled.angle)) < 0.02 && Math.abs(settled.vel) < 0.05,
        `转过 ${(settled.angle / Math.PI).toFixed(2)}π`);

      // 切换导出背景：预览框要立即跟着变化
      const frameState = () =>
        page.evaluate(() => {
          const f = document.querySelector('#export-frame');
          if (!f) return null;
          const cs = getComputedStyle(f);
          return { bg: f.dataset.bg, visible: cs.opacity !== '0' && cs.display !== 'none', image: cs.backgroundImage !== 'none' };
        });
      const hiddenBefore = await page.evaluate(() => getComputedStyle(document.querySelector('#export-frame')).opacity === '0');
      check('导出面板关闭时不显示取景框、不显示背景选项', hiddenBefore && !(await page.locator('[data-bg="ink"]').isVisible()));
      await page.locator('[data-export-toggle]').click();
      // 面板盖在说明文字上：打开时文字淡出，Esc 收起后原样淡回来（下面检查）
      const textOpen = await infoTextAt(page, '0');
      await page.locator('[data-bg="ink"]').click();
      await waitFrameShown(page);
      const inkFrame = await frameState();
      await page.screenshot({ path: `${out}/desktop-export-frame-ink.png` });
      await page.locator('[data-bg="transparent"]').click();
      await waitFrameShown(page);
      const tFrame = await frameState();
      await page.screenshot({ path: `${out}/desktop-export-frame-transparent.png` });
      // 面板打开时拖动旋转徽章，面板应保持打开，朝向跟着变
      await page.evaluate(() => window.__badgeApp.setAngle(Math.PI));
      // 朝向文字在渲染循环里更新，要出帧才会变
      await waitUntil(page, '朝向显示背面', () => document.querySelector('[data-export-face]').textContent === '背面');
      const faceText = await page.locator('[data-export-face]').textContent();
      check('面板打开时转到背面，朝向显示「背面」', faceText === '背面', faceText);
      await page.screenshot({ path: `${out}/desktop-export-panel.png` });
      await page.evaluate(() => window.__badgeApp.setAngle(0));
      await page.keyboard.press('Escape');
      await page.locator('#export-panel').waitFor({ state: 'hidden' });
      check('Esc 先收起导出面板，不退出单枚查看', !(await page.locator('#export-panel').isVisible()) && (await page.locator('#inspector').isVisible()));
      const textBack = await infoTextAt(page, '1');
      check('导出面板打开时说明文字淡出，收起后淡回来', textOpen.every((o) => o === '0') && textBack.every((o) => o === '1'), `${textOpen.join(',')} → ${textBack.join(',')}`);
      check('选墨色时预览框显示墨色底', inkFrame?.visible && inkFrame.bg === 'ink' && !inkFrame.image, JSON.stringify(inkFrame));
      check('选透明时预览框显示棋盘格', tFrame?.visible && tFrame.bg === 'transparent' && tFrame.image, JSON.stringify(tFrame));

      for (const bg of ['transparent', 'ink']) {
        const res = await page.evaluate((bg) => window.__badgeApp.exportPNG(bg), bg);
        const buf = Buffer.from(res.dataURL.split(',')[1], 'base64');
        writeFileSync(`${out}/export-${bg}-${res.filename}`, buf);
        const w = buf.readUInt32BE(16);
        const h = buf.readUInt32BE(20);
        check(`导出 PNG（${bg}）尺寸 2048×2048`, w === 2048 && h === 2048, `${w}×${h} ${res.filename}`);
        // 检查四角像素是否透明 / 为墨色
        const corner = await page.evaluate(async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = c.height = 8;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, 2048, 2048, 0, 0, 2048, 2048);
          return Array.from(ctx.getImageData(1, 1, 1, 1).data);
        }, res.dataURL);
        const ok = bg === 'transparent' ? corner[3] === 0 : corner[3] === 255 && corner[0] < 40;
        check(`导出 PNG（${bg}）背景正确`, ok, `corner rgba=${corner.join(',')}`);
      }

      // 面板开着时点「全部徽章」：说明文字一直保持淡出，跟着信息区一起离开，不先回闪
      const leave = await leaveWithPanelOpen(page);
      check('导出面板开着时退出单枚查看，说明文字不回闪', leave.peak <= leave.open + 0.005,
        `打开时 ${leave.open} · 峰值 ${leave.peak.toFixed(3)}（${leave.n} 帧）· ${leave.series}`);
    }
    await dismissInspector(page);
  }
  await page.screenshot({ path: `${out}/desktop-wall-after.png` });
  check('桌面端控制台无报错', errors.length === 0, errors.join(' | '));
  await page.close();
}
