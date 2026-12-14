// 只有浏览器程序已在本机安装时才运行，不下载浏览器或驱动。
import { firefox, webkit } from 'playwright-core';
import { join } from 'node:path';
import { launchChrome } from './browser.mjs';

// CI 指向解包后的目录，防止仓库里的文件掩盖发包遗漏。
export const packageRoot = process.env.TRACES_PACKAGE || '.';
export const yearBin = join(packageRoot, 'bin', 'agent-badges.mjs');

export function launchYearBrowser() {
  switch (process.env.TRACES_BROWSER ?? 'chrome') {
    case 'chrome': return launchChrome();
    case 'webkit': return webkit.launch({ headless: true });
    case 'firefox': return firefox.launch({ headless: true });
    default: throw new Error('TRACES_BROWSER 应为 chrome、webkit 或 firefox');
  }
}
