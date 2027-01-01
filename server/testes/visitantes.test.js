// Quem já veio: quantas visitas, quem são os que mais vêm, o objeto de cada um e o que fica guardado.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { criarApp } from '../app.js';
import { abrirBanco } from '../banco.js';
import { DIA, HORA, montar } from './apoio.js';

const MINUTO = 60 * 1000;

/** O servidor e quantos navegadores forem precisos: cada um guarda o próprio cookie. */
async function subir(opcoes) {
  const s = montar(opcoes), app = await criarApp(s);
  function navegador(ip = '203.0.113.1') {
    let cookie = '';
    const n = {
      get codigo() { return cookie.split('=')[1]; },
      async pedir(method, url, payload, headers = {}) {
        const r = await app.inject({ method, url: `/api${url}`, payload, headers: { cookie, ...headers }, remoteAddress: ip });
        if (r.headers['set-cookie']) cookie = r.headers['set-cookie'].split(';')[0];
        return [r.statusCode, r.json(), r.headers['set-cookie']];
      },
      visitar: async (corpo = {}) => (await n.pedir('POST', '/visita', corpo))[1],
      /** `vezes` visitas de verdade, com o tempo passando entre elas. Devolve a última. */
      async voltar(vezes = 1) { let r; for (let i = 0; i < vezes; i++) { s.relogio.t += 31 * MINUTO; r = await n.visitar(); } return r; },
      async criar(texto) {
        const [, r] = await n.pedir('POST', '/normalizar', { texto, idioma: 'pt' });
        return r.pedido ? (await n.pedir('POST', '/gerar', { pedido: r.pedido }))[1] : r.objeto;
      },
    };
    return n;
  }
  return { ...s, app, navegador };
}

test('cada visita conta uma vez: recarregar a página não é voltar', async () => {
  const s = await subir(), ana = s.navegador(), bia = s.navegador();
  assert.deepEqual(await ana.visitar(), { contando: true, visitas: 1, topo: false, objetos: [] });
  for (let i = 0; i < 5; i++) { s.relogio.t += 29 * MINUTO; assert.equal((await ana.visitar()).visitas, 1, 'nunca saiu por meia hora'); }
  assert.equal((await ana.voltar()).visitas, 2);
  s.relogio.t += 30 * MINUTO; assert.equal((await ana.visitar()).visitas, 3);
  assert.equal((await bia.visitar()).visitas, 1, 'cada navegador tem a própria conta');
  assert.deepEqual(s.visitantes.contar(), { todos: 2, voltaram: 1 });
});

test('o cookie não chega a scripts nem a outros sites, e o servidor nunca adota um código que veio de fora', async () => {
  const s = await subir(), ana = s.navegador();
  const [, , posto] = await ana.pedir('POST', '/visita', {});
  assert.match(posto, /^sp_visita=[\w-]{24}; Path=\/api; Max-Age=31536000; HttpOnly; SameSite=Strict$/);
  const [, , renovado] = await ana.pedir('POST', '/visita', {});
  assert.equal(renovado, posto, 'o mesmo código, com mais um ano');
  for (const cookie of ['sp_visita=', 'sp_visita=inventado', `sp_visita=${'x'.repeat(24)}`, 'sp_visita']) {
    const [codigo, r, novo] = await s.navegador().pedir('POST', '/visita', {}, { cookie });
    assert.deepEqual([codigo, r.visitas], [200, 1], cookie);
    assert.match(novo, /^sp_visita=[\w-]{24};/); assert.ok(!novo.startsWith(`${cookie};`));
  }
  // um formulário ou uma imagem em outro site não conseguem mandar JSON
  for (const [payload, headers] of [[undefined, {}], ['contar=true', { 'content-type': 'application/x-www-form-urlencoded' }], ['{}', { 'content-type': 'text/plain' }]]) {
    const [codigo, , cookie] = await s.navegador().pedir('POST', '/visita', payload, headers);
    assert.ok(codigo >= 400 && codigo < 500, String(codigo)); assert.equal(cookie, undefined);
  }
  const https = await subir({ env: { CONFIAR_PROXY: 'loopback' } });
  const [, , seguro] = await https.navegador('127.0.0.1').pedir('POST', '/visita', {}, { 'x-forwarded-proto': 'https' });
  assert.match(seguro, /; SameSite=Strict; Secure$/);
});

test('no banco fica o resumo do código, e nada mais que diga quem é', async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'portal-visitantes-')), caminho = join(pasta, 'portal.db');
  const s = await subir({ banco: abrirBanco(caminho) }), ana = s.navegador('198.51.100.7');
  await ana.visitar(); await ana.criar('um segredo meu'); await ana.voltar();
  s.banco.fechar(); // junta o -wal no arquivo principal
  const bytes = readFileSync(caminho);
  for (const nada of [ana.codigo, '198.51.100.7', 'Um segredo']) assert.ok(!bytes.includes(nada), nada);
  assert.ok(bytes.includes(s.limites.anonimo(ana.codigo)));
  const depois = await subir({ banco: abrirBanco(caminho), inicio: s.relogio.t + HORA });
  const [, volta] = await depois.navegador().pedir('POST', '/visita', {}, { cookie: `sp_visita=${ana.codigo}` });
  assert.deepEqual([volta.visitas, volta.objetos[0].rotulos.pt], [3, 'um segredo meu'], 'a conta e o objeto sobrevivem ao servidor');
  depois.banco.fechar(); rmSync(pasta, { recursive: true });
});

