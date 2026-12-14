// 先核对所有入口，全部通过后才写入已检查的字节。不能把任意本地导出的年册作为演示。
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { personalDataIn } from './demo-guard.mjs';

const SITE = 'dist-site';
function checked(path) {
  if (!existsSync(path)) throw new Error(`缺少 ${path}，先运行 npm run build:site`);
  const html = readFileSync(path, 'utf8');
  const leak = personalDataIn(html);
  if (leak) throw new Error(`${path}：${leak}`);
  return html;
}
const wall = checked('dist/index.html');
const year = checked('dist/year.html');
checked(`${SITE}/landing.html`);
checked(`${SITE}/guide.html`);
renameSync(`${SITE}/landing.html`, `${SITE}/index.html`);
mkdirSync(`${SITE}/demo`, { recursive: true });
writeFileSync(`${SITE}/demo/index.html`, wall);
writeFileSync(`${SITE}/year.html`, year);
writeFileSync(`${SITE}/.nojekyll`, '');
console.log(`${SITE}/ ready: index.html (mint) + guide.html + demo/index.html + year.html`);
