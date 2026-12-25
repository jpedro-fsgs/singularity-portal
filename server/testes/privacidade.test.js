// O aviso de privacidade diz a verdade? Quase tudo aqui compara os textos com o que o código faz: se um mudar sem o outro, falha.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { conferir } from '../../src/app/catalogo.js';
import { PRIVACIDADE_EM } from '../../src/app/config.js';
import { GUARDADOS } from '../../src/app/guardados.js';
import { IDIOMAS, textos } from '../../src/app/i18n.js';
import { SETE_DIAS } from '../../src/app/sessao.js';
import { criarApp } from '../app.js';
import { abrirBanco } from '../banco.js';
import { MEMORIA_MS } from '../desejos.js';
import { quemLe, SERVICOS } from '../llm/servicos.js';
import { LEMBRAR_MS } from '../visitantes.js';
import { DIA, HORA, montar, servicoFalso } from './apoio.js';

const raiz = new URL('../../', import.meta.url), ler = (arquivo) => readFileSync(new URL(arquivo, raiz), 'utf8');
const HTML = ler('privacidade.html'), IP = '198.51.100.7';
const pasta = mkdtempSync(join(tmpdir(), 'portal-privacidade-'));
for (const arquivo of ['index.html', 'privacidade.html', 'admin.html']) writeFileSync(join(pasta, arquivo), ler(arquivo));
test.after(() => rmSync(pasta, { recursive: true, force: true }));

/** O servidor com o site, e um navegador que guarda os cookies. */
async function subir(opcoes) {
  const s = montar(opcoes), app = await criarApp({ ...s, dist: pasta });
  let cookie = '';
  const pedir = async (method, url, payload, headers = {}) => {
    const r = await app.inject({ method, url, payload, headers: { cookie, ...headers }, remoteAddress: IP });
    if (r.headers['set-cookie']) cookie = r.headers['set-cookie'].split(';')[0];
    return r;
  };
  const criar = async (texto, headers) => {
    const { pedido } = (await pedir('POST', '/api/normalizar', { texto, idioma: 'pt' }, headers)).json();
    return (await pedir('POST', '/api/gerar', { pedido }, headers)).json();
  };
  const olhar = () => pedir('GET', '/api/privacidade');
  /** Publica pelo painel, um dia depois do que veio antes. Devolve quando. */
  const publicar = (mudancas) => {
    s.relogio.t += DIA;
    const { versao, erros } = s.painel.pagina.publicar({ base: s.painel.pagina.noAr().versao, mudancas });
    assert.ok(versao, JSON.stringify(erros));
    return s.relogio.t;
  };
  return { ...s, app, pedir, criar, olhar, publicar, codigo: () => cookie.split('=')[1], aviso: async () => (await olhar()).json() };
}

// ── o que a página pergunta ao servidor ─────────────────────────────────
test('olhar a página não conta visita nem mexe no cookie, e mostra tudo o que o site lembra', async () => {
  const s = await subir(), antes = await s.olhar();
  assert.deepEqual([antes.statusCode, antes.headers['set-cookie'], antes.headers['cache-control']], [200, undefined, 'no-store']);
  assert.deepEqual(antes.json().visita, { contando: true, visitas: 0, vistoEm: null, objeto: null });
  assert.equal(s.visitantes.contar().todos, 0);

  await s.pedir('POST', '/api/visita', {});
  const vistoEm = s.relogio.t, { id, rotulos } = await s.criar('uma melancia');
  s.relogio.t += 29 * 60_000; await s.olhar(); s.relogio.t += 2 * 60_000;
  const agora = await s.olhar();
  assert.equal(agora.headers['set-cookie'], undefined, 'nem o prazo dele recomeça');
  assert.deepEqual(agora.json().visita, { contando: true, visitas: 1, vistoEm, objeto: { id, rotulos } });
  assert.equal((await s.pedir('POST', '/api/visita', {})).json().visitas, 2, 'olhar no meio não emenda uma visita na outra');

  await s.pedir('DELETE', '/api/visita');
  assert.deepEqual((await s.aviso()).visita, { contando: false, visitas: 0, vistoEm: null, objeto: null });
  assert.equal(s.visitantes.contar().todos, 0);
});

