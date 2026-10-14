import { defineConfig } from 'vite';

// base: './' makes the built game work from any folder on your website.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 3000, assetsInlineLimit: 0 },
  server: { open: true },
});
