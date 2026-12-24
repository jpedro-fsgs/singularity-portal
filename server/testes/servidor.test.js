import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarApp } from '../app.js';
import { abrirBanco } from '../banco.js';
import { ErroDeConfig, lerConfig } from '../config.js';
import { lerNormalizacao } from '../desejos.js';
import { ErroLLM, criarCliente, lerJson } from '../llm/cliente.js';
import { ASSUNTOS, FORMATO_NORMALIZAR } from '../llm/prompts.js';
import { criarProvedor } from '../llm/provedores.js';
import { montar, provedorFalso } from './apoio.js';

const pasta = mkdtempSync(join(tmpdir(), 'portal-'));
test.after(() => rmSync(pasta, { recursive: true, force: true }));

async function subir(opcoes = {}) {
  const s = montar(opcoes);
  const app = await criarApp({ config: s.config, desejos: s.desejos, vigia: s.vigia, dist: opcoes.dist });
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
  writeFileSync(join(dist, 'index.html'), '<!doctype html>'); writeFileSync(join(dist, 'assets', 'a-123.js'), '1'); writeFileSync(join(pasta, 'fora.txt'), 'segredo');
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
  assert.deepEqual([errado.statusCode, errado.body, errado.headers['cache-control']], [404, '<!doctype html>', 'no-cache']);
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
  assert.deepEqual([c.provedor, c.llm.modelo, c.llm.modeloEmbedding, c.llm.baseUrl], ['openai', 'gpt-6-luna', 'text-embedding-3-small', 'https://api.openai.com/v1']);
  assert.deepEqual(c.limites, { criacoesPorHora: 3, desejosPorHora: 30, tetoDiarioUsd: 2, maxObjetos: 100, vidaMs: 7 * 24 * 3600 * 1000 });
});

test('configuração: falha cedo no que daria problema depois', () => {
  assert.throws(() => lerConfig({ NODE_ENV: 'production' }), /LLM_API_KEY/);
  assert.throws(() => lerConfig({ PROVEDOR: 'constructor', LLM_API_KEY: 'k' }), ErroDeConfig);
  assert.throws(() => lerConfig({ LLM_API_KEY: 'k', LLM_MODELO: 'modelo-novo' }), /PRECO_ENTRADA/);
  assert.throws(() => lerConfig({ LLM_API_KEY: 'k', TETO_DIARIO_USD: 'dois' }), /TETO_DIARIO_USD/);
  assert.throws(() => lerConfig({ LLM_API_KEY: 'k', PORTA: '99999' }), /PORTA/);
  for (const v of ['true', '1']) assert.throws(() => lerConfig({ LLM_API_KEY: 'k', CONFIAR_PROXY: v }), /CONFIAR_PROXY/);
  assert.equal(lerConfig({ LLM_API_KEY: 'k', LLM_MODELO: 'modelo-novo', PRECO_ENTRADA: '1', PRECO_SAIDA: '2' }).llm.precos.saida, 2);
  const dev = lerConfig({});
  assert.equal(dev.provedor, 'simulado'); assert.match(dev.aviso, /simulado/); assert.equal(dev.banco, 'dados/simulado.db');
});

// ── cliente do LLM ──────────────────────────────────────────────────────
const CONFIG_LLM = { baseUrl: 'https://llm.exemplo/v1', chave: 'sk-teste', modelo: 'm', esforco: 'none', modeloEmbedding: 'e', userAgent: 'portal-api/1.0', cabecalhoSessao: 'x-sessao', precos: { entrada: 1, saida: 2, embedding: 0.5 } };
const resposta = (status, corpo, headers = {}) => new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status, headers });
const chat = (content, usage = { prompt_tokens: 1000, completion_tokens: 500 }) => ({ choices: [{ message: { content }, finish_reason: 'stop' }], usage });
function cliente(...fila) {
  const pedidos = [];
  const c = criarCliente(CONFIG_LLM, { fetch: async (url, o) => { pedidos.push({ url, headers: o.headers, corpo: JSON.parse(o.body) }); const r = fila.shift(); if (r instanceof Error) throw r; return r; } });
  return { pedidos, pedir: () => c.completarJson({ sistema: 's', usuario: 'u', maxTokens: 10, timeoutMs: 5000 }), vetores: (t) => c.vetores(t) };
}

