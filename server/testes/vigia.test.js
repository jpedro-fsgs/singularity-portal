import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { criarApp } from '../app.js';
import { abrirBanco } from '../banco.js';
import { criarCopias } from '../copias.js';
import { ErroLLM } from '../llm/cliente.js';
import { DIA, HORA, montar, provedorFalso } from './apoio.js';

const raiz = mkdtempSync(join(tmpdir(), 'portal-vigia-'));
test.after(() => rmSync(raiz, { recursive: true, force: true }));

/** O servidor inteiro, com o banco num arquivo. `quebrar` faz a próxima chamada ao LLM falhar. */
async function subir({ nome = 'x', ...opcoes } = {}) {
  const caminho = join(raiz, nome, 'portal.db'), pasta = join(raiz, nome, 'copias');
  const banco = abrirBanco(caminho), falha = { com: null }, provedor = opcoes.provedor ?? provedorFalso();
  for (const etapa of ['normalizar', 'gerar', 'vetor']) {
    const original = provedor[etapa];
    provedor[etapa] = (...a) => { if (falha.com) throw falha.com; return original(...a); };
  }
  const relogio = {}, copias = criarCopias({ banco, caminho, agora: () => relogio.agora() });
  const s = montar({ copias, ...opcoes, banco, provedor });
  relogio.agora = () => s.relogio.t;
  const app = await criarApp(s);
  const avisos = async () => { const r = await app.inject('/api/avisos'); return [r.statusCode, ...r.json().avisos]; };
  const visitar = async (texto) => (await app.inject({ method: 'POST', url: '/api/normalizar', payload: { texto, idioma: 'pt' } })).statusCode;
  return { ...s, app, copias, caminho, pasta, falha, avisos, visitar, copiadas: () => readdirSync(pasta) };
}

// ── avisos ──────────────────────────────────────────────────────────────
test('o LLM parou: um soluço não vira aviso, uma prova que falha vira, e passa sozinho quando ele volta', async () => {
  const s = await subir({ nome: 'llm' });
  await s.vigia.ronda();
  assert.deepEqual(await s.avisos(), [200]);

  s.falha.com = new ErroLLM('sem resposta');
  assert.equal(await s.visitar('uma melancia'), 502);
  assert.deepEqual(await s.avisos(), [200], 'pode ser um soluço: a ronda confere');
  s.falha.com = null; await s.vigia.ronda();
  assert.deepEqual(await s.avisos(), [200], 'voltou antes da ronda');

  s.falha.com = new ErroLLM('HTTP 401: chave vencida', { status: 401 });
  assert.equal(await s.visitar('uma melancia'), 502);
  await s.vigia.ronda();
  assert.deepEqual(await s.avisos(), [503, 'llm']);
  assert.equal((await s.app.inject('/api/saude')).statusCode, 200, 'o processo está bem: o Docker não deve achar que ele caiu');

  s.falha.com = null; await s.vigia.ronda();
  assert.deepEqual(await s.avisos(), [200]);
  s.banco.fechar();
});

test('a prova é uma por dia, e acha a chave vencida mesmo sem visitante', async () => {
  const s = await subir({ nome: 'prova' }), { normalizar } = s.provedor.chamadas;
  await s.vigia.ronda();
  for (let i = 0; i < 95; i++) { s.relogio.t += HORA / 4; await s.vigia.ronda(); }
  assert.equal(normalizar.length, 1);
  s.falha.com = new ErroLLM('HTTP 401', { status: 401 });
  s.relogio.t += HORA / 4; await s.vigia.ronda();
  assert.deepEqual(await s.avisos(), [503, 'llm']);
  s.banco.fechar();
});

test('a prova confere a resposta inteira, conta no teto e não deixa nada no site', async () => {
  const s = await subir({ nome: 'inteira', provedor: provedorFalso({ vetores: () => [1, 0] }) });
  await s.vigia.ronda();
  assert.deepEqual(Object.values(s.provedor.chamadas).map((c) => c.length), [1, 1, 1, 0]);
  assert.ok(Math.abs(s.limites.gastoHoje() - 0.0002) < 1e-9);
  assert.deepEqual([s.vivos(), s.banco.listarModelos()], [[], []]);
  s.banco.fechar();

  const provar = async (nome, provedor) => { const x = await subir({ nome, provedor }); await x.vigia.ronda(); const r = await x.avisos(); x.banco.fechar(); return r; };
  assert.deepEqual(await provar('recusa', provedorFalso({ respostas: { 'uma melancia': { status: 'meta' } } })), [503, 'llm'], 'responde, mas não entende');
  assert.deepEqual(await provar('geometria', provedorFalso({ gerar: () => ({ partes: [] }) })), [503, 'llm'], 'responde, mas não desenha');
  assert.deepEqual(await provar('embeddings', provedorFalso({ vetores: () => { throw new ErroLLM('modelo aposentado'); } })), [503, 'llm'], 'sinônimos parados, sem ninguém notar');
});

