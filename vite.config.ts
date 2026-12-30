import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxy = { '/api': `http://127.0.0.1:${env.API_PORT || 4000}` };
  const port = Number(env.WEB_PORT) || 5173;
  return {
    root: 'client',
    envDir: '..',
    plugins: [react()],
    server: { port, strictPort: true, proxy, open: process.env.OPEN_BROWSER === '1' },
    preview: { port, strictPort: true, proxy },
    build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 900 },
  };
});
