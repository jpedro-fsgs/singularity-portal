// HTTP: a API em /api e o site pronto (dist/) na mesma origem, sem CORS.
import Fastify, { LogController } from 'fastify';
import compress from '@fastify/compress';
import estatico from '@fastify/static';
import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { gravarCookie, lerCookie } from './cookies.js';
import { falhaDoLlm, IDIOMAS } from './desejos.js';
import { idiomaDoPedido, lerSite, mapaDoSite, robots } from './html.js';
import { criarPorteiro } from './painel/porteiro.js';
import { rotasDoPainel } from './painel/rotas.js';
import { ENDERECOS } from '../src/app/i18n.js';
import { criarPrivacidade } from './privacidade.js';
import { LEMBRAR_MS, NAO_CONTAR } from './visitantes.js';

// Tudo é servido daqui: nada de script, fonte ou chamada para outro domínio.
const CSP = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self' data:", "font-src 'self'",
  "connect-src 'self'", "media-src 'self'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');

const CABECALHOS = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

const corpoNormalizar = {
  type: 'object', required: ['texto', 'idioma'], additionalProperties: false,
  properties: { texto: { type: 'string', minLength: 1, maxLength: 200 }, idioma: { type: 'string', enum: IDIOMAS } },
};
const corpoGerar = {
  type: 'object', required: ['pedido'], additionalProperties: false,
  properties: { pedido: { type: 'string', pattern: '^[A-Za-z0-9_-]{22}$' } },
};

// o corpo é obrigatório: um pedido em JSON, outro site não consegue fazer em nome do visitante
const corpoVisita = { type: 'object', additionalProperties: false, properties: { contar: { type: 'boolean' } } };

const VISITA = 'sp_visita'; // o código do visitante, ou NAO_CONTAR
const codigoDe = (req) => lerCookie(req, VISITA);
const guardarCodigo = (req, resposta, valor) => gravarCookie(req, resposta, { nome: VISITA, valor, caminho: '/api', segundos: LEMBRAR_MS / 1000 });

/**
 * O site, para todos, ou com `comPainel` o site e o painel do dono, para a porta que só ele alcança (ver server/index.js).
 * O site vai junto lá porque a prévia lê o rascunho que o painel deixou no navegador, e isso só se vê na mesma origem.
 */
