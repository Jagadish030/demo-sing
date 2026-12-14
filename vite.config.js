import { defineConfig } from 'vite';

// GitHub Pages serves the site from /demo-sing/; local dev stays at /
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/demo-sing/' : '/',
}));