test('os que mais vêm são três, e só depois de dez visitas', async () => {
  const s = await subir(), ana = s.navegador();
  assert.equal((await ana.voltar(9)).topo, false, 'a que mais veio, mas veio pouco');
  assert.deepEqual(await ana.voltar(), { contando: true, visitas: 10, topo: true, objetos: [] });

  /** Navegadores com tantas visitas cada um, todos vistos agora há pouco. */
  async function plateia(...visitas) {
    const todos = visitas.map((vezes) => ({ vezes, n: s.navegador() }));
    for (let falta = Math.max(...visitas); falta > 0; falta--) { s.relogio.t += 31 * MINUTO; for (const { vezes, n } of todos) if (vezes >= falta) await n.visitar(); }
    return todos.map(({ n }) => n);
  }
  const outros = await plateia(14, 13, 12, 12, 11);
  assert.deepEqual(await Promise.all(outros.map(async (n) => (await n.visitar()).topo)), [true, true, true, true, false], 'os empatados no terceiro lugar entram os dois');
  assert.deepEqual(await ana.visitar(), { contando: true, visitas: 11, topo: false, objetos: [] });
});

test('o objeto de cada um: em órbita, fora dela e de volta, com o mesmo desenho e sem LLM', async () => {
  const s = await subir(), ana = s.navegador(), bia = s.navegador('203.0.113.2');
  await ana.visitar(); await bia.visitar();
  const melancia = await ana.criar('melancia');
  assert.deepEqual((await ana.visitar()).objetos, [{ id: melancia.id, rotulos: melancia.rotulos }]);
  assert.deepEqual((await bia.visitar()).objetos, []);
  await bia.criar('foguete'); await bia.criar('melancia'); // já existia: vale como dela também
  assert.deepEqual((await bia.visitar()).objetos.map((o) => o.rotulos.pt).sort(), ['foguete', 'melancia']);

  s.relogio.t += 7 * DIA;
  assert.deepEqual((await ana.visitar()).objetos, [{ id: null, rotulos: melancia.rotulos }], 'saiu de órbita, mas o site lembra');
  const chamadas = JSON.stringify(s.provedor.chamadas);
  const [codigo, { status, objeto }] = await ana.pedir('POST', '/visita/objeto');
  assert.deepEqual([codigo, status, objeto.conceito, objeto.geometria], [200, 'cache', 'melancia', melancia.geometria]);
  assert.notEqual(objeto.id, melancia.id);
  assert.deepEqual(s.vivos().map((o) => o.id), [objeto.id]);
  assert.equal((await bia.visitar()).objetos.find((o) => o.rotulos.pt === 'melancia').id, objeto.id);
  assert.equal((await ana.pedir('POST', '/visita/objeto'))[1].objeto.id, objeto.id, 'pedir de novo não põe outro');
  assert.equal(JSON.stringify(s.provedor.chamadas), chamadas);
});

test('o que o dono bloqueou ou apagou não volta, nem é lembrado', async () => {
  const s = await subir(), ana = s.navegador();
  assert.equal((await ana.pedir('POST', '/visita/objeto'))[0], 404, 'sem cookie');
  await ana.visitar();
  assert.equal((await ana.pedir('POST', '/visita/objeto'))[0], 404, 'nunca criou nada');
  await ana.criar('melancia');
  s.painel.orbitas.agir('melancia', 'bloquear');
  assert.deepEqual((await ana.visitar()).objetos, []);
  assert.equal((await ana.pedir('POST', '/visita/objeto'))[0], 404);
  s.painel.orbitas.agir('melancia', 'liberar');
  assert.equal((await ana.visitar()).objetos[0].id, null);
  const { desfazer } = s.painel.orbitas.agir('melancia', 'apagar');
  assert.deepEqual((await ana.visitar()).objetos, []);
  s.painel.orbitas.desfazer(desfazer);
  assert.equal((await ana.pedir('POST', '/visita/objeto'))[0], 200, 'o dono desfez');
});

test('trazer de volta conta como um pedido, para ninguém empurrar os outros para fora da órbita', async () => {
  const s = await subir({ env: { DESEJOS_POR_HORA: '3' } }), ana = s.navegador();
  await ana.visitar(); await ana.criar('melancia');
  for (const esperado of ['cache', 'cache', 'limite_ip']) assert.equal((await ana.pedir('POST', '/visita/objeto'))[1].status, esperado);
  assert.deepEqual((await ana.pedir('POST', '/normalizar', { texto: 'melancia', idioma: 'pt' }))[1], { status: 'limite_ip' });
  s.relogio.t += HORA; assert.equal((await ana.pedir('POST', '/visita/objeto'))[1].status, 'cache');
});

