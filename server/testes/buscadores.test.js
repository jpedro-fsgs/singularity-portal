// O que lê quem não roda JavaScript: cada página no idioma pedido, com os textos no lugar, e os endereços para os buscadores.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { PAGINA } from '../../src/app/config.js';
import { montarConteudo, projetosOriginais } from '../../src/app/conteudo.js';
import { ENDERECOS, IDIOMAS, textos } from '../../src/app/i18n.js';
import { criarApp } from '../app.js';
import { el, escapar, idiomaDoPedido } from '../html.js';
import { SERVICOS } from '../llm/servicos.js';
import { montar } from './apoio.js';

const SITE = 'https://exemplo.com';
const pasta = mkdtempSync(join(tmpdir(), 'portal-buscadores-'));
test.after(() => rmSync(pasta, { recursive: true, force: true }));
/** As páginas do código, com o que o Vite acrescenta quando sabe o endereço do site. */
function montarSite(site) {
  const dist = mkdtempSync(join(pasta, 'dist-'));
  for (const [arquivo, caminho] of [['index.html', '/'], ['privacidade.html', '/privacidade']]) {
    const html = readFileSync(new URL(`../../${arquivo}`, import.meta.url), 'utf8');
    writeFileSync(join(dist, arquivo), site ? html.replace('</head>', `<link rel="canonical" href="${site}${caminho}">\n<meta property="og:url" content="${site}${caminho}">\n</head>`) : html);
  }
  return dist;
}
async function subir(site = SITE) {
  const s = montar(), app = await criarApp({ ...s, dist: montarSite(site) });
  const ler = async (url, headers = {}) => (await app.inject({ url, headers: { accept: 'text/html', ...headers } })).body;
  return { ...s, app, ler, publicar: (mudancas) => assert.equal(s.painel.pagina.publicar({ base: s.painel.pagina.noAr().versao, mudancas }).erros, undefined) };
}
const link = (html, resto) => new RegExp(`<link rel="${resto}" href="([^"]*)">`).exec(html)?.[1];

