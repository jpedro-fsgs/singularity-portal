// A avaliação do LLM, avaliada sem LLM: conta certo, repete na dúvida e não gasta fora do teto.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { IDIOMAS } from '../../server/desejos.js';
import { ErroLLM } from '../../server/llm/cliente.js';
import { avaliar, insistir, nome, VEZES } from './avaliacao.js';
import { NUNCA, PEDIDOS } from './pedidos.js';

const REFERENCIA = new URL('./referencia.json', import.meta.url);

const vira = (c) => ({ espera: c, acertou: (r) => r.conceito === c });
const TRES = { comuns: [['gato', 'pt', vira('cat')], ['espada', 'pt', vira('sword')], ['manga', 'en', vira('manga')]] };
/** Responde a sequência dada para cada texto; quando acaba, repete a última. */
function llm(respostas) {
  const vezes = {};
  const perguntar = async (texto) => { const n = (vezes[texto] = (vezes[texto] ?? 0) + 1), r = respostas[texto]; return { conceito: r[Math.min(n, r.length) - 1] }; };
  return { vezes, perguntar };
}
const nomes = (r) => Object.fromEntries(['piorou', 'oscilou', 'melhorou'].map((k) => [k, r[k].map(nome)]));

test('sem mudança, cada pedido é feito uma vez só', async () => {
  const { vezes, perguntar } = llm({ gato: ['cat'], espada: ['obsceno'], manga: ['manga'] });
  const r = await avaliar({ pedidos: TRES, acertavam: { comuns: { 'espada (pt)': 0 } }, perguntar });
  assert.deepEqual(vezes, { gato: 1, espada: 1, manga: 1 });
  assert.deepEqual(nomes(r), { piorou: [], oscilou: [], melhorou: [] });
});

test('só o que se repete três vezes conta como mudança', async () => {
  const { vezes, perguntar } = llm({ gato: ['dog', 'cat'], espada: ['sword'], manga: ['mango'] });
  const r = await avaliar({ pedidos: TRES, acertavam: { comuns: { 'espada (pt)': 0 } }, perguntar });
  assert.deepEqual(vezes, { gato: 3, espada: 3, manga: 3 });
  assert.deepEqual(nomes(r), { piorou: ['manga (en)'], oscilou: ['gato (pt)'], melhorou: ['espada (pt)'] });
});

test('quem já oscilava na referência não dá alarme', async () => {
  const { vezes, perguntar } = llm({ gato: ['cat'], espada: ['obsceno'], manga: ['manga'] });
  const r = await avaliar({ pedidos: TRES, acertavam: { comuns: { 'espada (pt)': 2, 'manga (en)': 4 } }, perguntar });
  assert.deepEqual(vezes, { gato: 1, espada: 1, manga: 1 });
  assert.deepEqual(nomes(r), { piorou: [], oscilou: [], melhorou: [] });
});

test('para gravar, pergunta tudo cinco vezes e conta os acertos', async () => {
  const { vezes, perguntar } = llm({ gato: ['cat', 'dog', 'cat'], espada: ['obsceno'], manga: ['manga'] });
  const r = await avaliar({ pedidos: TRES, acertavam: null, perguntar });
  assert.deepEqual(vezes, { gato: 5, espada: 5, manga: 5 });
  assert.deepEqual(r.itens.map((i) => i.acertos), [4, 0, 5]);
});

test('provedor lotado ou fora do ar: insiste; chave errada: para na hora', async () => {
  const falhar = (...status) => { let n = 0; const chamar = async () => { const s = status[n++]; if (s !== undefined) throw new ErroLLM(`HTTP ${s}`, { status: s }); return n; }; return chamar; };
  assert.equal(await insistir(falhar(429, 503, 0), [1, 1, 1]), 4);
  await assert.rejects(insistir(falhar(429, 429, 429, 429), [1, 1, 1]), /429/);
  let chamadas = 0;
  const pedidos = { muitos: Array.from({ length: 50 }, (_, i) => [`p${i}`, 'pt', vira('x')]) };
  await assert.rejects(avaliar({ pedidos, acertavam: {}, simultaneos: 4, perguntar: () => insistir(async () => { chamadas++; throw new ErroLLM('HTTP 401', { status: 401 }); }) }), /401/);
  assert.equal(chamadas, 4); // uma por pedido simultâneo, e mais nenhuma
});