test('cliente: monta o pedido e calcula o custo', async () => {
  const c = cliente(resposta(200, chat('```json\n{"a":1}\n```')));
  const r = await c.pedir();
  assert.deepEqual(r.json, { a: 1 });
  assert.ok(Math.abs(r.custo - 0.002) < 1e-12);
  assert.equal(c.pedidos[0].url, 'https://llm.exemplo/v1/chat/completions');
  assert.equal(c.pedidos[0].corpo.reasoning_effort, 'none');
  assert.equal(c.pedidos[0].headers.Authorization, 'Bearer sk-teste');
  assert.match(c.pedidos[0].headers['x-sessao'], /^ses_/);
  assert.equal((await cliente(resposta(200, chat('{}', { opencode: { list_cost: 0.0042 } }))).pedir()).custo, 0.0042);
});

test('cliente: repete em 5xx e 429, não em 4xx, e marca o que pode ter sido cobrado', async () => {
  const instavel = cliente(resposta(503, 'x'), resposta(200, chat('{"a":1}')));
  assert.deepEqual((await instavel.pedir()).json, { a: 1 }); assert.equal(instavel.pedidos.length, 2);
  const limitado = cliente(resposta(429, 'x', { 'retry-after': '0.01' }), resposta(200, chat('{"a":2}')));
  assert.deepEqual((await limitado.pedir()).json, { a: 2 });
  const recusado = cliente(resposta(401, 'não'));
  await assert.rejects(recusado.pedir(), (e) => e.status === 401 && !e.cobravel); assert.equal(recusado.pedidos.length, 1);
  await assert.rejects(cliente(new TypeError('rede'), new TypeError('rede')).pedir(), (e) => e.cobravel && !e.message.includes('sk-teste'));
  await assert.rejects(cliente(resposta(200, 'não é json')).pedir(), (e) => e.cobravel);
});

test('provedor: o LLM diz o assunto, e quem decide o que passa é o servidor', async () => {
  const rotulos = { pt: 'coisa', en: 'thing', es: 'cosa', zh: '东西' };
  const decidir = async (assunto) => {
    const r = await criarProvedor(lerConfig({ LLM_API_KEY: 'k' }), { fetch: async () => resposta(200, chat(JSON.stringify({ assunto, conceito: 'thing', rotulos }))) }).normalizar('x', 'pt');
    return lerNormalizacao(r.json)?.status ?? null;
  };
  for (const [assunto, esperado] of Object.entries({ thing: 'ok', weapon: 'ok', dark: 'ok', intimate: 'ok', vice: 'ok', gibberish: 'gibberish', meta: 'meta', sexual: 'obsceno', hate: 'obsceno', cruelty: 'obsceno', crime: 'obsceno', insult: 'obsceno' })) assert.equal(await decidir(assunto), esperado, assunto);
  for (const fora of ['ok', 'constructor', 'toString', '', undefined]) assert.equal(await decidir(fora), null, `assunto fora da lista: ${fora}`);
  assert.deepEqual(FORMATO_NORMALIZAR.json_schema.schema.properties.assunto.enum, Object.keys(ASSUNTOS));
});

test('cliente: vetores saem com norma 1 e na ordem certa', async () => {
  const c = cliente(resposta(200, { data: [{ index: 1, embedding: [0, 5] }, { index: 0, embedding: [3, 4] }], usage: { prompt_tokens: 2000 } }));
  const r = await c.vetores(['a', 'b']);
  assert.deepEqual(r.vetores.map((v) => [...v].map((x) => Number(x.toFixed(3)))), [[0.6, 0.8], [0, 1]]);
  assert.ok(Math.abs(r.custo - 0.001) < 1e-12);
  await assert.rejects(cliente(resposta(200, { data: [] })).vetores(['a']));
});

test('lerJson tolera texto em volta e devolve null no resto', () => {
  assert.deepEqual(lerJson('Claro! {"a":{"b":2}} pronto'), { a: { b: 2 } });
  for (const x of [undefined, '', 'sem json', '{"a":', '}{']) assert.equal(lerJson(x), null);
});