test('quem lê aparece pelo nome, e o que o site não sabe de quem é não ganha o nome de ninguém', () => {
  for (const [servico, { nome, local, enderecos }] of Object.entries(SERVICOS)) {
    for (const endereco of Object.values(enderecos)) assert.deepEqual(quemLe({ servico, endereco, modelo: 'm' }), local ? { onde: 'proprio', nome: null } : { onde: 'servico', nome }, endereco);
    assert.deepEqual(quemLe({ servico, endereco: 'https://llm.exemplo.com/v1', modelo: 'm' }), { onde: 'outro', nome: null }, `${servico} com o endereço trocado`);
  }
  for (const [modelo, onde] of [['gpt-oss:120b-cloud', 'localhost'], ['qwen3-coder:cloud', '192.168.0.7']]) assert.deepEqual(quemLe({ servico: 'ollama', endereco: `http://${onde}:11434/v1`, modelo }), { onde: 'servico', nome: 'Ollama' }, 'de casa, ele vai para a nuvem do Ollama');
  assert.equal(quemLe({ servico: 'ollama', endereco: 'http://192.168.0.7:11434/v1', modelo: 'gemma4' }).onde, 'proprio', 'outro computador da casa');
  assert.equal(quemLe({ servico: 'outro', endereco: 'http://192.168.0.7:8000/v1', modelo: 'm' }).onde, 'outro', 'pode ser um repassador');
  assert.deepEqual(quemLe(undefined), { onde: 'ninguem', nome: null });
});

test('a página acompanha o LLM em uso e o prazo da órbita, sem contar onde ele fica, qual é o modelo nem a chave', async () => {
  const s = await subir({ env: { PROVEDOR: 'openai', LLM_API_KEY: 'sk-a-chave', LLM_BASE_URL: 'https://meu-repassador.exemplo/v1', DIAS_DE_VIDA: '3' } });
  const { llm, dias } = await s.aviso();
  assert.deepEqual([llm, dias], [{ onde: 'outro', nome: null }, 3]);
  const conexao = { ...s.llm.provedor().conexao, servico: 'anthropic', protocolo: 'anthropic', endereco: SERVICOS.anthropic.enderecos.anthropic, modelo: 'modelo-secreto', chave: 'sk-outra-chave' };
  s.llm.usar(conexao);
  const { body } = await s.olhar();
  assert.deepEqual(JSON.parse(body).llm, { onde: 'servico', nome: SERVICOS.anthropic.nome });
  for (const nada of [conexao.modelo, conexao.chave, conexao.endereco]) assert.ok(!body.includes(nada), nada);
  assert.deepEqual((await (await subir()).aviso()).llm, { onde: 'ninguem', nome: null }, 'o simulado não manda nada a ninguém');
});

test('a data é a do dia em que os textos do aviso mudaram por último, no código ou no painel', async () => {
  const s = await subir({ inicio: PRIVACIDADE_EM }), desde = async () => (await s.aviso()).desde, OUTRA = { 'privacidade.abertura.pt': 'Outra abertura.' };
  assert.equal(await desde(), PRIVACIDADE_EM);
  s.publicar({ 'tagline.pt': 'Outra apresentação' });
  assert.equal(await desde(), PRIVACIDADE_EM, 'a página mudou, mas não o aviso');
  const mudou = s.publicar(OUTRA);
  s.publicar({ 'tagline.pt': 'Mais uma' });
  assert.equal(await desde(), mudou);
  const voltou = s.publicar({ 'privacidade.abertura.pt': null });
  assert.equal(await desde(), voltou, 'voltar ao texto do código também é mudar');

  const antigo = await subir({ inicio: PRIVACIDADE_EM - 9 * DIA });
  antigo.publicar(OUTRA);
  assert.equal((await antigo.aviso()).desde, PRIVACIDADE_EM, 'depois da publicação veio um código mais novo');
});

