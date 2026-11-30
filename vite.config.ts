import { defineConfig } from 'vite';

// GitHub Pages serves the game from /outremer/, so every URL is relative (base './').
// public/ (assets/, verse-test/) is copied as-is; src/ and style.css are bundled and content-hashed into bundle/
// (not assets/, which is the game's art folder).
export default defineConfig({
  base: './',
  build: { outDir: 'dist', assetsDir: 'bundle', target: 'es2022', sourcemap: true, assetsInlineLimit: 0 },
  server: { port: 8765, host: true },
  preview: { port: 8765, host: true },
});
