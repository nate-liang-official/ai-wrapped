/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The production page may load only its own files. It cannot call any other server.
const csp = (single: boolean): Plugin => ({
  name: 'csp', apply: 'build',
  transformIndexHtml: (html) => html.replace('<!--csp-->', `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' blob:${single ? " 'unsafe-inline'" : ''}; worker-src blob: data:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src blob: data:; base-uri 'none'; form-action 'none'">`),
});
export default defineConfig(({ mode }) => ({
  base: './',
  // The dev server refuses to hand out private folders, even on this computer.
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/my-exports/**', '**/my-recap/**'] } },
  plugins: [react(), csp(mode === 'single'), ...(mode === 'single' ? [viteSingleFile()] : [])],
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', target: 'es2022', chunkSizeWarningLimit: 1900, assetsInlineLimit: mode === 'single' ? 1e8 : 0 },
  // Classic workers also run when the single-file page is opened from disk.
  worker: { format: 'iife' },
  test: { environment: 'node', include: ['src/tests/**/*.test.{ts,tsx}'] },
}));