// ── o que o aviso promete ───────────────────────────────────────────────
test('ao LLM vão só o texto e o idioma: nada que ligue o pedido a quem escreveu', async () => {
  const servico = servicoFalso(), idos = [];
  const fetch = (url, opcoes) => { idos.push({ url, headers: Object.fromEntries(new Headers(opcoes.headers)), corpo: JSON.parse(opcoes.body) }); return servico.fetch(url, opcoes); };
  const s = await subir({ env: { PROVEDOR: 'openai', LLM_API_KEY: 'k' }, deps: { fetch } });
  await s.pedir('POST', '/api/visita', {});
  await s.criar('uma melancia', { 'user-agent': 'o-navegador-dela', referer: 'https://de-onde-veio.exemplo/', 'accept-language': 'gn' });
  assert.deepEqual(JSON.parse(idos[0].corpo.messages.at(-1).content), { texto: 'uma melancia', idioma: 'pt' });
  assert.ok(idos.length > 1 && !JSON.stringify(idos.slice(1)).includes('uma melancia'), 'a frase vai uma vez só: o desenho sai do que o LLM entendeu');
  const tudo = JSON.stringify(idos), { anonimo } = s.limites;
  for (const nada of [s.codigo(), anonimo(s.codigo()), IP, anonimo(IP), 'o-navegador-dela', 'de-onde-veio', '"gn"']) assert.ok(!tudo.includes(nada), nada);
});

test('o que tem prazo some do banco: o endereço em uma hora, a frase em 30 dias, as visitas em um ano', async () => {
  const caminho = join(pasta, 'prazos.db'), s = await subir({ banco: abrirBanco(caminho) });
  const sobram = async () => {
    await s.vigia.ronda();
    const db = new DatabaseSync(caminho, { readOnly: true });
    try { return ['eventos_ip', 'memoria', 'visitantes'].filter((t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n); } finally { db.close(); }
  };
  await s.pedir('POST', '/api/visita', {}); await s.criar('uma melancia');
  assert.deepEqual(await sobram(), ['eventos_ip', 'memoria', 'visitantes']);
  s.relogio.t += HORA; assert.deepEqual(await sobram(), ['memoria', 'visitantes']);
  s.relogio.t += 30 * DIA; assert.deepEqual(await sobram(), ['visitantes']);
  s.relogio.t += 335 * DIA; assert.deepEqual(await sobram(), []);
  s.banco.fechar();
});

test('tabela ou coluna nova no banco: releia o aviso, e só então acerte esta lista', () => {
  const caminho = join(pasta, 'colunas.db'); abrirBanco(caminho).fechar();
  const db = new DatabaseSync(caminho), colunas = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name).join(' ');
  const tabelas = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((t) => t.name);
  assert.deepEqual(Object.fromEntries(tabelas.map((t) => [t, colunas(t)])), {
    // de quem visita
    eventos_ip: 'id ip tipo em', memoria: 'chave status conceito rotulos criado_em', visitantes: 'id visitas visto_em conceito',
    // do site e do dono
    ajustes: 'nome valor', gastos: 'dia usd chamadas', paginas: 'versao mudancas criada_em', sessoes: 'id criada_em',
    modelos: 'id conceito rotulos geometria vetor vetor_modelo origem criado_em bloqueado', objetos: 'id modelo_id criado_em fixado',
  });
  db.close();
});

test('tudo o que o site guarda no navegador está na lista, com o prazo que tem no código', () => {
  const arquivos = ['src', 'server', 'public'].flatMap((onde) => readdirSync(new URL(onde, raiz), { recursive: true }).map((f) => `${onde}/${f}`))
    .filter((f) => /\.js$/.test(f) && !/testes\/|alvorada\/|guardados\.js|catalogo\.js/.test(f)); // os dois últimos só falam deles
  const usados = new Set(arquivos.flatMap((f) => ler(f).match(/\bsp[_:][a-z]+/g) ?? []));
  const daqui = ['sp:mudancas', 'sp:rascunho', 'sp_painel']; // o nome de um <meta>, e o que só o dono recebe, no painel
  assert.deepEqual([...usados].sort(), [...GUARDADOS.map((g) => g.nome), ...daqui].sort());

  const MS = { year: 365 * DIA, day: DIA }, prazo = (nome) => { const [quanto, unidade] = GUARDADOS.find((g) => g.nome === nome).prazo; return quanto * MS[unidade]; };
  assert.deepEqual([prazo('sp_visita'), prazo('sp_objeto')], [LEMBRAR_MS, SETE_DIAS * 1000]);
  assert.ok(GUARDADOS.every(({ onde, prazo: tem }) => (onde === 'cookie') === !!tem), 'o localStorage não vence');
  for (const idioma of IDIOMAS) {
    const { escrita, navegador } = textos(idioma).privacidade;
    assert.deepEqual(Object.keys(navegador.itens), GUARDADOS.map((g) => g.texto), idioma);
    assert.match(escrita.texto.join(' '), new RegExp(`\\b${MEMORIA_MS / DIA}\\b`), `${idioma}: os dias em que o código da frase fica`);
  }
});