test('cada idioma tem as duas páginas inteiras no HTML', async () => {
  const { ler } = await subir();
  for (const idioma of IDIOMAS) {
    const { t } = montarConteudo({}, idioma), inicio = await ler(ENDERECOS[idioma] || '/'), aviso = await ler(`${ENDERECOS[idioma]}/privacidade`);
    for (const html of [inicio, aviso]) {
      assert.ok(html.includes(`<html lang="${t.htmlLang}" data-idioma="${idioma}"`), idioma);
      assert.doesNotMatch(html, /undefined|\[object|\{servico\}|\{dias\}/);
      assert.deepEqual(html.match(/<[a-z0-9]+[^>]* data-(?:i18n|janela|bloco)="[^"]*"[^>]*><\//g), null, 'nada marcado ficou vazio');
      assert.deepEqual(html.match(/<[a-z0-9]+(?=[^>]* data-i18n-rotulo=)(?![^>]* aria-label=)[^>]*>/g), null);
    }
    const doPortfolio = [`${t.saudacao} João Pedro${t.ponto}`, t.tagline, t.contatoTexto, ...t.sobre, ...t.stack, ...t.projetos.flatMap((p) => [p.titulo, p.descricao, ...p.tags]), 'href="https://github.com/jpedro-fsgs"'];
    for (const texto of doPortfolio) assert.ok(inicio.includes(texto.startsWith('href') ? texto : escapar(texto)), `${idioma}: ${texto}`);
    for (const parte of Object.values(t.privacidade).filter((p) => p.texto)) {
      for (const texto of [parte.titulo, ...parte.texto.filter((p) => !p.includes('{'))]) assert.ok(aviso.includes(escapar(texto)), `${idioma}: ${texto}`);
    }
    assert.deepEqual([...inicio.matchAll(/<span class="alv-tag">([^<]*)<\/span>/g)].map(([, nome]) => nome), [...t.projetos.flatMap((p) => p.tags), ...t.stack].map(escapar));
    assert.ok(inicio.includes(`<meta name="description" content="${escapar(t.descricaoPagina)}">`));
    assert.ok(inicio.includes(`<meta property="og:description" content="${escapar(idioma === 'pt' ? PAGINA.previaDescricao : t.descricaoPagina)}">`));
    assert.ok(aviso.includes(`<title>${escapar(t.privacidade.titulo)} · joão pedro gonçalves.</title>`));
  }
});

test('o idioma é o de ?lang=, o do endereço ou o do navegador, nesta ordem', () => {
  const de = (url, aceita) => idiomaDoPedido({ url, headers: aceita === undefined ? {} : { 'accept-language': aceita } });
  for (const [url, aceita, idioma, negociado] of [
    ['/', undefined, 'pt', true], ['/', '', 'pt', true], ['/', '*', 'pt', true], // um robô
    ['/', 'pt-BR,pt;q=0.9,en;q=0.8', 'pt', true], ['/', 'fr-FR, es-MX;q=0.5, en;q=0.9', 'en', true], ['/', 'zh-TW', 'zh-Hans', true], ['/', 'fr', 'en', true], ['/', 'pt;q=0, es', 'es', true], ['/', 'fr, pt;q=0', 'en', true],
    ['/en', 'pt-BR', 'en', false], ['/es/privacidade?x=1', 'pt-BR', 'es', false], ['/zh/', undefined, 'zh-Hans', false], ['/energia', 'es', 'es', true],
    ['/?lang=es', 'pt-BR', 'es', false], ['/en?lang=pt', undefined, 'pt', false], ['/?lang=zz', 'pt', 'en', false],
  ]) assert.deepEqual([de(url, aceita).idioma, de(url, aceita).negociado], [idioma, negociado], `${url} ${aceita}`);
});

test('na raiz, a resposta muda com o navegador, e o cache fica sabendo', async () => {
  const { app } = await subir();
  const pedir = (url, aceita, etag) => app.inject({ url, headers: { 'accept-language': aceita, ...(etag && { 'if-none-match': etag }) } });
  const pt = await pedir('/', 'pt-BR'), en = await pedir('/', 'en-US');
  assert.match(pt.headers.vary, /accept-language/i);
  assert.notEqual(pt.headers.etag, en.headers.etag);
  assert.equal((await pedir('/', 'en-US', pt.headers.etag)).statusCode, 200, 'quem troca de idioma não fica com a página velha');
  assert.equal((await pedir('/', 'en-US', en.headers.etag)).statusCode, 304);
  assert.doesNotMatch((await pedir('/en', 'pt-BR')).headers.vary ?? '', /accept-language/i);
});

test('quem entra por /en continua em /en', async () => {
  const { ler } = await subir(), links = (html) => [...html.matchAll(/<a [^>]*href="(\/[^"]*)"/g)].map(([, href]) => href);
  assert.deepEqual([...new Set(links(await ler('/en')))], ['/en/privacidade']);
  assert.deepEqual(links(await ler('/en/privacidade')), ['/en', '/en', '/en#sistema', '/en#que-haja', '/en#projetos', '/en#sobre', '/en#contato', '/en/privacidade']);
  assert.deepEqual(links(await ler('/privacidade', { 'accept-language': 'en' })).slice(0, 3), ['/', '/', '/#sistema'], 'na raiz, os links são os de sempre');
});

test('cada página diz o seu endereço e o das outras línguas', async () => {
  const { ler } = await subir();
  for (const [pagina, raiz] of [['', '/'], ['/privacidade', '/privacidade']]) {
    for (const idioma of IDIOMAS) {
      const html = await ler(ENDERECOS[idioma] + pagina || '/');
      assert.equal(link(html, 'canonical'), SITE + (idioma === 'pt' ? raiz : ENDERECOS[idioma] + pagina));
      assert.ok(html.includes(`<meta property="og:url" content="${link(html, 'canonical')}">`));
      const outras = Object.fromEntries([...html.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(([, lingua, href]) => [lingua, href]));
      assert.deepEqual(outras, { pt: SITE + raiz, en: `${SITE}/en${pagina}`, es: `${SITE}/es${pagina}`, 'zh-Hans': `${SITE}/zh${pagina}`, 'x-default': SITE + raiz });
    }
  }
  assert.equal(link(await ler('/?lang=es'), 'canonical'), `${SITE}/es`);
  assert.equal(link(await ler('/', { 'accept-language': 'en' }), 'canonical'), `${SITE}/en`, 'em inglês na raiz é a mesma página de /en');
});

test('mapa do site e robots.txt, com o endereço completo ou sem ele', async () => {
  const { app, ler } = await subir(), mapa = await app.inject('/sitemap.xml');
  assert.match(mapa.headers['content-type'], /xml/);
  const enderecos = [...mapa.body.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
  assert.deepEqual(enderecos, ['/', '/en', '/es', '/zh', '/privacidade', '/en/privacidade', '/es/privacidade', '/zh/privacidade'].map((c) => SITE + c));
  for (const url of enderecos) assert.equal(link(await ler(url.slice(SITE.length)), 'canonical'), url, 'cada uma existe e se reconhece');
  assert.equal((await app.inject('/robots.txt')).body, `User-agent: *\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);

  const sem = await subir('');
  assert.equal((await sem.app.inject('/sitemap.xml')).statusCode, 404);
  assert.equal((await sem.app.inject('/robots.txt')).body, 'User-agent: *\nDisallow: /api/\n');
  assert.doesNotMatch(await sem.ler('/en'), /canonical|hreflang/);
});

test('o que o dono publica está no HTML na hora, no idioma certo, e o que ele esconde não', async () => {
  const { ler, publicar } = await subir(), lista = projetosOriginais(), nos4 = (v) => Object.fromEntries(IDIOMAS.map((i) => [i, v(i)]));
  await ler('/en'); // já estava pronta
  lista[0].descricao.en = 'New <b>words</b> & "quotes" $&'; lista[1].visivel = false; lista[1].titulo = nos4(() => 'Segredo');
  const partes = [{ slug: 'nova', visivel: true, titulo: nos4((i) => `Nova ${i}`), texto: nos4((i) => [`Texto ${i}`]) }, { slug: 'oculta', visivel: false, titulo: nos4(() => 'Segredo'), texto: nos4(() => ['Segredo']) }, { slug: 'ip', visivel: false }];
  publicar({ projetos: lista, 'privacidade.partes': partes, 'contato.email': 'a@exemplo.com' });
  const en = await ler('/en'), aviso = await ler('/es/privacidade');
  assert.ok(en.includes('<p class="alv-card__descricao">New &lt;b&gt;words&lt;/b&gt; &amp; &quot;quotes&quot; $&amp;</p>'));
  assert.ok(en.includes('href="mailto:a@exemplo.com"'));
  assert.ok(aviso.includes('Nova es') && aviso.includes('<p>Texto es</p>'));
  assert.doesNotMatch(aviso, /id="ip"/);
  assert.doesNotMatch(en + aviso, /Segredo/);
});

test('trocar o LLM muda o que o aviso diz a quem não roda JavaScript', async () => {
  const s = await subir(), t = textos('pt').privacidade;
  const conexao = { ...s.llm.provedor().conexao, servico: 'openai', protocolo: 'chat', endereco: SERVICOS.openai.enderecos.chat, modelo: 'm', chave: 'k' };
  assert.doesNotMatch(await s.ler('/privacidade'), /Quem lê hoje: OpenAI/);
  s.llm.usar(conexao);
  const depois = await s.ler('/privacidade');
  assert.ok(depois.includes('Quem lê hoje: OpenAI.') && depois.includes(escapar(t.escrita.deFora)));
  assert.match(await s.ler('/privacidade'), /id="atualizada"[^>]*>Atualizado em \d+ de /);
});

test('a el do servidor escreve o mesmo que a do navegador', () => {
  assert.equal(el('a', { class: 'x"y', href: null, hidden: true, oculto: false, text: '<i>' }, null, false, el('b', { text: 0 }), 'fim & "tal"').html, '<a class="x&quot;y" hidden="">&lt;i&gt;<b>0</b>fim &amp; &quot;tal&quot;</a>');
});
