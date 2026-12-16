// 在项目根目录运行。只读独立构建的示例页面，浏览器离线，禁止依赖本机账本。
import assert from 'node:assert/strict';
import { chromeArgs, launchChrome } from '../../scripts/browser.mjs';
const html = new URL('../../dist/mint/landing.html', import.meta.url).href;
const browser = await launchChrome({
  args: [...chromeArgs(), '--disable-background-networking', '--disable-sync', '--disable-component-update'],
});
const errors = [];
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [667, 375],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 500,
      isMobile: width < 500,
      reducedMotion: 'no-preference',
      offline: true,
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push(req.url());
    });
    await page.goto(html);
    await page.waitForFunction(() => window.mintReady, null, { timeout: 20000 });
    assert.ok(await page.locator('#metal').isVisible());
    assert.ok(await page.locator('#watch').isVisible());
    const oldUI = 'header nav, #chapters, .lower, #next, #spin, #play, .arrows, #turn, #prev, #after';
    assert.equal(await page.locator(oldUI).count(), 0);
    const tapBadge = () =>
      width < 500 ? page.touchscreen.tap(width * 0.5, height * 0.59) : page.mouse.click(width * 0.73, height * 0.49);
    await tapBadge();
    await page.waitForFunction(() => scrollY > 60);
    await tapBadge();
    const paused = await page.evaluate(() => scrollY);
    await page.waitForTimeout(240);
    assert.equal(await page.evaluate(() => scrollY), paused);
    const jump = async (t) => {
      await page.evaluate(
        (t) =>
          scrollTo(
            0,
            t * (document.querySelector('#story').offsetHeight - document.querySelector('.pin').offsetHeight),
          ),
        t,
      );
    };
    for (const progress of [0.15, 0.33, 0.48, 0.62, 0.73, 0.85, 0.65]) {
      await jump(progress);
      await page.waitForTimeout(350);
    }
    assert.ok(await page.locator('#fleet').isVisible());
    for (const selector of ['header', '#hero', '#vault']) assert.ok(await page.locator(selector).isHidden());

    const pieces = page.locator('#grid .piece:visible');
    const panorama = async () => {
      await jump(1);
      await page.locator('#stage').waitFor({ state: 'hidden' });
      await page.locator('#vault:not([inert])').waitFor();
      await page.locator('#home').waitFor();
      assert.equal(await pieces.count(), 62);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    };
    await panorama();
    const controls = await page.locator('#vault [data-tool], #expand').allInnerTexts();
    assert.doesNotMatch(controls.join(' '), /展开全部|收起|Claude Code|Codex|show all|show fewer/i);

    await page.locator('#home').click();
    const inspect = page.locator('dialog#inspect');
    await inspect.waitFor();
    assert.equal(await inspect.locator('button:visible:not(#model)').count(), 0);
    assert.doesNotMatch(await inspect.innerText(), /翻面|\bflip\b/i);
    await inspect.locator('#model[aria-pressed="false"]').click();
    await inspect.locator('#model[aria-pressed="true"]').waitFor();
    await page.keyboard.press('Escape');
    await inspect.waitFor({ state: 'hidden' });
    assert.ok(await page.locator('#home .socket:not(.inspect-away)').isVisible());

    // 等交错入场结束再计数，离场中的旧徽章仍可能有布局尺寸。
    const settle = () => page.waitForTimeout(1200);
    for (const [tool, count] of [
      ['codex', 30],
      ['claude-code', 32],
      ['all', 62],
    ]) {
      await page.locator(`#vault [data-tool="${tool}"]`).click();
      await settle();
      assert.equal(await pieces.count(), count);
    }
    const expand = page.locator('#expand');
    const gridHeight = () => page.locator('#grid').evaluate((el) => el.offsetHeight);
    const compact = await gridHeight();
    await expand.click();
    await settle();
    assert.equal(await expand.getAttribute('aria-expanded'), 'true');
    assert.ok((await gridHeight()) > compact);
    assert.equal(await pieces.count(), 62);
    await expand.click();
    await settle();
    assert.equal(await expand.getAttribute('aria-expanded'), 'false');
    assert.equal(await gridHeight(), compact);
    await jump(0);
    await page.locator('#hero').waitFor();
    await panorama();
    await page.close();
    console.log(width, height, '启停、穿行、全景、特写、切换、展开与逆向回看通过');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
