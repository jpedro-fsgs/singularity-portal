import { defineConfig, loadEnv } from 'vite';
import { criarPorteiro } from './server/painel/porteiro.js';

const ENDERECOS = { '/index.html': '/', '/privacidade.html': '/privacidade' }; // o painel fica fora dos buscadores

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const PAINEL = '/api/admin', api = { [PAINEL]: `http://127.0.0.1:${env.PAINEL_PORTA || 3001}`, '/api': `http://127.0.0.1:${env.PORTA || 3000}` }; // vale o primeiro que servir
  // visto da porta do painel, o pedido repassado vem sempre desta máquina. Com `npm run dev -- --host`, quem confere de onde ele veio de verdade é o Vite
  const barrar = criarPorteiro();
  const guardar = ({ middlewares }) => {
    middlewares.use((req, res, seguir) => {
      const motivo = req.url.startsWith(PAINEL) && barrar(req);
      if (motivo) res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }).end(motivo); else seguir();
    });
  };
  const site = (env.URL_DO_SITE || '').replace(/\/+$/, ''); // ex.: https://exemplo.com

  return {
    plugins: [{
      name: 'url-do-site', // as redes sociais só leem og:image com o endereço completo
      transformIndexHtml: (html, { path }) => ({
        html: html.replaceAll('%URL_DO_SITE%', site),
        tags: site && ENDERECOS[path] ? [
          { tag: 'link', attrs: { rel: 'canonical', href: site + ENDERECOS[path] } },
          { tag: 'meta', attrs: { property: 'og:url', content: site + ENDERECOS[path] } },
        ] : [],
      }),
      configurePreviewServer: guardar,
      configureServer(servidor) {
        guardar(servidor);
        // no ar, quem conhece /en/privacidade é o servidor
        servidor.middlewares.use((req, _res, seguir) => { req.url = req.url.replace(/^\/(?:en|es|zh)(?=\/privacidade)/, ''); seguir(); });
      },
    }],
    server: { proxy: api },
    preview: { proxy: api },
    build: {
      rolldownOptions: { input: { site: 'index.html', privacidade: 'privacidade.html', painel: 'admin.html' } },
      chunkSizeWarningLimit: 800, // three.js vai num chunk próprio, carregado só na versão completa
      // fonte embutida no CSS seria baixada sempre, e a CSP do servidor não aceita fonte em data:
      assetsInlineLimit: (arquivo) => (/\.woff2?$/.test(arquivo) ? false : undefined),
    },
  };
});
