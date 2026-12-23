import { defineConfig } from 'vite';

const api = { '/api': `http://127.0.0.1:${process.env.PORTA || 3000}` };

export default defineConfig({
  server: { proxy: api },
  preview: { proxy: api },
  build: {
    chunkSizeWarningLimit: 800, // three.js vai num chunk próprio, carregado só na versão completa
  },
});
