// O LLM que o dono escolhe pelo painel: a lista de modelos, o teste, a troca com o site no ar e onde a chave não pode aparecer.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { abrirBanco } from '../banco.js';
import { criarSimulado } from '../llm/simulado.js';
import { CAIXA, montar, provedorFalso, subirPainel as subir } from './apoio.js';

const pasta = mkdtempSync(join(tmpdir(), 'escolha-'));
test.after(() => rmSync(pasta, { recursive: true, force: true }));

const CHAVE = 'sk-do-painel-0123456789', DO_ENV = 'sk-do-env-9876543210';
const json = (status, corpo, headers) => new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status, headers });
/** Um serviço compatível com o da OpenAI. `s.falha(url, corpo)`, se devolver algo, responde no lugar dele. */
function servicoFalso() {
  const pedidos = [], s = { pedidos, falha: () => null };
  const conversar = ({ messages: [{ content: sistema }, { content: usuario }] }) => {
    if (!sistema.startsWith('A visitor')) return CAIXA;
    const conceito = JSON.parse(usuario).texto.split(' ').at(-1);
    return { assunto: 'thing', conceito, rotulos: { pt: conceito, en: conceito, es: conceito, zh: conceito } };
  };
  s.fetch = async (url, { headers, body }) => {
    const corpo = body && JSON.parse(body), chave = headers.Authorization?.slice(7) ?? headers['x-api-key'] ?? null;
    pedidos.push({ url, chave, corpo });
    const falha = s.falha(url, corpo);
    if (falha instanceof Error) throw falha;
    if (falha) return falha;
    if (url.endsWith('/models')) return json(200, { data: [{ id: 'gpt-6-luna' }, { id: 'modelo-sem-preco' }, { id: 'text-embedding-3-small' }, { id: 'whisper-1' }] });
    if (url.endsWith('/embeddings')) return json(200, { data: [{ index: 0, embedding: [1, 0] }], usage: { prompt_tokens: 10 } });
    return json(200, { choices: [{ message: { content: JSON.stringify(conversar(corpo)) }, finish_reason: 'stop' }], usage: { prompt_tokens: 1000, completion_tokens: 100 } });
  };
  return s;
}
const OPENAI = { servico: 'openai', protocolo: 'chat', chave: CHAVE };
const LUNA = { modelo: 'gpt-6-luna', vetorModelo: '', esforco: 'none', precos: { entrada: 0.125, saida: 0.5, vetor: 0 } };
const proprio = (endereco, mais) => ({ servico: 'outro', protocolo: 'chat', endereco, ...mais });
const subirCom = async (opcoes = {}) => { const servico = servicoFalso(); return { servico, ...await subir({ deps: { fetch: servico.fetch }, ...opcoes }) }; };

