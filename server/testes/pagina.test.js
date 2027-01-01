// O que o dono publica na página: o que pode mudar, como é conferido e como chega ao visitante.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { CHAVES, conferir, GRUPOS, igual, LISTAS, original } from '../../src/app/catalogo.js';
import { IDENTIDADE, PAGINA } from '../../src/app/config.js';
import { montarConteudo, projetosOriginais } from '../../src/app/conteudo.js';
import { IDIOMAS, textos } from '../../src/app/i18n.js';
import { criarApp } from '../app.js';
import { montar } from './apoio.js';

const HTML = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const dist = mkdtempSync(join(tmpdir(), 'portal-pagina-'));
writeFileSync(join(dist, 'index.html'), HTML);
writeFileSync(join(dist, 'admin.html'), readFileSync(new URL('../../admin.html', import.meta.url)));
test.after(() => rmSync(dist, { recursive: true, force: true }));

/** O servidor com o site e o painel, e um jeito de publicar por cima do que está no ar. */
async function subir() {
  const s = montar(), app = await criarApp({ ...s, dist, comPainel: true });
  const put = async (payload) => { const r = await app.inject({ method: 'PUT', url: '/api/admin/pagina', payload }); return [r.statusCode, r.json()]; };
  const publicar = (mudancas, base = s.painel.pagina.noAr().versao) => put({ base, mudancas });
  const html = async (headers = {}) => app.inject({ url: '/', headers: { accept: 'text/html', ...headers } });
  /** O conteúdo, como o site o lê do <meta>. */
  const noSite = async () => { const m = /<meta name="sp:mudancas" content="([^"]*)">/.exec((await html()).body); return m ? JSON.parse(m[1].replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')) : {}; };
  return { ...s, app, put, publicar, html, noSite };
}
const projetos = (mudar) => { const lista = projetosOriginais(); mudar(lista); return lista; };

// ── o que pode mudar ────────────────────────────────────────────────────
test('todo texto do site está no painel, menos os que são fixos de propósito', () => {
  const caminhos = (v, p) => (typeof v !== 'object' || CHAVES.has(`${p}.pt`) ? [p] : Object.keys(v).flatMap((k) => caminhos(v[k], p ? `${p}.${k}` : k)));
  const fora = caminhos(textos('pt'), '').filter((c) => !CHAVES.has(`${c}.pt`) && !c.startsWith('projetos.'));
  assert.deepEqual([...new Set(fora.map((c) => c.split('.')[0]))].sort(), ['graos', 'htmlLang', 'ovelha', 'ponto', 'quarto', 'tabua']);
});

test('o que está no código cabe nos limites do painel, e voltar a ele não muda uma letra', () => {
  for (const [chave, { idioma }] of CHAVES) {
    assert.deepEqual(conferir(chave, original(chave)), { valor: original(chave) }, chave);
    assert.deepEqual(montarConteudo({ [chave]: original(chave) }, idioma ?? 'pt'), montarConteudo({}, idioma ?? 'pt'), `${chave}: o original de outro lugar`);
  }
  const ids = GRUPOS.flatMap((g) => g.secoes).flatMap((s) => s.campos).map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, 'cada campo aparece uma vez só');
});

test('título e prévia de link são os mesmos no código e no HTML que os robôs leem', () => {
  const { t, pagina } = montarConteudo({}, 'pt');
  assert.ok(HTML.includes(`<title>${pagina.titulo}</title>`));
  assert.ok(HTML.includes(`<meta property="og:title" content="${pagina.previaTitulo}">`));
  assert.ok(HTML.includes(`<meta property="og:description" content="${PAGINA.previaDescricao}">`));
  assert.ok(HTML.includes(`<meta name="description" content="${t.descricaoPagina}">`));
});