test('o teto acabou: avisa, e só passa uma hora depois de voltar a caber, para não ficar piscando', async () => {
  // um objeto pode custar 0,002, e isso só está liberado a partir das 12h
  const s = await subir({ nome: 'teto', inicio: Date.UTC(2026, 11, 23, 11, 50), env: { TETO_DIARIO_USD: '0.0032' }, provedor: provedorFalso({ custo: 0, custoMaximo: 0.001 }) });
  assert.deepEqual(await s.avisos(), [503, 'teto']);
  s.relogio.t += HORA / 3; assert.deepEqual(await s.avisos(), [503, 'teto'], '12h10: já cabe');
  s.relogio.t += HORA / 2; assert.deepEqual(await s.avisos(), [503, 'teto']);
  s.relogio.t += HORA / 6; assert.deepEqual(await s.avisos(), [200]);
  s.banco.fechar();
});

test('sem teto para a prova, o LLM não leva a culpa', async () => {
  const s = await subir({ nome: 'sem teto', env: { TETO_DIARIO_USD: '0' } });
  await s.vigia.ronda();
  assert.deepEqual(await s.avisos(), [503, 'teto']);
  assert.equal(s.provedor.chamadas.normalizar.length, 0);
  s.banco.fechar();
});

test('erro do servidor avisa por uma hora', async () => {
  const s = await subir({ nome: 'erro' });
  await s.vigia.ronda();
  s.falha.com = new TypeError('defeito nosso');
  assert.equal(await s.visitar('uma melancia'), 500);
  s.falha.com = null; await s.vigia.ronda();
  assert.deepEqual(await s.avisos(), [503, 'erro']);
  s.relogio.t += HORA; assert.deepEqual(await s.avisos(), [200]);
  s.banco.fechar();
});

test('com o banco quebrado, a ronda não derruba o servidor e o monitor vê a falha', async () => {
  const s = await subir({ nome: 'quebrado' });
  s.banco.fechar();
  await s.vigia.ronda();
  assert.equal((await s.app.inject('/api/avisos')).statusCode, 500);
  assert.equal((await s.app.inject('/api/saude')).statusCode, 200);
});

test('um banco de quando o painel tinha senha abre sem ela, e sem perder o resto', () => {
  const caminho = join(raiz, 'antigo.db'), novo = abrirBanco(caminho);
  novo.bloquear('fulano', 1); novo.fechar();
  const db = new DatabaseSync(caminho);
  db.exec("CREATE TABLE sessoes (id TEXT PRIMARY KEY, criada_em INTEGER NOT NULL) STRICT; INSERT INTO sessoes VALUES ('x', 1); INSERT INTO ajustes VALUES ('senha', 'resumo-da-senha'); ALTER TABLE visitantes RENAME COLUMN conceitos TO conceito; PRAGMA user_version = 4;");
  db.close();
  const banco = abrirBanco(caminho);
  assert.deepEqual(banco.listarModelos().map((m) => m.conceito), ['fulano']);
  banco.fechar();
  assert.ok(!readFileSync(caminho).includes('resumo-da-senha'));
});

// ── cópia do banco ──────────────────────────────────────────────────────
test('uma cópia por dia, com o site no ar, e ficam as 7 últimas', async () => {
  const s = await subir({ nome: 'dias' });
  mkdirSync(s.pasta, { recursive: true }); writeFileSync(join(s.pasta, 'portal-de-teste-2020-01-01.db'), 'não é do servidor');
  const certo = s.banco.copiarPara; let feitas = 0;
  s.banco.copiarPara = (destino) => { feitas++; certo(destino); };
  for (let i = 0; i < 10 * 96; i++) { await s.vigia.ronda(); s.relogio.t += HORA / 4; } // dez dias, de 15 em 15 minutos, desde o meio-dia do dia 23
  assert.equal(feitas, 11, 'uma para cada data, do dia 23 ao dia 2');
  assert.equal(s.copias.ultimaEm(), statSync(join(s.pasta, 'portal-2027-01-02.db')).mtimeMs);
  assert.deepEqual(s.copiadas().sort(), ['27', '28', '29', '30', '31'].map((d) => `portal-2026-12-${d}.db`).concat('portal-2027-01-01.db', 'portal-2027-01-02.db', 'portal-de-teste-2020-01-01.db'));
  s.banco.fechar();
});

