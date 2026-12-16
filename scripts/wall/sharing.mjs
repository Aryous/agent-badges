import { writeFileSync } from 'node:fs';
import { SHELF, shelfLayout } from '../../src/viewer/shelf-layout.js';
import { PLATE } from '../../src/brands/shared/enamel.js';
import { check, out, showPoster, ART_TIMEOUT } from './support.mjs';
import { collectionPage } from './collection-page.mjs';

export async function sharing(browser) {
  // 分享组核对静态成品。让预览背后的铸币在静止后停绘，交互和动画由各自的独立页面覆盖。
  const { page, finish } = await collectionPage(browser, 'sharing', '筛选与分享',
    page => page.emulateMedia({ reducedMotion: 'reduce' }));
  const unlockedTiles = await page.locator('.tile:not(.is-locked)').count();
  const visible = () => page.evaluate(() => [...document.querySelectorAll('.tile')].filter((t) => !t.hidden).length);
  const total = await page.locator('.tile').count();
  await page.locator('[data-filter="unlocked"]').click();
  const nUnlocked = await visible();
  const lockedShown = await page.locator('.tile.is-locked:not([hidden])').count();
  await page.locator('[data-filter="locked"]').click();
  const nLocked = await visible();
  await page.locator('[data-filter="all"]').click();
  check('筛选：已获得 + 未解锁 = 全部，且互不混入', nUnlocked + nLocked === total && nUnlocked === unlockedTiles && lockedShown === 0, `${nUnlocked} + ${nLocked} / ${total}`);

  await showPoster(page);
  await page.screenshot({ path: `${out}/desktop-poster.png`, timeout: ART_TIMEOUT });
  const posterPNG = async () => Buffer.from((await page.evaluate(() => window.__badgeApp.posterURL)).split(',')[1], 'base64');
  const buf = await posterPNG();
  writeFileSync(`${out}/poster.png`, buf);
  check('分享海报是 2160 像素宽的 PNG', buf.readUInt32BE(16) === 2160, `${buf.readUInt32BE(16)}×${buf.readUInt32BE(20)}`);
  const pm = await page.evaluate(() => ({ modes: window.__badgeApp.posterModes, mode: window.__badgeApp.posterMode, brand: window.__badgeApp.brand, buttons: document.querySelectorAll('[data-poster-modes] button').length }));
  check('两个工具都有数据：弹窗里有三段切换，默认是当前工具', pm.modes.length === 3 && pm.buttons === 3 && pm.mode === pm.brand, JSON.stringify(pm));
  const previewW = await page.evaluate(() => document.querySelector('[data-poster-preview] img')?.naturalWidth);
  check('预览是缩小的图（720 宽），下载才用原尺寸', previewW === 720, String(previewW));
  await showPoster(page, 'duo');
  const duo = await posterPNG();
  writeFileSync(`${out}/poster-duo.png`, duo);
  check('两个一起：新海报同样 2160 宽，高度和单个工具不同', duo.readUInt32BE(16) === 2160 && duo.readUInt32BE(20) !== buf.readUInt32BE(20), `${duo.readUInt32BE(16)}×${duo.readUInt32BE(20)}`);
  const rendersBefore = await page.evaluate(() => window.__badgeApp.posterRenders);
  await showPoster(page, pm.modes[0]);
  check('切回画过的形式直接用缓存，不重画', (await page.evaluate(() => window.__badgeApp.posterRenders)) === rendersBefore);
  await page.keyboard.press('Escape');
  check('Esc 关闭海报', !(await page.locator('#poster').isVisible()));

  // GitHub 主页图：总览板 + 每个工具一块陈列板，板外透明，1440 像素宽
  // 点击本身会启动首批三维绘制，软件渲染时浏览器可能要等这一批结束才返回。
  const deadline = performance.now() + ART_TIMEOUT;
  await page.locator('[data-shelf]').click({ timeout: ART_TIMEOUT });
  // 逐枚渲染几十枚徽章：真实显卡约 5 秒，软件渲染（CI）要几分钟
  await page.waitForFunction(() => window.__badgeApp.shelfURL, null, { timeout: Math.max(1, deadline - performance.now()) });
  await page.screenshot({ path: `${out}/desktop-shelf.png`, timeout: ART_TIMEOUT });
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
  await finish();
}