export async function criarApp({ config, llm, desejos, visitantes, vigia, painel, dist, comPainel = false, logger = false, agora = Date.now }) {
  const privacidade = criarPrivacidade({ config, llm, visitantes, pagina: painel.pagina });
  const app = Fastify({
    logger,
    trustProxy: comPainel ? false : config.confiarProxy,
    bodyLimit: 2048,
    logController: new LogController({ disableRequestLogging: true }), // o log padrão grava o IP de cada visitante
  });

  if (comPainel) {
    const barrar = criarPorteiro(config.painel);
    app.addHook('onRequest', async (req, resposta) => { // antes de qualquer rota, e antes de ler o corpo do pedido
      const motivo = barrar(req.raw);
      if (motivo) return resposta.code(403).type('text/plain; charset=utf-8').send(motivo);
    });
  }

  app.addHook('onSend', async (req, resposta) => {
    for (const [k, v] of Object.entries(CABECALHOS)) resposta.header(k, v);
    // por um ano, quem já veio por HTTPS só volta por HTTPS. Sem includeSubDomains: outros endereços do domínio não são deste site
    if (req.protocol === 'https') resposta.header('Strict-Transport-Security', 'max-age=31536000');
  });

  app.setErrorHandler((erro, req, resposta) => {
    if (erro.statusCode >= 400 && erro.statusCode < 500) return resposta.code(erro.statusCode).send({ erro: 'pedido_invalido' });
    req.log.error({ erro: erro.message, nome: erro.name, rota: req.routeOptions?.url }, 'falha');
    vigia.falhou(erro);
    return falhaDoLlm(erro) ? resposta.code(502).send({ erro: 'sem_resposta' }) : resposta.code(500).send({ erro: 'interno' });
  });
  const temSite = !!dist && existsSync(dist);
  /** Uma página, no idioma de quem pede, com o que o dono publicou pelo painel. */
  const entregar = (arquivo, fatos = () => undefined) => (req, resposta) => {
    const { negociado, ...como } = idiomaDoPedido(req), { corpo, etag } = painel.pagina.html(join(dist, arquivo), { ...como, fatos: fatos() });
    resposta.header('Cache-Control', 'no-cache').header('ETag', etag);
    if (negociado) resposta.header('Vary', 'Accept-Language');
    if (resposta.statusCode === 200 && req.headers['if-none-match'] === etag) return resposta.code(304).send();
    return resposta.type('text/html; charset=utf-8').send(corpo);
  };
  const portfolio = entregar('index.html');
  app.setNotFoundHandler((req, resposta) => {
    resposta.code(404);
    const visita = req.method === 'GET' && !req.url.startsWith('/api') && req.headers.accept?.includes('text/html');
    return temSite && visita ? portfolio(req, resposta) : resposta.send({ erro: 'nao_encontrado' }); // endereço errado também cai no portfólio
  });

  await app.register(compress, { threshold: 1024 });

  await app.register(async (api) => {
    api.addHook('onRequest', async (_req, resposta) => { resposta.header('Cache-Control', 'no-store'); });

    api.get('/saude', async () => ({ ok: true })); // o processo responde: é o que o Docker confere
    api.get('/avisos', async (_req, resposta) => { // algo precisa do dono: é o que um monitor de fora confere
      const avisos = vigia.avisos();
      return resposta.code(avisos.length ? 503 : 200).send({ avisos });
    });

    api.get('/universo', async (req, resposta) => {
      const { corpo, etag } = desejos.universo();
      resposta.header('Cache-Control', 'no-cache').header('ETag', etag).header('sp-agora', agora()); // a hora que move as órbitas, igual para todos. Vai também no 304
      if (req.headers['if-none-match'] === etag) return resposta.code(304).send();
      return resposta.type('application/json; charset=utf-8').send(corpo);
    });

    api.post('/normalizar', { schema: { body: corpoNormalizar } }, async (req) => {
      const inicio = performance.now();
      if (!visitantes.cabeMais(codigoDe(req))) return { status: 'limite_objetos' };
      const r = await desejos.normalizar({ texto: req.body.texto, idioma: req.body.idioma, ip: req.ip });
      req.log.info({ status: r.status, ms: Math.round(performance.now() - inicio) }, 'desejo'); // sem texto e sem IP
      if (r.objeto) visitantes.criou(codigoDe(req), r.objeto.conceito);
      return r;
    });

    api.post('/gerar', { schema: { body: corpoGerar } }, async (req, resposta) => {
      const objeto = await desejos.gerar(req.body.pedido);
      if (objeto) visitantes.criou(codigoDe(req), objeto.conceito);
      return objeto ?? resposta.code(404).send({ erro: 'pedido_vencido' });
    });

    // ── quem volta: quantas vezes já veio e os objetos que criou ──
    api.post('/visita', { schema: { body: corpoVisita } }, async (req, resposta) => {
      const { codigo, ...visita } = visitantes.chegou({ codigo: codigoDe(req), ip: req.ip, contar: req.body.contar });
      if (codigo) guardarCodigo(req, resposta, codigo);
      return visita;
    });
    api.post('/visita/objeto', async (req, resposta) => visitantes.trazerDeVolta({ codigo: codigoDe(req), ip: req.ip }) ?? resposta.code(404).send({ erro: 'nao_encontrado' }));
    api.delete('/visita', async (req, resposta) => {
      visitantes.esquecer(codigoDe(req));
      guardarCodigo(req, resposta, NAO_CONTAR);
      return { contando: false };
    });

    // o que a página /privacidade mostra: só lê, para olhar não contar como visita
    api.get('/privacidade', async (req) => privacidade.para(codigoDe(req)));

    // no npm run dev, quem entrega o HTML é o Vite, e o site busca aqui o que está publicado
    if (!config.producao) api.get('/mudancas', async () => painel.pagina.publicas());

    if (comPainel) await api.register(rotasDoPainel(painel), { prefix: '/admin' });
  }, { prefix: '/api' });

  if (temSite) {
    const aviso = entregar('privacidade.html', privacidade.fatos), comBarra = (url) => [url, `${url}/`];
    for (const url of ['/', '/index.html']) app.get(url, portfolio);
    for (const url of [...comBarra('/privacidade'), '/privacidade.html']) app.get(url, aviso);
    for (const prefixo of Object.values(ENDERECOS).filter(Boolean)) {
      for (const url of comBarra(prefixo)) app.get(url, portfolio);
      for (const url of comBarra(`${prefixo}/privacidade`)) app.get(url, aviso);
    }
    const site = () => lerSite(readFileSync(join(dist, 'index.html'), 'utf8'));
    app.get('/robots.txt', (_req, resposta) => resposta.type('text/plain; charset=utf-8').send(robots(site())));
    app.get('/sitemap.xml', (_req, resposta) => (site() ? resposta.type('application/xml; charset=utf-8').send(mapaDoSite(site())) : resposta.callNotFound())); // só vale com o endereço completo
    if (comPainel) for (const url of comBarra('/admin')) app.get(url, (_req, resposta) => resposta.sendFile('admin.html'));
    await app.register(estatico, {
      root: dist,
      cacheControl: false,
      allowedPath: (caminho) => comPainel || basename(caminho) !== 'admin.html', // na porta pública, nem a casca do painel
      setHeaders(resposta, caminho) {
        const relativo = caminho.slice(dist.length).replaceAll('\\', '/');
        const valor = relativo.startsWith('/assets/') ? 'public, max-age=31536000, immutable' // nome com hash
          : relativo.endsWith('.html') ? 'no-cache' : 'public, max-age=86400';
        resposta.header('Cache-Control', valor);
      },
    });
  }
  return app;
}