test('do começo ao fim: a lista, o teste, o LLM em uso, voltar e desfazer', async () => {
  const { servico, pedir, criar, llm, banco, noSite, limites } = await subirCom({ provedor: criarSimulado() });
  await criar('um foguete');
  const [, antes] = await pedir('GET', '/llm');
  assert.deepEqual([antes.origem, antes.nome, antes.conexao, antes.doEnv, antes.chaves], ['simulado', 'simulado', null, null, []]);
  assert.ok(antes.servicos.length > 9 && antes.protocolos.length === 4);

  const [, lista] = await pedir('POST', '/llm/modelos', OPENAI);
  assert.deepEqual(lista, { endereco: 'https://api.openai.com/v1', modelos: [
    { id: 'gpt-6-luna', nome: 'gpt-6-luna', tipo: 'texto', precos: { entrada: 0.125, saida: 0.5 } },
    { id: 'modelo-sem-preco', nome: 'modelo-sem-preco', tipo: 'texto', precos: null },
    { id: 'text-embedding-3-small', nome: 'text-embedding-3-small', tipo: 'vetor', precos: { entrada: 0.02, saida: 0 } },
  ] });
  assert.deepEqual([llm.origem(), servico.pedidos.at(-1).chave], ['simulado', CHAVE], 'ver a lista não muda nada');

  const [codigo, usando] = await pedir('POST', '/llm/testar', { ...OPENAI, ...LUNA, vetorModelo: 'text-embedding-3-small', precos: { ...LUNA.precos, vetor: 0.02 } });
  assert.deepEqual([codigo, usando.origem, usando.nome, usando.falsos], [200, 'painel', 'openai/gpt-6-luna', 1]);
  assert.deepEqual([usando.prova.rotulos.pt, usando.prova.geometria.partes.length, Object.keys(usando.prova.ms)], ['melancia', 1, ['normalizar', 'gerar']]);
  assert.ok(Math.abs(usando.prova.custo - (2 * (1000 * 0.125 + 100 * 0.5) + 10 * 0.02) / 1e6) < 1e-12);
  assert.ok(Math.abs(limites.gastoHoje() - usando.prova.custo) < 1e-12, 'o teste conta no teto do dia');
  assert.deepEqual(usando.chaves, [{ de: 'https://api.openai.com', fim: '6789' }]);
  assert.deepEqual(noSite(), [], 'o que o simulado inventou não fica no ar ao lado do que é de verdade');
  assert.equal((await criar('a kite')).objeto.conceito, 'kite');
  assert.deepEqual([banco.modeloPorConceito('kite').origem, banco.modeloPorConceito('kite').vetor_modelo], ['openai/gpt-6-luna', 'text-embedding-3-small']);

  const [, doEnv] = await pedir('DELETE', '/llm');
  assert.deepEqual([doEnv.origem, doEnv.chaves, banco.llm()], ['simulado', [], null], 'a chave sai junto');
  const [, devolvido] = await pedir('POST', '/llm/desfazer', { id: doEnv.desfazer });
  assert.deepEqual([devolvido.origem, devolvido.nome], ['painel', 'openai/gpt-6-luna']);
  assert.deepEqual((await pedir('POST', '/llm/desfazer', { id: doEnv.desfazer })).slice(0, 2), [410, { erro: 'tarde_demais' }]);
});

test('a chave não volta para o navegador, e no servidor só está no banco, que ninguém mais lê', async () => {
  const caminho = join(pasta, 'chave.db'), s = await subirCom({ banco: abrirBanco(caminho) });
  const respostas = [];
  const pedir = async (...a) => { const [codigo, corpo, inteira] = await s.pedir(...a); respostas.push(JSON.stringify([inteira.headers, corpo])); return [codigo, corpo]; };
  await pedir('POST', '/llm/modelos', OPENAI);
  await pedir('POST', '/llm/testar', { ...OPENAI, ...LUNA });
  await pedir('GET', '/llm'); await pedir('GET', '/resumo'); await pedir('GET', '/orbitas');
  s.servico.falha = () => json(401, { error: { message: `Incorrect API key provided: ${CHAVE}` } });
  assert.deepEqual(await pedir('POST', '/llm/testar', { ...OPENAI, ...LUNA }), [502, { erro: 'llm', porque: 'chave', dito: 'Incorrect API key provided: …' }]);
  assert.ok(respostas.every((r) => !r.includes(CHAVE)));

  for (const parte of ['', '-wal', '-shm']) assert.equal(statSync(caminho + parte).mode & 0o777, 0o600, `portal.db${parte}`);
  const tem = () => ['', '-wal'].some((parte) => readFileSync(caminho + parte).includes(CHAVE));
  assert.equal(tem(), true);
  await pedir('DELETE', '/llm');
  assert.equal(tem(), false, 'ao sair, ela é zerada no arquivo');
  s.banco.fechar();
});

test('um banco que já existia aberto para todos é trancado ao subir', () => {
  const caminho = join(pasta, 'velho.db');
  writeFileSync(caminho, '', { mode: 0o644 });
  abrirBanco(caminho).fechar();
  assert.equal(statSync(caminho).mode & 0o777, 0o600);
});