test('cada campo é limpo e conferido', () => {
  const certo = (chave, bruto, valor) => assert.deepEqual(conferir(chave, bruto), { valor }, `${chave}: ${JSON.stringify(bruto)}`);
  const errado = (chave, bruto, mensagem) => assert.match(conferir(chave, bruto).erros?.[''] ?? 'passou', mensagem, `${chave}: ${JSON.stringify(bruto)}`);
  certo('tagline.pt', '  duas\n linhas\u0007 viram   uma ', 'duas linhas viram uma');
  errado('tagline.pt', '   ', /Falta escrever/);
  errado('tagline.pt', { toString: 'x' }, /Falta escrever/);
  errado('saudacao.pt', 'x'.repeat(21), /tire 1 letra\./);
  certo('saudacao.pt', '👩‍🚀'.repeat(6), '👩‍🚀'.repeat(6)); // 18 caracteres, mesmo ocupando 30 no JavaScript
  certo('stack.pt', [' Python ', '', 'Python', 'Rust'], ['Python', 'Rust']);
  errado('stack.pt', Array.from({ length: 21 }, (_, i) => `t${i}`), /até 20 etiquetas: tire 1/);
  errado('sobre.pt', ['x'.repeat(401)], /“x{24}…” não cabe/);
  errado('sobre.pt', 'texto solto', /Falta escrever/);
  certo('recepcao.volta.pt', [' Voltou:  {objeto}. ', '', 'Visita {n}.', 'Visita {n}.'], ['Voltou: {objeto}.', 'Visita {n}.']);
  errado('recepcao.volta.pt', ['Voltou: {objeto}.'], /ao menos uma sem \{objeto\}/);
  for (const f of ['{N} visitas', 'Oi, {nome}', 'Oi, {', 'Oi}', '{{n}}']) errado('recepcao.volta.pt', [f], /só \{n\} e \{objeto\}/);
  errado('nada.pt', 'x', /não existe/);
  errado('graos.pt', 'x', /não existe/);

  certo('contato.email', ' mailto:voce@exemplo.com ', 'voce@exemplo.com');
  certo('contato.email', '', '');
  for (const e of ['voce', 'a@b', 'a@b.c, d@e.f', 'a@b.c?subject=x', 'a b@c.de']) errado('contato.email', e, /um e-mail só/);
  certo('contato.github', 'github.com/fulano', 'https://github.com/fulano');
  certo('contato.linkedin', 'https://www.linkedin.com/in/fulano/', 'https://www.linkedin.com/in/fulano/');
  certo('contato.linkedin', '', '');
  for (const l of ['https://github.com.exemplo.com/x', 'https://exemplo.com/github.com', 'exemplo.com']) errado('contato.github', l, /precisa ser de lá/);
  for (const l of ['javascript:alert(1)', 'http://github.com/x', 'data:text/html,x', 'https://a:b@github.com/x', 'https://', 'github', `github.com/${'x'.repeat(200)}`]) errado('contato.github', l, /comece com https/);
});

test('projetos: cada erro diz onde está, e ao menos um fica à mostra', () => {
  const erros = (lista) => conferir('projetos', lista).erros;
  assert.deepEqual(erros(projetos((l) => { l[0].titulo.en = ''; l[1].link = 'javascript:x'; l[2].tags['zh-Hans'] = ['1', '2', '3', '4', '5', '6', '7']; l[3].slug = 'Nexo Lab'; })), {
    '0.titulo.en': 'Falta escrever.', '1.link': 'Escreva um endereço que comece com https://.',
    '2.tags.zh-Hans': 'Cabem até 6 etiquetas: tire 1.', '3.slug': 'Use só letras minúsculas sem acento, números e traços.',
  });
  assert.deepEqual(erros(projetos((l) => { l[1].slug = l[0].slug; })), { '1.slug': 'Outro projeto já usa este nome.' });
  assert.match(erros(projetos((l) => l.forEach((p) => { p.visivel = false; })))[''], /ao menos um projeto/);
  for (const ruim of [[], null, 'x']) assert.match(erros(ruim)[''], /ao menos um projeto/);
  assert.match(erros(Array(13).fill(projetosOriginais()[0]))[''], /até 12/);
  const vazio = Object.keys(erros([null])); // um item vazio não derruba o servidor
  assert.deepEqual([vazio.length, vazio[0], vazio.at(-1)], [13, '0.titulo.pt', '0.slug'], 'os erros vêm na ordem do formulário');
  assert.deepEqual(conferir('projetos', projetos((l) => { l[0].extra = '<script>'; })).valor, projetosOriginais(), 'o que não é campo cai fora');
});