test('mudou o texto do aviso, mude a data dele', () => {
  const resumo = createHash('sha256').update(JSON.stringify(IDIOMAS.map((idioma) => textos(idioma).privacidade))).digest('hex').slice(0, 12);
  assert.deepEqual([resumo, new Date(PRIVACIDADE_EM).toISOString().slice(0, 10)], ['f2149d9a6cf6', '2026-12-25'], 'ponha o dia de hoje em PRIVACIDADE_EM (src/app/config.js) e, aqui, o resumo e o dia novos');
});

// ── a página ────────────────────────────────────────────────────────────
test('a página sai com as travas do site e com o que o dono publicou, e cada uma só com o cabeçalho dela', async () => {
  const s = await subir(), { titulo, abertura } = textos('pt').privacidade;
  const cabecalho = ({ body }) => [/<title>(.*?)<\/title>/.exec(body)[1], /<meta name="description" content="(.*?)">/.exec(body)[1]];
  for (const url of ['/privacidade', '/privacidade/', '/privacidade.html']) {
    const r = await s.app.inject(url);
    assert.deepEqual([r.statusCode, r.body, r.headers['cache-control']], [200, HTML, 'no-cache'], url);
    assert.match(r.headers['content-security-policy'], /default-src 'none'/);
    assert.equal((await s.app.inject({ url, headers: { 'if-none-match': r.headers.etag } })).statusCode, 304);
  }
  assert.deepEqual(cabecalho({ body: HTML }), [`${titulo} · joão pedro gonçalves.`, abertura], 'o HTML diz o mesmo que o código');

  const antes = await s.app.inject('/privacidade');
  s.publicar({ 'privacidade.titulo.pt': 'Seus <dados>', 'privacidade.abertura.pt': 'Outra abertura.', 'pagina.titulo': 'Outro título', 'descricaoPagina.pt': 'Outra descrição' });
  const depois = await s.app.inject({ url: '/privacidade', headers: { 'if-none-match': antes.headers.etag } });
  assert.deepEqual([depois.statusCode, ...cabecalho(depois)], [200, 'Seus &lt;dados&gt; · joão pedro gonçalves.', 'Outra abertura.']);
  assert.deepEqual(cabecalho(await s.app.inject('/')), ['Outro título', 'Outra descrição']);
  for (const url of ['/', '/privacidade']) assert.match((await s.app.inject(url)).body, /<meta name="sp:mudancas" content="[^"]*Outra abertura/, 'o rodapé e o campo do portfólio também usam textos do aviso');
});

test('no painel, o texto sobre o LLM não sai sem dizer quem lê e quanto o objeto fica', () => {
  const erro = (...paragrafos) => conferir('privacidade.escrita.texto.pt', paragrafos).erros?.[''];
  assert.equal(erro('Quem lê: {servico}.', 'Fica {dias}.'), undefined);
  assert.match(erro('Um LLM lê.', 'Fica {dias}.'), /^Falta \{servico\}/);
  assert.match(erro('Quem lê: {servico}.'), /^Falta \{dias\}/);
  for (const ruim of ['{serviço}', '{n}', '{', '}']) assert.match(erro(`{servico} {dias} ${ruim}`), /^Entre chaves, só \{servico\} e \{dias\}/, ruim);
  assert.match(erro(), /Falta escrever/);
});
