import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { publicDocsSeo } from './src/build/seo.ts';

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  const base = demo ? (process.env.PAGES_BASE_PATH || '/new-2d/') : '/';
  return {
    root: demo ? 'demo' : '.',
    base,
    publicDir: demo ? '../public' : 'public',
    plugins: [react(), publicDocsSeo({ base, siteUrl: process.env.PUBLIC_SITE_URL, demo })],
    server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:4311' } },
    build: { target: 'es2022', outDir: demo ? '../dist-demo' : 'dist', emptyOutDir: true },
  };
});
