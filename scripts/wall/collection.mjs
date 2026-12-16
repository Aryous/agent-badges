import { check, dismissInspector, waitUntil, waitAwardDone } from './support.mjs';
import { collectionPage, checkReliefFaces } from './collection-page.mjs';

async function watchCoin(page) {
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
}

export async function collection(browser) {
  const { page, finish } = await collectionPage(browser, 'collection', '全解锁徽章', watchCoin);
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
  await dismissInspector(page);
  // 键盘：焦点回到铸币，Enter 再次打开
  const refocused = await page.evaluate(() => document.activeElement?.matches('[data-coin]'));
  await page.keyboard.press('Enter');
  await page.locator('#overlay').waitFor({ state: 'visible' });
  check('关上后焦点回到铸币，Enter 再次打开', refocused && (await page.locator('[data-title]').textContent()) === '全解锁');
  await dismissInspector(page);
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
  await dismissInspector(page);
  // 放在最后：铸币的 WebGL 上下文丢了，换回刻度环（读屏重新读得到下方的数字）
  await page.evaluate(() => {
    const canvas = document.querySelector('[data-coin] canvas');
    window.__coinLost = false;
    canvas.addEventListener('webglcontextlost', () => { window.__coinLost = true; }, { once: true });
    canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
  });
  await waitUntil(page, '铸币收到 WebGL 上下文丢失事件', () => window.__coinLost);
  const lost = await page.evaluate(() => {
    const fig = document.querySelector('[data-coin]');
    return { has: fig.classList.contains('has-coin'), canvasHidden: fig.querySelector('canvas').hidden, ticks: getComputedStyle(fig.querySelector('.profile-ticks')).display !== 'none', countHidden: fig.querySelector('.profile-count').getAttribute('aria-hidden') };
  });
  check('全解锁徽章的上下文丢了就换回刻度环', !lost.has && lost.canvasHidden && lost.ticks && lost.countHidden === null, JSON.stringify(lost));
  await finish();
}
