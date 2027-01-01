import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarApp } from '../app.js';
import { abrirBanco } from '../banco.js';
import { ErroDeConfig, lerConfig } from '../config.js';
import { ErroLLM } from '../llm/cliente.js';
import { montar, provedorFalso } from './apoio.js';

const pasta = mkdtempSync(join(tmpdir(), 'portal-'));
test.after(() => rmSync(pasta, { recursive: true, force: true }));

async function subir(opcoes = {}) {
  const s = montar(opcoes);
  const app = await criarApp({ ...s, dist: opcoes.dist });
  const post = (url, payload, extra = {}) => app.inject({ method: 'POST', url: `/api${url}`, payload, ...extra });
  return { ...s, app, post };
}

// ── API ─────────────────────────────────────────────────────────────────
test('contrato: normalizar → gerar → universo', async () => {
  const { app, post } = await subir();
  const n = await post('/normalizar', { texto: 'uma melancia', idioma: 'pt' });
  assert.equal(n.statusCode, 200);
  assert.deepEqual(Object.keys(n.json()).sort(), ['pedido', 'rotulos', 'status']);
  const g = await post('/gerar', { pedido: n.json().pedido });
  assert.deepEqual(Object.keys(g.json()).sort(), ['conceito', 'criadoEm', 'geometria', 'id', 'rotulos']);
  const u = await app.inject('/api/universo');
  assert.deepEqual(u.json(), [g.json()]);
  assert.equal((await app.inject({ url: '/api/universo', headers: { 'if-none-match': u.headers.etag } })).statusCode, 304);
});

test('gerar só aceita pedido emitido por normalizar', async () => {
  const { post, provedor } = await subir();
  assert.equal((await post('/gerar', { pedido: 'A'.repeat(22) })).statusCode, 404);
  for (const corpo of [{ conceito: 'bomba', rotulo: 'x' }, { pedido: '../../etc' }, {}]) assert.equal((await post('/gerar', corpo)).statusCode, 400);
  assert.equal(provedor.chamadas.gerar.length, 0);
});

test('recusa corpo malformado sem chegar ao LLM', async () => {
  const { app, post, provedor } = await subir();
  const ruins = [{}, { texto: '', idioma: 'pt' }, { texto: 'x', idioma: 'fr' }, { texto: 'x'.repeat(201), idioma: 'pt' }, { texto: { $ne: 1 }, idioma: 'pt' }];
  for (const corpo of ruins) assert.equal((await post('/normalizar', corpo)).statusCode, 400, JSON.stringify(corpo));
  assert.equal((await post('/normalizar', { texto: 'x', idioma: 'pt', enchimento: 'y'.repeat(4000) })).statusCode, 413);
  assert.equal((await app.inject({ method: 'POST', url: '/api/normalizar', payload: 'texto=x', headers: { 'content-type': 'application/x-www-form-urlencoded' } })).statusCode, 415);
  assert.equal((await app.inject('/api/nada')).statusCode, 404);
  assert.equal(provedor.chamadas.normalizar.length, 0);
});

test('falha do LLM vira 502 sem vazar detalhe', async () => {
  const provedor = provedorFalso(); provedor.normalizar = async () => { throw new ErroLLM('HTTP 401: chave sk-secreta inválida', { status: 401 }); };
  const { post } = await subir({ provedor });
  const r = await post('/normalizar', { texto: 'x1', idioma: 'pt' });
  assert.equal(r.statusCode, 502);
  assert.deepEqual(r.json(), { erro: 'sem_resposta' });
});

test('X-Forwarded-For só vale quando o proxy é confiável', async () => {
  const pedir = (post, ip, texto) => post('/normalizar', { texto, idioma: 'pt' }, { headers: { 'x-forwarded-for': ip } }).then((r) => r.json().status);
  const direto = await subir({ env: { CRIACOES_POR_HORA: '1' } });
  assert.deepEqual([await pedir(direto.post, '1.1.1.1', 'a1'), await pedir(direto.post, '2.2.2.2', 'b2')], ['ok', 'limite_ip']);
  const atras = await subir({ env: { CRIACOES_POR_HORA: '1', CONFIAR_PROXY: 'loopback,uniquelocal' } });
  assert.deepEqual([await pedir(atras.post, '1.1.1.1', 'a1'), await pedir(atras.post, '2.2.2.2', 'b2')], ['ok', 'ok']);
  assert.deepEqual(await pedir(atras.post, '9.9.9.9, 1.1.1.1', 'c3'), 'limite_ip', 'um IP forjado antes do salto confiável não engana');
});

