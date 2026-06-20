import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  server: {
    port: 5130,
    strictPort: true,
    open: true
  }
});