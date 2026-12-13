import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

// 独立构建，完全绕开开发站的本机账本注入。用项目根目录作工作路径。
export default defineConfig({
  plugins: [viteSingleFile()],
  server: { host: '127.0.0.1', open: false },
  build: {
    target: 'es2022',
    assetsInlineLimit: 8_000_000,
    outDir: 'dist/mint',
    emptyOutDir: false,
    rolldownOptions: { input: fileURLToPath(new URL('../../mint-lab.html', import.meta.url)) },
  },
});