test('HTTPS obrigatório só para quem veio por HTTPS, e só quando quem diz isso é o proxy', async () => {
  const pedir = async (env, proto) => (await (await subir({ env })).app.inject({ url: '/api/saude', headers: { 'x-forwarded-proto': proto } })).headers['strict-transport-security'];
  const atras = { CONFIAR_PROXY: 'loopback,uniquelocal' };
  assert.equal(await pedir(atras, 'https'), 'max-age=31536000');
  assert.equal(await pedir(atras, 'http'), undefined);
  assert.equal(await pedir({}, 'https'), undefined, 'sem proxy de confiança, o cabeçalho não vale');
});

test('site e API na mesma origem, com cabeçalhos de segurança e cache', async () => {
  const dist = join(pasta, 'dist'); mkdirSync(join(dist, 'assets'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), '<!doctype html><html lang="pt-BR" data-pagina="portfolio"></html>'); writeFileSync(join(dist, 'assets', 'a-123.js'), '1'); writeFileSync(join(pasta, 'fora.txt'), 'segredo');
  const { app } = await subir({ dist });
  const inicio = await app.inject('/');
  assert.equal(inicio.statusCode, 200);
  assert.match(inicio.headers['content-security-policy'], /default-src 'none'/);
  assert.equal(inicio.headers['x-content-type-options'], 'nosniff');
  assert.equal(inicio.headers['access-control-allow-origin'], undefined);
  assert.equal(inicio.headers['cache-control'], 'no-cache');
  assert.match((await app.inject('/assets/a-123.js')).headers['cache-control'], /immutable/);
  for (const url of ['/../fora.txt', '/%2e%2e/fora.txt', '/assets/..%2f..%2ffora.txt']) assert.notEqual((await app.inject(url)).body, 'segredo');
  // endereço errado: quem navega recebe a página (com 404); a API e os arquivos que faltam, não
  const navegar = (url) => app.inject({ url, headers: { accept: 'text/html,application/xhtml+xml' } });
  const errado = await navegar('/nao/existe?x=1');
  assert.deepEqual([errado.statusCode, errado.body, errado.headers['cache-control']], [404, inicio.body, 'no-cache']);
  assert.match(errado.headers['content-security-policy'], /default-src 'none'/);
  assert.deepEqual((await navegar('/api/nada')).json(), { erro: 'nao_encontrado' });
  assert.deepEqual((await app.inject('/assets/sumiu.js')).json(), { erro: 'nao_encontrado' });
});

// ── banco ───────────────────────────────────────────────────────────────
test('o banco sobrevive a reiniciar o servidor', async () => {
  const caminho = join(pasta, 'sub', 'portal.db');
  const a = montar({ banco: abrirBanco(caminho) });
  const { objeto } = await a.criar('melancia');
  const segredo = a.banco.segredo; a.banco.fechar();
  const b = montar({ banco: abrirBanco(caminho) });
  assert.equal(b.banco.segredo, segredo);
  assert.deepEqual(b.vivos(), [objeto]);
  assert.equal((await b.criar('melancia')).status, 'cache');
  assert.equal(b.provedor.chamadas.normalizar.length, 0);
  b.banco.fechar();
});

test('vetores voltam iguais do banco e só se comparam com os do mesmo modelo', () => {
  const banco = abrirBanco(':memory:'), prazo = { agora: 1, vidaMs: 10, maxObjetos: 5 };
  banco.salvarModelo({ conceito: 'sofa', rotulos: {}, geometria: { partes: [] }, vetor: Float32Array.from([0.6, 0.8]), vetorModelo: 'm1', origem: 't' }, prazo);
  assert.ok(Math.abs(banco.modeloParecido(Float32Array.from([0.6, 0.8]), 'm1', 0.9).cosseno - 1) < 1e-6);
  assert.equal(banco.modeloParecido(Float32Array.from([0.6, 0.8]), 'm2', 0.9), null);
  assert.equal(banco.modeloParecido(Float32Array.from([0.8, -0.6]), 'm1', 0.9), null);
});

