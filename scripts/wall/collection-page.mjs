import { wallScale } from '../browser.mjs';
import { positionFace, out, check, waitAccumulated, WAIT_TIMEOUT, openWall } from './support.mjs';

// 每组独立的页面和控制台。导航前挂好观察器，避免遗漏第一帧和首次换图。
export async function collectionPage(browser, suite, label, beforeLoad) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: wallScale(suite) });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await beforeLoad?.(page);
  await openWall(page, label);
  return {
    page,
    async finish() {
      check(`${label}控制台无报错`, errors.length === 0, errors.join(' | '));
      await page.close();
    },
  };
}

// 双面浮雕的背面独立组装。两面各留一张特写，再转回正面核对吸附状态。
export async function checkReliefFaces(page, id, name) {
  const faces = [];
  for (const side of ['back', 'front']) {
    await positionFace(page, side);
    await waitAccumulated(page);
    faces.push(await page.evaluate(() => window.__badgeApp.face));
    await page.screenshot({ path: `${out}/desktop-${id}-${side}.png`, timeout: WAIT_TIMEOUT });
  }
  check(`${name}可以翻到背面再回到正面`, faces[0] === 'back' && faces[1] === 'front', faces.join(' → '));
}
