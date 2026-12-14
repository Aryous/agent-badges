// 只有浏览器程序已在本机安装时才运行，不下载浏览器或驱动。
import { firefox, webkit } from 'playwright-core';
import { join } from 'node:path';
import { chromeArgs, launchChrome } from './browser.mjs';

// CI 指向解包后的目录，防止仓库里的文件掩盖发包遗漏。
export const packageRoot = process.env.TRACES_PACKAGE || '.';
export const yearBin = join(packageRoot, 'bin', 'agent-badges.mjs');
// 软件显卡首帧会编译着色器。和站点联测使用相同的上限，性能预算由独立基准验证。
export const readerTimeout = process.env.CI || process.env.CHROME_GL === 'software' ? 180000 : 60000;

export function launchYearBrowser() {
  switch (process.env.TRACES_BROWSER ?? 'chrome') {
    case 'chrome': {
      const args = chromeArgs();
      // SwiftShader 只绘制三维场景，山川等二维画布走原生 CPU 光栅化。
      if (args.includes('--use-angle=swiftshader')) args.push('--disable-accelerated-2d-canvas');
      return launchChrome({ args });
    }
    case 'webkit': return webkit.launch({ headless: true });
    case 'firefox': return firefox.launch({ headless: true });
    default: throw new Error('TRACES_BROWSER 应为 chrome、webkit 或 firefox');
  }
}