test('a chave guardada só vai para o servidor a que pertence', async () => {
  const { servico, pedir } = await subirCom();
  await pedir('POST', '/llm/testar', { ...proprio('https://llm.exemplo/v1', { chave: CHAVE }), ...LUNA });
  const semDigitar = async (corpo) => { const [codigo, r] = await pedir('POST', '/llm/modelos', corpo); return [codigo, r.erro, servico.pedidos.at(-1)]; };
  const [, , mesma] = await semDigitar(proprio('https://llm.exemplo/outro/v1'));
  assert.deepEqual([mesma.url, mesma.chave], ['https://llm.exemplo/outro/v1/models', CHAVE], 'mesmo servidor, outro caminho');
  for (const endereco of ['https://llm.exemplo:8443/v1', 'https://llm.exemplo.com/v1', 'https://x.llm.exemplo/v1', 'http://localhost:11434/v1']) {
    const [codigo, , pedido] = await semDigitar(proprio(endereco));
    assert.deepEqual([codigo, pedido.url, pedido.chave], [200, `${endereco}/models`, null], endereco);
  }
  const quantos = servico.pedidos.length;
  assert.deepEqual((await semDigitar({ servico: 'anthropic', protocolo: 'anthropic' })).slice(0, 2), [400, 'falta_chave']);
  assert.equal(servico.pedidos.length, quantos);
  await semDigitar({ ...OPENAI, endereco: 'https://atacante.exemplo/v1' });
  assert.equal(servico.pedidos.at(-1).url, 'https://api.openai.com/v1/models', 'o endereço de um serviço pronto não vem do navegador');
});

test('a chave do .env serve para trocar só o modelo, sem ficar copiada no banco', async () => {
  const env = { PROVEDOR: 'openai', LLM_API_KEY: DO_ENV }, banco = abrirBanco(':memory:');
  const s = await subirCom({ env, banco });
  const [, antes] = await s.pedir('GET', '/llm');
  assert.deepEqual([antes.origem, antes.nome, antes.doEnv, antes.chaves], ['env', 'openai/gpt-6-luna', { servico: 'openai', modelo: 'gpt-6-luna' }, [{ de: 'https://api.openai.com', fim: '3210', doEnv: true }]]);
  const [codigo, r] = await s.pedir('POST', '/llm/testar', { servico: 'openai', protocolo: 'chat', ...LUNA, modelo: 'gpt-5-mini' });
  assert.deepEqual([codigo, r.nome, s.servico.pedidos.at(-1).chave, 'chave' in banco.llm()], [200, 'openai/gpt-5-mini', DO_ENV, false]);

  const nome = (outro) => montar({ env: { ...env, ...outro }, banco }).llm;
  assert.equal(nome({}).provedor().nome, 'openai/gpt-5-mini', 'reiniciou: continua');
  assert.equal(nome({ LLM_API_KEY: 'sk-nova-no-env' }).provedor().conexao.chave, 'sk-nova-no-env', 'trocada no .env, vale a nova');
  const mudou = nome({ PROVEDOR: 'opencode-go' });
  assert.deepEqual([mudou.origem(), mudou.provedor().nome], ['env', 'opencode-go/gpt-6-luna'], 'a do .env agora é de outro serviço, e não vai para o de antes');
});

