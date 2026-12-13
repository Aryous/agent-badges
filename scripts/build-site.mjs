// 组装 GitHub Pages 站点：落地页改名为 index.html，徽章墙复制到 demo/。
// 演示页不注入任何数据，自动显示示例数据。
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { personalDataIn } from './demo-guard.mjs';

const SITE = 'dist-site';
if (!existsSync('dist/index.html')) throw new Error('先运行 vite build 生成 dist/index.html');
renameSync(`${SITE}/landing.html`, `${SITE}/index.html`);
mkdirSync(`${SITE}/demo`, { recursive: true });
copyFileSync('dist/index.html', `${SITE}/demo/index.html`);
// 公开站点的三个入口都不能含本机数据。
for (const entry of ['index.html', 'guide.html', 'demo/index.html']) {
  const leak = personalDataIn(readFileSync(`${SITE}/${entry}`, 'utf8'));
  if (leak) throw new Error(`${entry}: ${leak}`);
}
writeFileSync(`${SITE}/.nojekyll`, '');
console.log(`${SITE}/ ready: index.html (mint) + guide.html + demo/index.html`);