test('cada idioma mostra só as mudanças dele, e os textos do código não mudam', () => {
  const lista = projetos((l) => { l.reverse(); l[0].visivel = false; l[1].titulo.en = 'New'; });
  const mudancas = { 'tagline.en': 'New tagline', 'nav.0.en': 'home', 'captcha.sonho.opcoes.1.en': 'Maybe', 'propaganda.meta.en': 'Ask me', 'stack.en': ['Rust'], 'contato.email': 'a@b.co', 'tagline.pt': null, 'sumiu.en': 'x', 'nav.99.en': 'x', projetos: lista };
  const en = montarConteudo(mudancas, 'en'), pt = montarConteudo(mudancas, 'pt');
  assert.deepEqual([en.t.tagline, en.t.nav[0], en.t.captcha.sonho.opcoes[1], en.t.propaganda.meta, en.t.stack], ['New tagline', 'home', 'Maybe', 'Ask me', ['Rust']]);
  assert.deepEqual([en.t.nav.length, 'sumiu' in en.t], [5, false]);
  assert.deepEqual(en.projetos.map((p) => p.titulo), ['New', textos('en').projetos[1].titulo, textos('en').projetos[0].titulo]);
  assert.equal(en.contato.email, 'a@b.co');
  assert.deepEqual(pt.t, montarConteudo({}, 'pt').t);
  assert.equal(textos('en').nav[0], 'system');
  for (const idioma of IDIOMAS) assert.deepEqual(montarConteudo({}, idioma).projetos.map(({ link, ...p }) => p), textos(idioma).projetos, idioma);
});