test('o que não dá certo diz por quê, e o LLM em uso continua o mesmo', async () => {
  const s = await subirCom();
  const testar = async (falha, mais) => { s.servico.falha = falha; return s.pedir('POST', '/llm/testar', { ...OPENAI, ...LUNA, ...mais }).then(([codigo, r]) => [codigo, r.erro, r.porque, r.dito]); };
  const erro = (status, message) => () => json(status, message && { error: { message } }, { 'retry-after': '99' });
  const casos = [
    [erro(401, 'no key'), 'chave'], [erro(403, 'no key'), 'chave'], [erro(402, 'no credits'), 'saldo'], [erro(404, 'no model'), 'nao_existe'], [erro(429, 'slow down'), 'limite'],
    [erro(503, 'overloaded'), 'servico'], [erro(418, 'teapot'), 'recusou'], [erro(400, 'model `gpt-6-luna` is retired'), 'recusou'],
  ];
  for (const [falha, porque] of casos) { const r = await testar(falha); assert.deepEqual(r.slice(0, 3), [502, 'llm', porque], porque); assert.ok(r[3], 'com o que o serviço disse'); }
  const rede = (nome, code) => () => Object.assign(new Error('x', { cause: { code } }), { name: nome });
  assert.deepEqual(await testar(rede('TimeoutError')), [502, 'llm', 'demorou', '']);
  assert.deepEqual(await testar(rede('TypeError', 'ECONNREFUSED')), [502, 'llm', 'sem_resposta', '']);
  assert.deepEqual(await testar(() => new Response(null, { status: 302, headers: { Location: 'https://outro.exemplo' } })), [502, 'llm', 'redireciona', '']);
  assert.deepEqual(await testar(() => json(200, '<html>')), [502, 'llm', 'nao_e_llm', '']);
  assert.deepEqual(await testar(() => json(200, { choices: [{ message: { content: 'Claro! Uma melancia.' } }] })), [502, 'llm', 'nao_entendeu', '']);
  assert.deepEqual(await testar((_url, corpo) => (corpo.messages[0].content.startsWith('A visitor') ? null : json(200, { choices: [{ message: { content: '{"partes":[]}' } }] }))), [502, 'llm', 'nao_desenhou', '']);

  const nenhuma = () => null, corpos = [
    [{ modelo: 'a b' }, 'modelo_estranho'], [{ modelo: '../../x' }, 'modelo_estranho'], [{ vetorModelo: '?x=1' }, 'modelo_estranho'], [{ protocolo: 'gemini' }, 'protocolo'],
    [{ chave: 'com\nquebra' }, 'chave_estranha'], [{ chave: 'açaí' }, 'chave_estranha'], [{ chave: '' }, 'falta_chave'],
    [proprio('exemplo.com'), 'endereco_invalido'], [proprio('http://exemplo.com/v1'), 'endereco_sem_https'], [proprio('http://169.254.169.254/v1'), 'endereco_proibido'],
  ];
  const antes = s.servico.pedidos.length;
  for (const [mais, motivo] of corpos) assert.deepEqual((await testar(nenhuma, mais)).slice(0, 2), [400, motivo], motivo);
  for (const ruim of [{ esforco: 'max' }, { precos: { entrada: -1, saida: 1, vetor: 0 } }, { precos: { entrada: 1 } }, { servico: 'constructor' }]) assert.deepEqual((await testar(nenhuma, ruim)).slice(0, 2), [400, 'pedido_invalido'], JSON.stringify(ruim));
  assert.equal(s.servico.pedidos.length, antes, 'nada disso chega a um serviço');
  assert.deepEqual([s.llm.origem(), s.banco.llm()], ['simulado', null]);
});

test('sem verba, o teste não pergunta nada; e um LLM de graça não precisa dela', async () => {
  const s = await subirCom({ env: { TETO_DIARIO_USD: '0' } });
  assert.deepEqual((await s.pedir('POST', '/llm/testar', { ...OPENAI, ...LUNA })).slice(0, 2), [409, { erro: 'teto' }]);
  assert.equal(s.servico.pedidos.length, 0);
  const local = { servico: 'ollama', protocolo: 'chat', endereco: 'http://localhost:11434/v1', ...LUNA, modelo: 'qwen3:4b', precos: { entrada: 0, saida: 0, vetor: 0 } };
  const [codigo, r] = await s.pedir('POST', '/llm/testar', local);
  assert.deepEqual([codigo, r.nome, r.prova.custo, s.servico.pedidos[0].chave], [200, 'ollama/qwen3:4b', 0, null]);
  assert.equal((await s.criar('a kite')).status, 'ok');
});

