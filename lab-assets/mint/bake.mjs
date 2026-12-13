// 从项目根目录执行 node <脚本路径>/bake.mjs <图片输出目录> <临时目录>。
// 仅打包展示用代码，不加载开发站配置、数据文件或网络资源。
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';

if (!process.argv[2] || !process.argv[3]) throw Error('需要图片输出目录和临时目录');
const dest = resolve(process.argv[2]),
  work = resolve(process.argv[3]);
const root = fileURLToPath(new URL('.', import.meta.url));
const require = createRequire(resolve('package.json'));
const { build } = await import(require.resolve('vite'));
const { viteSingleFile } = require('vite-plugin-singlefile');
const { launchChrome, chromeArgs } = await import(pathToFileURL(resolve('scripts/browser.mjs')));
await Promise.all([work, dest].map((dir) => mkdir(dir, { recursive: true })));
const output = await build({
  configFile: false,
  envDir: false,
  publicDir: false,
  root,
  logLevel: 'warn',
  resolve: { alias: { '@badges': resolve('src') } },
  plugins: [viteSingleFile()],
  build: {
    target: 'es2022',
    write: false,
    rolldownOptions: { input: join(root, 'plates.html') },
  },
});
const files = [output].flat().flatMap((x) => x.output);
if (files.length !== 1 || files[0].fileName !== 'plates.html') throw Error('需要内联 HTML');
const html = join(work, 'plates-inline.html');
await writeFile(html, files[0].source);
const browser = await launchChrome({
  args: [...chromeArgs(), '--disable-background-networking', '--disable-component-update', '--disable-sync'],
});
try {
  const page = await browser.newPage({ offline: true, serviceWorkers: 'block' });
  page.on('pageerror', (e) => console.error(e));
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text());
  });
  await page.goto(pathToFileURL(html).href);
  const names = await page.evaluate(() => window.plates);
  const all = [];
  for (const name of names) {
    if (!/^[a-z0-9-]+$/.test(name)) throw Error('文件名有误');
    const { image, inset } = await page.evaluate((key) => window.bake(key), name);
    const bytes = Buffer.from(image.split(',')[1], 'base64');
    if (bytes.toString('ascii', 8, 12) !== 'WEBP') throw Error('预期 WebP');
    await writeFile(join(dest, name + '.webp'), bytes);
    all.push(bytes.length);
    console.log(name, bytes.length, '边距', inset);
  }
  console.log(
    '总张数、总字节、最小、最大',
    all.length,
    all.reduce((a, b) => a + b, 0),
    Math.min(...all),
    Math.max(...all)
  );
} finally {
  await browser.close();
}