test('moderação: bloquear tira de órbita e recusa, mesmo feito por outro processo', async () => {
  const caminho = join(pasta, 'moderar.db');
  const s = montar({ banco: abrirBanco(caminho), env: { CRIACOES_POR_HORA: '9' } }), dono = abrirBanco(caminho);
  await s.criar('melancia'); await s.criar('foguete');
  assert.equal(s.vivos().length, 2);
  dono.bloquear('melancia', 1);
  assert.deepEqual(s.vivos().map((o) => o.conceito), ['foguete']);
  assert.deepEqual(await s.criar('melancia'), { status: 'obsceno' });
  dono.bloquear('fulano', 1); // antes de alguém pedir
  assert.deepEqual(await s.criar('fulano'), { status: 'obsceno' });
  assert.deepEqual([dono.liberar('melancia'), dono.liberar('fulano'), dono.liberar('nada')], [true, true, false]);
  assert.equal((await s.criar('melancia')).status, 'cache');
  assert.equal((await s.criar('fulano')).status, 'ok');
  assert.deepEqual([dono.apagar('foguete'), dono.apagar('foguete')], [true, false]);
  assert.equal((await s.criar('foguete')).status, 'ok', 'apagado: gera de novo');
  dono.fechar(); s.banco.fechar();
});

// ── configuração ────────────────────────────────────────────────────────
test('configuração: padrões da nota do produto', () => {
  const c = lerConfig({ LLM_API_KEY: 'k' });
  assert.deepEqual([c.provedor, c.llm.modelo, c.llm.vetorModelo, c.llm.endereco], ['openai', 'gpt-6-luna', 'text-embedding-3-small', 'https://api.openai.com/v1']);
  assert.deepEqual(c.llm.precos, { entrada: 0.125, saida: 0.5, vetor: 0.02 });
  assert.deepEqual(c.limites, { criacoesPorHora: 3, desejosPorHora: 30, tetoDiarioUsd: 2, objetosPorPessoa: 5, maxObjetos: 100, vidaMs: 7 * 24 * 3600 * 1000 });
});

test('configuração: falha cedo no que daria problema depois', () => {
  assert.throws(() => lerConfig({ PROVEDOR: 'constructor', LLM_API_KEY: 'k' }), ErroDeConfig);
  assert.throws(() => lerConfig({ PROVEDOR: 'mistral', LLM_API_KEY: 'k' }), /LLM_MODELO/, 'sem modelo padrão');
  assert.throws(() => lerConfig({ LLM_API_KEY: 'k', LLM_BASE_URL: 'exemplo.com/v1' }), /LLM_BASE_URL/);
  assert.throws(() => lerConfig({ LLM_API_KEY: 'k', LLM_MODELO: 'modelo-novo' }), /PRECO_ENTRADA/);
  assert.throws(() => lerConfig({ LLM_API_KEY: 'k', TETO_DIARIO_USD: 'dois' }), /TETO_DIARIO_USD/);
  assert.throws(() => lerConfig({ LLM_API_KEY: 'k', PORTA: '99999' }), /PORTA/);
  for (const v of ['true', '1']) assert.throws(() => lerConfig({ LLM_API_KEY: 'k', CONFIAR_PROXY: v }), /CONFIAR_PROXY/);
  assert.equal(lerConfig({ LLM_API_KEY: 'k', LLM_MODELO: 'modelo-novo', PRECO_ENTRADA: '1', PRECO_SAIDA: '2' }).llm.precos.saida, 2);
  const dev = lerConfig({});
  assert.equal(dev.provedor, 'simulado'); assert.match(dev.aviso, /simulado/); assert.equal(dev.banco, 'dados/simulado.db');
  const semChave = lerConfig({ NODE_ENV: 'production' }); // sobe assim mesmo: o dono pode escolher o LLM no painel
  assert.equal(semChave.provedor, 'nenhum'); assert.match(semChave.aviso, /painel/); assert.equal(semChave.banco, 'dados/portal.db');
  const local = lerConfig({ PROVEDOR: 'ollama', LLM_MODELO: 'qwen3', PRECO_ENTRADA: '0', PRECO_SAIDA: '0' });
  assert.deepEqual([local.provedor, local.llm.chave, local.llm.vetorModelo, local.aviso], ['ollama', '', null, null], 'no computador do dono não há chave');
});