test('a lista acha o caminho que falta no endereço, e na rede de casa tudo é de graça', async () => {
  const s = await subirCom();
  s.servico.falha = (url) => (url === 'http://192.168.0.7:1234/v1/models' ? null : json(url.startsWith('http://192') ? 200 : 404, '<html>'));
  const [, r] = await s.pedir('POST', '/llm/modelos', proprio('http://192.168.0.7:1234/'));
  assert.deepEqual([r.endereco, r.modelos[0]], ['http://192.168.0.7:1234/v1', { id: 'gpt-6-luna', nome: 'gpt-6-luna', tipo: 'texto', precos: { entrada: 0, saida: 0 } }]);
  assert.deepEqual((await s.pedir('POST', '/llm/modelos', proprio('https://llm.exemplo'))).slice(0, 2), [502, { erro: 'llm', porque: 'nao_existe', dito: '' }]);
  assert.deepEqual(s.servico.pedidos.slice(-2).map((p) => p.url), ['https://llm.exemplo/models', 'https://llm.exemplo/v1/models']);
  s.servico.falha = () => json(200, { data: [] });
  assert.deepEqual((await s.pedir('POST', '/llm/modelos', proprio('https://llm.exemplo/v1')))[1], { endereco: 'https://llm.exemplo/v1', modelos: [] });
  s.servico.falha = () => null;
  await s.pedir('POST', '/llm/modelos', { servico: 'opencode-go', protocolo: 'gemini', chave: CHAVE });
  assert.equal(s.servico.pedidos.at(-1).url, 'https://opencode.ai/inference/go/openai/v1/models', 'este só tem uma lista, para todos os formatos');
});

test('sem LLM nenhum, o site sobe e avisa; escolher um no painel resolve na hora', async () => {
  const s = await subirCom({ env: { PROVEDOR: 'openai', NODE_ENV: 'production' } });
  const avisos = async () => (await s.app.inject('/api/avisos')).json().avisos;
  const desejar = async () => { const r = await s.app.inject({ method: 'POST', url: '/api/normalizar', payload: { texto: 'a kite', idioma: 'en' } }); return [r.statusCode, r.json().status ?? r.json().erro]; };
  assert.equal(s.llm.origem(), 'nenhum');
  assert.deepEqual(await desejar(), [502, 'sem_resposta']);
  await s.vigia.ronda();
  assert.deepEqual(await avisos(), ['llm']);
  assert.equal((await s.pedir('GET', '/resumo'))[1].llm.nome, 'nenhum');
  await s.pedir('POST', '/llm/testar', { ...OPENAI, ...LUNA });
  assert.deepEqual([await avisos(), await desejar()], [[], [200, 'ok']]);
  assert.equal((await s.pedir('GET', '/resumo'))[1].llm.provadoEm, s.relogio.t);
});

test('quem pediu antes da troca é atendido até o fim pelo mesmo LLM', async () => {
  let entender;
  const antigo = provedorFalso({ vetores: () => [1, 0] }), { normalizar } = antigo;
  const pausa = new Promise((f) => { entender = f; });
  antigo.normalizar = async (...a) => { await pausa; return normalizar(...a); };
  const s = await subirCom({ provedor: antigo });
  const pedido = s.criar('manga');
  await s.pedir('POST', '/llm/testar', { ...OPENAI, ...LUNA });
  const perguntas = s.servico.pedidos.length;
  entender();
  assert.equal((await pedido).status, 'ok');
  assert.deepEqual([s.banco.modeloPorConceito('manga').origem, s.banco.modeloPorConceito('manga').vetor_modelo], ['falso', 'vetor-falso']);
  assert.equal(s.servico.pedidos.length, perguntas);
  await s.criar('a kite', '198.51.100.7');
  assert.equal(s.banco.modeloPorConceito('kite').origem, 'openai/gpt-6-luna', 'e quem pede depois, pelo novo');
});

test('um LLM lento, que o teste mediu, ganha mais tempo', async () => {
  const { banco, pedir, servico } = await subirCom();
  const original = performance.now; let passou = 0;
  servico.falha = () => { passou += 11_000; return null; };
  performance.now = () => original.call(performance) + passou;
  try { await pedir('POST', '/llm/testar', { ...OPENAI, ...LUNA }); } finally { performance.now = original; }
  assert.equal(banco.llm().lento, true);
  servico.falha = () => null;
  await pedir('POST', '/llm/testar', { ...OPENAI, ...LUNA });
  assert.equal(banco.llm().lento, false);
});
