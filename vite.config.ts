import { defineConfig } from 'vite';

// base './' makes the build work from any sub-path (GitHub Pages, itch.io, Capacitor).
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
});