// ── publicar ────────────────────────────────────────────────────────────
test('o painel abre em /admin com as travas do site, fora dos buscadores, e nada dele fica no cache', async () => {
  const { app } = await subir();
  for (const url of ['/admin', '/admin/']) {
    const { statusCode, headers, body } = await app.inject(url);
    assert.deepEqual([statusCode, headers['cache-control']], [200, 'no-cache'], url);
    assert.match(headers['content-security-policy'], /default-src 'none'.*frame-ancestors 'none'/);
    assert.match(body, /<meta name="robots" content="noindex/);
  }
  assert.equal((await app.inject('/api/admin/pagina')).headers['cache-control'], 'no-store');
});

test('na porta pública, o painel não abre por nenhum endereço', async () => {
  const s = montar(), app = await criarApp({ ...s, dist });
  for (const url of ['/admin', '/admin/', '/admin.html', '/%61dmin.html', '/admin%2ehtml', '//admin.html', '/./admin.html', '/x/../admin.html', '/x/%2e%2e/admin.html', '/ADMIN.html']) {
    const r = await app.inject({ url, headers: { accept: 'text/html' } });
    assert.ok(r.statusCode >= 400 && !r.body.includes('class="painel"'), `${url}: ${r.statusCode}`);
  }
});

test('trocar o nome muda a saudação, a assinatura, a barra, os comandos e os textos que citam o dono, nas duas páginas', async () => {
  const s = montar(), site = mkdtempSync(join(tmpdir(), 'portal-nome-'));
  for (const pagina of ['index.html', 'privacidade.html']) writeFileSync(join(site, pagina), readFileSync(new URL(`../../${pagina}`, import.meta.url)));
  test.after(() => rmSync(site, { recursive: true, force: true }));
  const app = await criarApp({ ...s, dist: site }), ler = async (url) => (await app.inject(url)).body;
  const visivel = (html) => html.replace(/<meta name="sp:mudancas"[^>]*>/, '');
  assert.match(await ler('/'), /Oi, sou João Pedro\./);
  assert.equal(s.painel.pagina.publicar({ base: 0, mudancas: { 'identidade.nome': 'Zoé', 'identidade.completo': 'Zoé $& Ávila', 'identidade.curto': 'zé', 'pagina.previaImagem': 'https://exemplo.com/zoe.png' } }).versao, 1);
  for (const [url, saudacao] of [['/', 'Oi, sou Zoé.'], ['/en', 'Zoé.'], ['/es', 'Zoé.'], ['/zh', 'Zoé。'], ['/privacidade', null], ['/en/privacidade', null], ['/es/privacidade', null], ['/zh/privacidade', null]]) {
    const html = visivel(await ler(url));
    assert.doesNotMatch(html, /joão|gonçalves|\bjp\b(?!-)|\{nome\}|\{assinatura\}/i, url);
    for (const texto of [saudacao, 'zoé $&amp; ávila<span class="alv-ponto">.</span>', '[zé]', 'zé@nave', 'Zoé $&amp; Ávila']) if (texto) assert.ok(html.includes(texto), `${url}: ${texto}`);
  }
  const inicio = visivel(await ler('/')), aviso = visivel(await ler('/privacidade'));
  assert.ok(inicio.includes('<title>zoé $&amp; ávila. · Singularity Portal</title>') && inicio.includes('zé@singularidade'));
  assert.ok(aviso.includes('· zoé $&amp; ávila.</title>'));
  assert.ok(inicio.includes('<meta property="og:image" content="https://exemplo.com/zoe.png">') && !inicio.includes('og:image:width'));
});

test('uma marca do nome escrita errada não vai para o site', () => {
  for (const chave of ['descricaoPagina.pt', 'pagina.titulo', 'pagina.previaTitulo']) {
    assert.match(conferir(chave, 'Site de {nom}').erros[''], /\{nome\} e \{assinatura\}/, chave);
    assert.deepEqual(conferir(chave, 'Site de {nome}, {assinatura}'), { valor: 'Site de {nome}, {assinatura}' });
  }
  assert.ok(conferir('privacidade.direitos.texto.pt', ['Sou {eu}.']).erros);
  assert.equal(IDENTIDADE.completo.startsWith(IDENTIDADE.nome), true);
});

test('publicar muda o site na hora, no HTML que os robôs leem e no que o site mostra', async () => {
  const { app, publicar, html, noSite } = await subir(), antes = await html();
  assert.ok(antes.body.includes(textos('pt').tagline) && !antes.body.includes('sp:mudancas'), 'sem mudanças, os textos são os do código');
  assert.equal((await html({ 'if-none-match': antes.headers.etag })).statusCode, 304);

  const [codigo, r] = await publicar({ 'tagline.pt': ' Outra apresentação. ', 'descricaoPagina.pt': 'Outra descrição', 'descricaoPagina.en': 'Other', 'pagina.titulo': 'Outro título', 'pagina.previaTitulo': 'Outra prévia', 'pagina.previaDescricao': 'E outra' });
  assert.deepEqual([codigo, r.versao, r.mudancas['tagline.pt']], [200, 1, 'Outra apresentação.']);
  assert.deepEqual(await noSite(), r.mudancas);
  const depois = await html({ 'if-none-match': antes.headers.etag });
  assert.equal(depois.statusCode, 200);
  const errado = await app.inject({ url: '/nao-existe', headers: { accept: 'text/html' } });
  assert.deepEqual([errado.statusCode, errado.body], [404, depois.body], 'quem erra o endereço também cai na página de agora');
  for (const trecho of ['<title>Outro título</title>', '<meta name="description" content="Outra descrição">', '<meta property="og:title" content="Outra prévia">', '<meta property="og:description" content="E outra">', '>Outra apresentação.</p>']) assert.ok(depois.body.includes(trecho), trecho);
});

test('texto com cara de código chega ao site como texto', async () => {
  const { publicar, html, noSite } = await subir();
  const veneno = `"><script>alert(1)</script> & $& $' </title> '`;
  assert.equal((await publicar({ 'tagline.pt': veneno, 'pagina.titulo': veneno, 'pagina.previaTitulo': veneno }))[0], 200);
  const { body } = await html();
  assert.equal(body.match(/<script/g).length, HTML.match(/<script/g).length);
  assert.equal(body.match(/<\/title>/g).length, 1);
  assert.equal((await noSite())['tagline.pt'], veneno);
});

test('projeto escondido não vai nem no código da página', async () => {
  const { app, publicar, html, painel } = await subir();
  await publicar({ projetos: projetos((l) => { l[1].visivel = false; l[1].descricao.pt = 'Ainda é segredo'; }) });
  assert.ok(!(await html()).body.includes('segredo'));
  assert.ok(!(await app.inject('/api/mudancas')).body.includes('segredo'));
  assert.equal(painel.pagina.noAr().mudancas.projetos.length, 4, 'mas o dono ainda o vê no painel');
});

test('um erro só, e nada vai ao ar', async () => {
  const { publicar, noSite } = await subir();
  const [codigo, r] = await publicar({ 'tagline.pt': 'Certa', 'campo.en': '', 'contato.email': 'x', constructor: 'x' });
  assert.deepEqual([codigo, r.erro, Object.keys(r.erros).sort()], [422, 'nao_confere', ['campo.en', 'constructor', 'contato.email']]);
  assert.deepEqual(await noSite(), {});
});

test('a página inteira no limite, e em chinês, cabe num envio só', async () => {
  const { publicar } = await subir(), emTodos = (v) => Object.fromEntries(IDIOMAS.map((idioma) => [idioma, v]));
  const linha = ({ max, marcas = [] }, i) => `${marcas.join('')}${i}`.padEnd(max, '好'), cheio = (campo) => (campo.itens ? Array.from({ length: campo.itens }, (_, i) => linha(campo, i)) : linha(campo, ''));
  const doze = (chave) => Array.from({ length: 12 }, (_, i) => ({ slug: `novo${i}`, visivel: true, link: '', gesto: 'grade', ...Object.fromEntries(LISTAS[chave].escritos.map((campo) => [campo.nome, emTodos(cheio(campo))])) }));
  const escritos = [...CHAVES].filter(([, { campo }]) => !['email', 'link'].includes(campo.tipo));
  const [status, { erro, erros }] = await publicar(Object.fromEntries(escritos.map(([chave, { campo }]) => [chave, chave in LISTAS ? doze(chave) : cheio(campo)])));
  assert.deepEqual([status, erro, erros], [200, undefined, undefined]);
});

test('voltar ao original apaga a mudança, em vez de guardar uma cópia do código', async () => {
  const { publicar, noSite, html } = await subir();
  const { body: doCodigo } = await html();
  await publicar({ 'tagline.pt': 'Outra', 'rolar.pt': 'desça' });
  assert.notEqual((await html()).body, doCodigo);
  assert.deepEqual((await publicar({ 'tagline.pt': null, 'rolar.pt': textos('pt').rolar }))[1].mudancas, {});
  assert.deepEqual([await noSite(), (await html()).body], [{}, doCodigo]);
});

test('duas abas: a segunda não apaga o que a primeira publicou, e recebe a versão nova', async () => {
  const { publicar, noSite } = await subir();
  await publicar({ 'tagline.pt': 'da primeira' }, 0);
  const [codigo, r] = await publicar({ 'tagline.pt': 'da segunda' }, 0);
  assert.deepEqual([codigo, r.erro, r.versao, r.mudancas], [409, 'conflito', 1, { 'tagline.pt': 'da primeira' }]);
  assert.equal((await noSite())['tagline.pt'], 'da primeira');
});

test('o histórico guarda as 50 últimas versões, e publicar sem mudar nada não cria outra', async () => {
  const { publicar, painel, banco } = await subir();
  for (let i = 1; i <= 52; i++) await publicar({ 'tagline.pt': `versão ${i}` });
  assert.equal((await publicar({ 'tagline.pt': 'versão 52' }))[1].versao, 52);
  assert.equal((await publicar({}))[1].versao, 52);
  const versoes = painel.pagina.versoes();
  assert.deepEqual([versoes.length, versoes[0].versao, versoes.at(-1).versao, versoes.at(-1).mudancas], [50, 52, 3, { 'tagline.pt': 'versão 3' }]);
  assert.equal(banco.paginas(100).length, 50, 'e o banco não cresce sem fim');
});

test('mudança que uma versão nova do código não conhece mais fica de fora, sem derrubar o site', () => {
  const s = montar();
  s.banco.publicar({ 'tagline.pt': 'segue', 'botaoAntigo.pt': 'x', 'saudacao.pt': 'x'.repeat(500), projetos: [{ slug: 'velho' }] }, 1);
  assert.deepEqual(s.painel.pagina.publicas(), { 'tagline.pt': 'segue' });
  assert.ok(igual(montarConteudo(s.painel.pagina.publicas(), 'en').t, montarConteudo({}, 'en').t));
});