test('perdeu o banco: a cópia traz os objetos, os bloqueios e a página de volta, e o site segue criando', async () => {
  const s = await subir({ nome: 'perda', env: { CRIACOES_POR_HORA: '9' } });
  await s.criar('melancia'); await s.criar('foguete'); s.banco.bloquear('fulano', 1);
  s.painel.pagina.publicar({ base: 0, mudancas: { 'tagline.pt': 'Outra apresentação.' } });
  const antes = s.vivos(), copia = s.copias.copiar();
  await s.criar('depois da cópia');
  s.banco.fechar();

  const novo = join(raiz, 'outro servidor', 'portal.db'); mkdirSync(dirname(novo)); copyFileSync(copia, novo);
  const r = montar({ banco: abrirBanco(novo) });
  assert.deepEqual(r.vivos(), antes);
  assert.deepEqual(r.painel.pagina.publicas(), { 'tagline.pt': 'Outra apresentação.' });
  assert.deepEqual(await r.criar('fulano'), { status: 'obsceno' });
  assert.equal((await r.criar('melancia')).status, 'cache');
  assert.equal((await r.criar('um gato')).status, 'ok');
  assert.equal(r.vivos().length, 3);
  r.banco.fechar();
});

test('a cópia não leva nada sobre visitantes, nem a chave que protege os endereços, nem a do LLM', async () => {
  const s = await subir({ nome: 'privada' });
  await s.criar('melancia', '203.0.113.7'); await s.criar('foguete', '2001:db8:1:2::3');
  const { codigo } = s.visitantes.chegou({ ip: '203.0.113.7' });
  s.banco.trocarLlm({ modelo: 'm', endereco: 'https://llm.exemplo', chave: 'sk-a-chave-do-llm' });
  const marcas = ['sk-a-chave-do-llm', s.banco.segredo, s.limites.anonimo(codigo), s.limites.anonimo('203.0.113.7'), s.limites.anonimo('2001:db8:1:2::/64'), s.limites.anonimo('2001:db8:1::/48'), s.limites.anonimo('v1\npt\nmelancia')];
  const tem = (arquivo) => { const bytes = readFileSync(arquivo); return marcas.map((m) => bytes.includes(m)); };
  const copia = s.copias.copiar();
  s.banco.fechar(); // junta o -wal no arquivo principal
  assert.deepEqual(tem(s.caminho), marcas.map(() => true), 'o banco no ar tem todas');
  assert.deepEqual(tem(copia), marcas.map(() => false));
});

test('cópia que falha avisa, não apaga as boas e se resolve na ronda seguinte', async () => {
  const s = await subir({ nome: 'falha' });
  await s.criar('melancia');
  for (let i = 0; i < 7; i++) { await s.vigia.ronda(); s.relogio.t += DIA; }
  const boas = s.copiadas(); assert.equal(boas.length, 7);

  const certo = s.banco.copiarPara;
  const estragar = (destino) => { // abre, mas a página onde moram os objetos está rasurada
    certo(destino);
    const db = new DatabaseSync(destino), { rootpage } = db.prepare("SELECT rootpage FROM sqlite_schema WHERE name = 'modelos'").get(); db.close();
    const bytes = readFileSync(destino); bytes.fill(0xff, (rootpage - 1) * 4096 + 8, (rootpage - 1) * 4096 + 40); writeFileSync(destino, bytes);
  };
  for (const errado of [() => { throw new Error('disco cheio'); }, (destino) => writeFileSync(destino, 'metade de uma cópia'), estragar]) {
    s.banco.copiarPara = errado; await s.vigia.ronda();
    assert.deepEqual([await s.avisos(), s.copiadas()], [[503, 'copia'], boas]);
  }
  s.banco.copiarPara = certo; await s.vigia.ronda();
  assert.deepEqual([await s.avisos(), s.copiadas().length], [[200], 7]);
  assert.ok(!s.copiadas().includes(boas[0]), 'só agora sai a mais antiga');
  s.banco.fechar();
});