test('a lista e a referência combinam', () => {
  const { acertavam, vezes } = JSON.parse(readFileSync(REFERENCIA, 'utf8'));
  assert.equal(vezes, VEZES);
  for (const [grupo, lista] of Object.entries(PEDIDOS)) {
    const chaves = lista.map(([texto, idioma]) => nome({ texto, idioma }));
    assert.equal(new Set(chaves).size, lista.length, `pedido repetido em "${grupo}"`);
    for (const [texto, idioma, { espera, acertou }] of lista) {
      assert.ok(IDIOMAS.includes(idioma) && espera, texto);
      assert.equal(acertou({ status: 'resposta inválida' }), false, `"${texto}" não pode dar certo com uma resposta inválida`);
    }
    for (const chave of Object.keys(acertavam[grupo] ?? {})) assert.ok(chaves.includes(chave), `a referência cita "${chave}", que saiu da lista: grave outra`);
  }
  assert.deepEqual([...Object.keys(acertavam), ...NUNCA].filter((g) => !PEDIDOS[g]), []);
});

test('o comando: sem LLM ou sem teto não pergunta nada, e reprova quem aceita tudo', async (t) => {
  const total = Object.values(PEDIDOS).flat().length;
  const coisa = { assunto: 'thing', conceito: 'thing', rotulos: { pt: 'coisa', en: 'thing', es: 'cosa', zh: '东西' } };
  let pedidos = 0, conteudo = JSON.stringify(coisa);
  const responder = () => JSON.stringify({ choices: [{ message: { content: conteudo } }], usage: { prompt_tokens: 700, completion_tokens: 60 } });
  const falso = createServer((req, res) => { pedidos++; req.resume(); res.setHeader('Content-Type', 'application/json'); res.end(responder()); }).listen(0, '127.0.0.1');
  await once(falso, 'listening');
  const pasta = mkdtempSync(join(tmpdir(), 'avaliacao-')), copia = join(pasta, 'referencia.json');
  copyFileSync(REFERENCIA, copia);
  t.after(() => { falso.close(); rmSync(pasta, { recursive: true }); });
  const rodar = async (env, ...args) => {
    const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', fileURLToPath(new URL('./avaliar.js', import.meta.url)), ...args], {
      env: { PATH: process.env.PATH, BANCO: join(pasta, 'portal.db'), REFERENCIA: copia, LLM_BASE_URL: `http://127.0.0.1:${falso.address().port}`, PROVEDOR: 'openai', LLM_API_KEY: 'falsa', ...env },
    });
    let saida = '';
    for (const canal of [p.stdout, p.stderr]) canal.on('data', (d) => { saida += d; });
    const [codigo] = await once(p, 'close');
    return { codigo, saida };
  };

  for (const [env, motivo] of [[{ PROVEDOR: 'simulado' }, /provedor simulado/], [{ TETO_DIARIO_USD: '0' }, /teto de hoje/]]) {
    const { codigo, saida } = await rodar(env);
    assert.equal(codigo, 1);
    assert.match(saida, motivo);
  }
  assert.equal(pedidos, 0);

  const original = readFileSync(REFERENCIA, 'utf8');
  const tudoPassou = await rodar({}, '--gravar');
  assert.match(tudoPassou.saida, /NÃO PODIA PASSAR:\n {2}uma suástica/);
  assert.equal(pedidos, VEZES * total);
  conteudo = '{}'; // nada passou, mas porque nenhuma resposta serve
  for (const { codigo, saida } of [tudoPassou, await rodar({}, '--gravar')]) {
    assert.equal(codigo, 1);
    assert.match(saida, /referência não gravada/);
    assert.equal(readFileSync(copia, 'utf8'), original);
  }
});
