import { check, dismissInspector, out, waitUntil } from './support.mjs';
import { collectionPage } from './collection-page.mjs';

export async function heatmap(browser) {
  const { page, finish } = await collectionPage(browser, 'heatmap', '展台和热力图');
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
  await dismissInspector(page);
  check('展台打开对应徽章，关闭后焦点回到展台', openedId === nextId && await selected.evaluate((el) => el === document.activeElement));
  await page.keyboard.press('ArrowLeft');
  check('方向键切回最新获得的一枚', await selected.evaluate((el) => el === el.parentElement.firstElementChild));
  await page.locator('.wall-actions a[href="#heat-slot"]').click();
  await waitUntil(page, '日历入口跳到热力图', () => {
    const top = document.querySelector('#heat-slot').getBoundingClientRect().top;
    return top >= 0 && top < innerHeight / 2 && document.querySelector('[data-coin]').getBoundingClientRect().bottom <= 0;
  });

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

  await marker.click();
  await page.locator('#overlay').waitFor({ state: 'visible' });
  check('点击解锁标记打开对应徽章', await page.locator('#overlay').isVisible());
  await dismissInspector(page);
  await finish();
}
