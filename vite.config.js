import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 800, // three.js vai num chunk próprio, carregado só na versão completa
  },
});
