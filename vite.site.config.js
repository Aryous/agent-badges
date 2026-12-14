// GitHub Pages 站点：铸造体验在根目录，guide.html 只兼容旧书签，示例徽章墙在 /demo/。
// 用法：npm run build:site → dist-site/
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500, // three.js 本身就有 600 KB
    outDir: 'dist-site',
    emptyOutDir: true,
    rollupOptions: { input: { index: 'landing.html', guide: 'guide.html' } },
  },
});
