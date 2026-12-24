import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const api = { '/api': `http://127.0.0.1:${env.PORTA || 3000}` };
  const site = (env.URL_DO_SITE || '').replace(/\/+$/, ''); // ex.: https://exemplo.com

  return {
    plugins: [{
      name: 'url-do-site', // as redes sociais só leem og:image com o endereço completo
      transformIndexHtml: (html) => ({
        html: html.replaceAll('%URL_DO_SITE%', site),
        tags: site ? [
          { tag: 'link', attrs: { rel: 'canonical', href: `${site}/` } },
          { tag: 'meta', attrs: { property: 'og:url', content: `${site}/` } },
        ] : [],
      }),
    }],
    server: { proxy: api },
    preview: { proxy: api },
    build: {
      rolldownOptions: { input: { site: 'index.html', painel: 'admin.html' } },
      chunkSizeWarningLimit: 800, // three.js vai num chunk próprio, carregado só na versão completa
      // fonte embutida no CSS seria baixada sempre, e a CSP do servidor não aceita fonte em data:
      assetsInlineLimit: (arquivo) => (/\.woff2?$/.test(arquivo) ? false : undefined),
    },
  };
});
