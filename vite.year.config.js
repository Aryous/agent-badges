import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 年册与徽章墙分别内联，公开页面模板只含演示用数据。
export default defineConfig({
  plugins: [viteSingleFile()],
  build: {
    target: 'es2022',
    emptyOutDir: false,
    rollupOptions: { input: 'year.html' },
    assetsInlineLimit: 100000000,
  },
});
