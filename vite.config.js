import { defineConfig } from 'vite';

// GitHub Pages project site: https://USER.github.io/REPO/
// Set VITE_BASE=/REPO/ when building (see deploy notes).
// User site (USER.github.io) → leave base as '/' .
const base = process.env.VITE_BASE || '/';

export default defineConfig({
  base,
  server: {
    port: 5174,
    open: true,
  },
  build: {
    target: 'esnext',
    outDir: 'dist',
  },
});