test('quem pede é esquecido: a linha some do banco e nada mais conta, até a pessoa mudar de ideia', async () => {
  const s = await subir(), ana = s.navegador();
  await ana.visitar(); await ana.criar('melancia'); await ana.voltar(3);
  const antes = ana.codigo, [codigo, r, cookie] = await ana.pedir('DELETE', '/visita');
  assert.deepEqual([codigo, r], [200, { contando: false }]);
  assert.match(cookie, /^sp_visita=nao; Path=\/api; Max-Age=31536000;/);
  assert.deepEqual(s.visitantes.contar(), { todos: 0, voltaram: 0 });
  assert.equal(s.vivos().length, 1, 'o objeto não diz quem o criou: continua em órbita');
  assert.deepEqual(await ana.voltar(3), { contando: false, visitas: 0, topo: false, objetos: [] });
  await ana.criar('foguete');
  assert.equal((await ana.pedir('POST', '/visita/objeto'))[0], 404);
  assert.deepEqual(s.visitantes.contar(), { todos: 0, voltaram: 0 });
  assert.deepEqual(await ana.visitar({ contar: true }), { contando: true, visitas: 1, topo: false, objetos: [] });
  assert.equal((await ana.voltar()).visitas, 2);
  assert.notEqual(ana.codigo, antes, 'com outro código: nada liga ao de antes');
});

test('inventar visitantes de um lugar só não enche o banco, e quem já era conhecido não paga por isso', async () => {
  const s = await subir(), ana = s.navegador();
  await ana.visitar();
  for (let i = 0; i < 59; i++) await s.navegador().visitar();
  const [codigo, r, cookie] = await s.navegador().pedir('POST', '/visita', {});
  assert.deepEqual([codigo, r, cookie], [200, { contando: true, visitas: 1, topo: false, objetos: [] }, undefined], 'a página recebe a pessoa do mesmo jeito');
  assert.equal(s.visitantes.contar().todos, 60);
  assert.equal((await ana.voltar()).visitas, 2);
  assert.equal((await s.navegador('203.0.113.99').visitar()).visitas, 1); assert.equal(s.visitantes.contar().todos, 61);
  s.relogio.t += HORA; await s.navegador().visitar(); assert.equal(s.visitantes.contar().todos, 62);
});

test('a faxina esquece quem passou um ano sem voltar e, se faltar lugar, quem só veio uma vez', async () => {
  const s = await subir(), ana = s.navegador(), bia = s.navegador();
  await ana.visitar(); s.relogio.t += DIA; await bia.visitar();
  s.relogio.t += 364 * DIA; await s.vigia.ronda();
  assert.equal(s.visitantes.contar().todos, 1);
  assert.equal((await bia.visitar()).visitas, 2);
  assert.equal((await ana.visitar()).visitas, 1);

  const caio = s.navegador(); await caio.visitar(); s.relogio.t += HORA; await s.navegador().visitar();
  s.banco.faxinaDeVisitantes({ vistosAte: 0, maximo: 2 }); // ficam a Bia, que voltou, e o mais novo dos que vieram uma vez
  assert.deepEqual(s.visitantes.contar(), { todos: 2, voltaram: 1 });
  assert.equal((await bia.visitar()).visitas, 3);
  assert.equal((await caio.visitar()).visitas, 1);

  const { faxinaDeVisitantes } = s.banco; let maximo;
  s.banco.faxinaDeVisitantes = (o) => { ({ maximo } = o); return faxinaDeVisitantes(o); };
  s.relogio.t += DIA; await s.vigia.ronda();
  assert.equal(maximo, 100_000, 'a ronda do dia não deixa o banco crescer sem fim');
});

test('cada pessoa pode ter alguns objetos em órbita, e a vaga volta quando um deles sai', async () => {
  const s = await subir({ env: { OBJETOS_POR_PESSOA: '2', CRIACOES_POR_HORA: '20' } }), ana = s.navegador(), bia = s.navegador();
  await ana.visitar(); await bia.visitar();
  const pedir = async (n, texto) => (await n.pedir('POST', '/normalizar', { texto, idioma: 'pt' }))[1].status;
  await ana.criar('melancia'); await ana.criar('foguete');
  const chamadas = s.provedor.chamadas.normalizar.length;
  assert.equal(await pedir(ana, 'casa'), 'limite_objetos');
  assert.equal(s.provedor.chamadas.normalizar.length, chamadas, 'sem pagar ao LLM');
  assert.equal(await pedir(bia, 'casa'), 'ok', 'o limite é de cada um');
  assert.deepEqual((await ana.visitar()).objetos.map((o) => o.rotulos.pt), ['foguete', 'melancia'], 'do mais novo ao mais antigo');
  s.painel.orbitas.agir('melancia', 'tirar');
  assert.notEqual(await pedir(ana, 'livro'), 'limite_objetos');
});
