// 只接受独立的空模板，留存同一组示例与固定输入的桌面、窄屏画面。
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchChrome } from './browser.mjs';
import { personalDataIn } from './demo-guard.mjs';

const [, , target, template = 'dist/year.html'] = process.argv;
if (!target || personalDataIn(readFileSync(template, 'utf8'))) throw new Error('需要输出目录和未注入数据的模板');
mkdirSync(target, { recursive: true });
const browser = await launchChrome();
try {
  for (const [id,width,height] of [['desktop',1440,900],['phone',390,844]]) {
    const page = await browser.newPage({
      viewport: {width,height}, deviceScaleFactor: 1, offline: true, reducedMotion: 'reduce', hasTouch: id === 'phone',
    });
    await page.goto(pathToFileURL(template).href + '?lang=zh');
    await page.waitForSelector('body[data-ready=true]');
    const save = async name => {
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
      await page.screenshot({ path: join(target, id + '-' + name + '.png') });
    };
    await save('hero');
    await page.click('#down');
    await page.waitForSelector('#objects.live');
    await save('orbit');
    for (let i = 0; i < 13; i++) {
      const was = await page.getAttribute('body', 'data-progress');
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(p => document.body.dataset.progress !== p, was);
      if (await page.isVisible('#mirror')) await save(await page.getAttribute('#mirror','data-kind'));
      if (await page.isHidden('#mirror') && await page.locator('#yearCoin').evaluate(el => +el.style.opacity > 0.99)) {
        await save('coin');
        break;
      }
    }
    await page.click('#skip');
    await page.waitForSelector('#open');
    await save('book');
    await page.close();
  }
} finally {
  await browser.close();
}
