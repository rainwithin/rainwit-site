import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 使用相对路径 './'，无论部署在 username.github.io 还是 username.github.io/repo/ 都能直接访问
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
});
