// A conversa com o LLM: o que vai no pedido de cada formato, o que se lê da resposta e o que se faz quando o servidor recusa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { lerConfig } from '../config.js';
import { lerNormalizacao } from '../desejos.js';
import { ErroLLM, criarCliente, lerJson } from '../llm/cliente.js';
import { lerEndereco } from '../llm/endereco.js';
import { ASSUNTOS, ESQUEMA_NORMALIZAR } from '../llm/prompts.js';
import { jeitoInicial, PROTOCOLOS } from '../llm/protocolos.js';
import { criarProvedor } from '../llm/provedores.js';
import { lerModelo, precoDe, SERVICOS } from '../llm/servicos.js';

const resposta = (status, corpo, headers = {}) => new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status, headers });
const chat = (content, usage = { prompt_tokens: 1000, completion_tokens: 500 }) => ({ choices: [{ message: { content }, finish_reason: 'stop' }], usage });
const conexao = (protocolo = 'chat', mais = {}) => ({
  servico: 'outro', protocolo, endereco: 'https://llm.exemplo/v1', chave: 'sk-teste', modelo: 'm', vetorModelo: 'e', esforco: 'none',
  precos: { entrada: 1, saida: 2, vetor: 0.5 }, jeito: jeitoInicial(protocolo), ...mais,
});
/** `fila`: as respostas, na ordem. Um erro na fila é a rede caindo. */
function anotar(fila) {
  const pedidos = [];
  return { pedidos, fetch: async (url, o) => { pedidos.push({ url, ...o, corpo: o.body && JSON.parse(o.body) }); const r = fila.shift(); if (r instanceof Error) throw r; return r; } };
}
function cliente(c, ...fila) {
  const { pedidos, fetch } = anotar(fila), cli = criarCliente(c, { fetch });
  return { ...cli, pedidos, pedir: (mais) => cli.completarJson({ sistema: 's', usuario: 'u', nome: 'n', maxTokens: 10, timeoutMs: 5000, ...mais }) };
}
const ESQUEMA = { type: 'object', additionalProperties: false, required: ['a'], properties: { a: { type: 'integer' } } };

// ── os quatro formatos ──────────────────────────────────────────────────
const FORMATOS = {
  chat: {
    pronta: { choices: [{ message: { content: '{"a":1}' }, finish_reason: 'stop' }], usage: { prompt_tokens: 1000, completion_tokens: 500 } },
    cortada: { choices: [{ message: { content: '{"a":' }, finish_reason: 'length' }] },
    recusada: { choices: [{ message: { content: null, refusal: 'não posso' }, finish_reason: 'stop' }] },
    caminho: '/chat/completions', cabecalhos: { Authorization: 'Bearer sk-teste' },
    corpo: {
      model: 'm', messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }], max_tokens: 10, reasoning_effort: 'none',
      response_format: { type: 'json_schema', json_schema: { name: 'n', strict: true, schema: ESQUEMA } },
    },
  },
  responses: {
    pronta: { output: [{ type: 'reasoning', summary: [] }, { type: 'message', content: [{ type: 'output_text', text: '{"a":1}' }] }], usage: { input_tokens: 1000, output_tokens: 500 } },
    cortada: { output: [{ type: 'message', content: [{ type: 'output_text', text: '{"a":' }] }], incomplete_details: { reason: 'max_output_tokens' } },
    recusada: { output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'não posso' }] }] },
    caminho: '/responses', cabecalhos: { Authorization: 'Bearer sk-teste' },
    corpo: {
      model: 'm', input: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }], max_output_tokens: 10, store: false, reasoning: { effort: 'none' },
      text: { format: { type: 'json_schema', name: 'n', strict: true, schema: ESQUEMA } },
    },
  },
  anthropic: {
    pronta: { content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"a":1}' }], stop_reason: 'end_turn', usage: { input_tokens: 900, cache_read_input_tokens: 100, output_tokens: 500 } },
    cortada: { content: [{ type: 'text', text: '{"a":' }], stop_reason: 'max_tokens' },
    recusada: { content: [], stop_reason: 'refusal' },
    caminho: '/messages', cabecalhos: { 'x-api-key': 'sk-teste', 'anthropic-version': '2026-10-21' },
    corpo: { model: 'm', max_tokens: 10, system: 's', messages: [{ role: 'user', content: 'u' }], thinking: { type: 'disabled' }, output_config: { format: { type: 'json_schema', schema: ESQUEMA } } },
  },
  gemini: {
    pronta: { candidates: [{ content: { parts: [{ text: 'pensando', thought: true }, { text: '{"a":' }, { text: '1}' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 300, thoughtsTokenCount: 200 } },
    cortada: { candidates: [{ content: { parts: [{ text: '{"a":' }] }, finishReason: 'MAX_TOKENS' }] },
    recusada: { promptFeedback: { blockReason: 'SAFETY' } },
    caminho: '/models/m:generateContent', cabecalhos: { 'x-goog-api-key': 'sk-teste' },
    corpo: {
      systemInstruction: { parts: [{ text: 's' }] }, contents: [{ role: 'user', parts: [{ text: 'u' }] }],
      generationConfig: { maxOutputTokens: 10, responseMimeType: 'application/json', responseJsonSchema: ESQUEMA, thinkingConfig: { thinkingBudget: 0 } },
    },
  },
};

for (const [protocolo, f] of Object.entries(FORMATOS)) {
  test(`${protocolo}: o pedido, a resposta, o corte e a recusa`, async () => {
    const c = cliente(conexao(protocolo), resposta(200, f.pronta), resposta(200, f.cortada), resposta(200, f.recusada));
    const pronta = await c.pedir({ esquema: ESQUEMA }), [pedido] = c.pedidos;
    assert.deepEqual([pronta.json, pronta.corte, pronta.recusa, pronta.tokens], [{ a: 1 }, false, false, { entrada: 1000, saida: 500 }]);
    assert.ok(Math.abs(pronta.custo - 0.002) < 1e-12, 'preço da tabela × tokens');
    assert.deepEqual([pedido.url, pedido.method, pedido.redirect], [`https://llm.exemplo/v1${f.caminho}`, 'POST', 'manual']);
    assert.deepEqual(pedido.headers, { 'Content-Type': 'application/json', 'User-Agent': 'portal-api/1.0', ...f.cabecalhos }, 'a chave no lugar certo, e nada além do necessário');
    assert.deepEqual(pedido.corpo, f.corpo);
    const cortada = await c.pedir(), recusada = await c.pedir();
    assert.deepEqual([cortada.json, cortada.corte, recusada.json, recusada.recusa], [null, true, null, true]);
    assert.ok(cortada.custo > 0, 'sem saber os tokens, conta pelo tamanho do texto');
  });

  test(`${protocolo}: resposta sem pé nem cabeça não derruba nada`, async () => {
    for (const torta of [null, [], {}, 'oi', { choices: 1, output: 1, content: 1, candidates: 1 }, { choices: [null], output: [null], content: [null], candidates: [null] }, { data: 3, models: 3, embeddings: 3 }]) {
      const c = cliente(conexao(protocolo), resposta(200, JSON.stringify(torta)), resposta(200, JSON.stringify(torta)), resposta(200, JSON.stringify(torta)));
      assert.equal((await c.pedir()).json, null);
      assert.deepEqual(await c.modelos(), []);
      if (PROTOCOLOS[protocolo].vetores) await assert.rejects(c.vetores(['a']), ErroLLM);
    }
  });
}

test('sem raciocínio, sem esquema, sem JSON: só vai no pedido o que o servidor aceita', async () => {
  const corpo = async (protocolo, mais) => { const c = cliente(conexao(protocolo, mais), resposta(200, {})); await c.pedir({ esquema: ESQUEMA }); return c.pedidos[0].corpo; };
  const menos = (protocolo, mudanca) => ({ jeito: { ...jeitoInicial(protocolo), ...mudanca } });
  assert.deepEqual((await corpo('chat', menos('chat', { esquema: false }))).response_format, { type: 'json_object' });
  assert.deepEqual((await corpo('responses', menos('responses', { esquema: false }))).text, { format: { type: 'json_object' } });
  assert.deepEqual(Object.keys(await corpo('chat', { esforco: '', ...menos('chat', { esquema: false, objeto: false, limite: 'max_completion_tokens' }) })).sort(), ['max_completion_tokens', 'messages', 'model']);
  assert.deepEqual(Object.keys(await corpo('anthropic', { esforco: '', ...menos('anthropic', { esquema: false }) })).sort(), ['max_tokens', 'messages', 'model', 'system']);
  assert.deepEqual((await corpo('gemini', { esforco: '', ...menos('gemini', { objeto: false }) })).generationConfig, { maxOutputTokens: 10 });
  assert.deepEqual((await corpo('anthropic', { esforco: 'high' })).output_config.effort, 'high');
  assert.deepEqual((await corpo('gemini', { esforco: 'high' })).generationConfig.thinkingConfig, { thinkingLevel: 'HIGH' });
  assert.deepEqual((await corpo('responses', { esforco: 'high' })).reasoning, { effort: 'high' });
});

// ── o cliente ───────────────────────────────────────────────────────────
test('repete em 5xx e 429, não em 4xx, e marca o que pode ter sido cobrado', async () => {
  const instavel = cliente(conexao(), resposta(503, 'x'), resposta(200, chat('{"a":1}')));
  assert.deepEqual((await instavel.pedir()).json, { a: 1 }); assert.equal(instavel.pedidos.length, 2);
  const limitado = cliente(conexao(), resposta(429, 'x', { 'retry-after': '0.01' }), resposta(200, chat('{"a":2}')));
  assert.deepEqual((await limitado.pedir()).json, { a: 2 });
  const recusado = cliente(conexao(), resposta(401, 'não'));
  await assert.rejects(recusado.pedir(), (e) => e.status === 401 && !e.cobravel); assert.equal(recusado.pedidos.length, 1);
  const caiu = (code) => new TypeError('fetch failed', { cause: { code } });
  await assert.rejects(cliente(conexao(), caiu('ECONNRESET'), caiu('ECONNRESET')).pedir(), (e) => e.cobravel && e.message.includes('ECONNRESET'));
  await assert.rejects(cliente(conexao(), caiu('ENOTFOUND'), caiu('ECONNREFUSED')).pedir(), (e) => !e.cobravel, 'o pedido nem saiu daqui');
  await assert.rejects(cliente(conexao(), resposta(200, 'não é json')).pedir(), (e) => e.cobravel);
});

test('o motivo da recusa fica separado: para o log não vai nada do que o provedor escreveu', async () => {
  const motivo = async (corpo, status = 400) => cliente(conexao(), resposta(status, corpo)).pedir().then(() => null, (e) => { assert.equal(e.message, `HTTP ${status}`); return e.motivo; });
  assert.equal(await motivo({ error: { message: 'The model `x` does not exist', type: 'invalid_request_error' } }), 'The model `x` does not exist');
  assert.equal(await motivo([{ error: { code: 400, message: 'API key not valid.' } }]), 'API key not valid.', 'a Google às vezes manda dentro de uma lista');
  assert.equal(await motivo({ detail: [{ loc: ['body', 'reasoning_effort'], msg: 'Extra inputs are not permitted', input: 'o texto do visitante' }] }, 422), 'body.reasoning_effort: Extra inputs are not permitted');
  assert.equal(await motivo({ object: 'error', message: { detail: [{ loc: ['body', 'x'], msg: 'nope' }] } }), 'body.x: nope');
  assert.equal(await motivo({ error: 'model "x" not found' }), 'model "x" not found', 'Ollama');
  assert.equal(await motivo({ error: { message: `chave sk-teste\ninválida\u0007 ${'z'.repeat(400)}` } }), `chave … inválida ${'z'.repeat(283)}`, 'sem a chave, numa linha e curto');
  assert.equal(await motivo({ pedido: 'o texto do visitante' }), '');
  assert.equal(await motivo('<html>'), '');
});

test('a chave não segue um redirecionamento', async () => {
  const levou = [];
  const destino = createServer((req, r) => { levou.push(req.headers.authorization); r.end('{}'); }).listen(0, '127.0.0.1');
  await new Promise((f) => destino.once('listening', f));
  const origem = createServer((_req, r) => { r.writeHead(307, { Location: `http://127.0.0.1:${destino.address().port}/v1/chat/completions` }).end(); }).listen(0, '127.0.0.1');
  await new Promise((f) => origem.once('listening', f));
  const c = criarCliente(conexao('chat', { endereco: `http://127.0.0.1:${origem.address().port}/v1` }));
  await assert.rejects(c.completarJson({ sistema: 's', usuario: 'u', maxTokens: 10, timeoutMs: 3000 }), (e) => e.status === 307 && !e.cobravel);
  assert.deepEqual(levou, []);
  for (const s of [origem, destino]) { s.closeAllConnections(); s.close(); }
});

test('o custo que o provedor informa vale mais que a tabela', async () => {
  assert.equal((await cliente(conexao(), resposta(200, chat('{}', { opencode: { list_cost: 0.0042 } }))).pedir()).custo, 0.0042);
  assert.equal((await cliente(conexao('gemini'), resposta(200, { usageMetadata: { opencode: { list_cost: 0.0043 } } })).pedir()).custo, 0.0043);
});

test('OpenCode Go: a mesma sessão em todos os pedidos, e a chave do jeito dele em qualquer formato', async () => {
  const { sessao, bearer } = SERVICOS['opencode-go'];
  const c = cliente(conexao('anthropic', { sessao, bearer }), resposta(200, {}), resposta(200, {}));
  await c.pedir(); await c.pedir();
  const [a, b] = c.pedidos.map((p) => p.headers);
  assert.match(a[sessao], /^ses_/); assert.equal(a[sessao], b[sessao]);
  assert.deepEqual([a.Authorization, 'x-api-key' in a], ['Bearer sk-teste', false]);
});

test('vetores saem com norma 1 e na ordem certa', async () => {
  const c = cliente(conexao(), resposta(200, { data: [{ index: 1, embedding: [0, 5] }, { index: 0, embedding: [3, 4] }], usage: { prompt_tokens: 2000 } }));
  const r = await c.vetores(['a', 'b']), arredondar = (v) => [...v].map((x) => Number(x.toFixed(3)));
  assert.deepEqual(r.vetores.map(arredondar), [[0.6, 0.8], [0, 1]]);
  assert.ok(Math.abs(r.custo - 0.001) < 1e-12);
  const g = cliente(conexao('gemini'), resposta(200, { embeddings: [{ values: [3, 4] }] }));
  assert.deepEqual((await g.vetores(['a'])).vetores.map(arredondar), [[0.6, 0.8]]);
  assert.deepEqual([g.pedidos[0].url, g.pedidos[0].corpo], ['https://llm.exemplo/v1/models/e:batchEmbedContents', { requests: [{ model: 'models/e', content: { parts: [{ text: 'a' }] } }] }]);
  await assert.rejects(cliente(conexao(), resposta(200, { data: [] })).vetores(['a']));
});

test('lerJson tolera texto em volta e devolve null no resto', () => {
  assert.deepEqual(lerJson('Claro! {"a":{"b":2}} pronto'), { a: { b: 2 } });
  assert.deepEqual(lerJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(lerJson('<think>talvez {"a":9}, não</think>{"a":1}'), { a: 1 });
  for (const x of [undefined, '', 'sem json', '{"a":', '}{']) assert.equal(lerJson(x), null);
});

// ── o provedor: instruções, recusas e concessões ────────────────────────
test('o LLM diz o assunto, e quem decide o que passa é o servidor', async () => {
  const rotulos = { pt: 'coisa', en: 'thing', es: 'cosa', zh: '东西' };
  const decidir = async (assunto) => {
    const r = await criarProvedor(conexao(), { fetch: async () => resposta(200, chat(JSON.stringify({ assunto, conceito: 'thing', rotulos }))) }).normalizar('x', 'pt');
    return lerNormalizacao(r.json)?.status ?? null;
  };
  for (const [assunto, esperado] of Object.entries({ thing: 'ok', weapon: 'ok', dark: 'ok', intimate: 'ok', vice: 'ok', gibberish: 'gibberish', meta: 'meta', sexual: 'obsceno', hate: 'obsceno', cruelty: 'obsceno', crime: 'obsceno', insult: 'obsceno' })) assert.equal(await decidir(assunto), esperado, assunto);
  for (const fora of ['ok', 'constructor', 'toString', '', undefined]) assert.equal(await decidir(fora), null, `assunto fora da lista: ${fora}`);
  assert.deepEqual(ESQUEMA_NORMALIZAR.properties.assunto.enum, Object.keys(ASSUNTOS));
});

test('texto que a proteção do próprio modelo barra conta como recusado, não como defeito', async () => {
  for (const [protocolo, { recusada }] of Object.entries(FORMATOS)) {
    const r = await criarProvedor(conexao(protocolo), { fetch: async () => resposta(200, recusada) }).normalizar('x', 'pt');
    assert.deepEqual(lerNormalizacao(r.json), { status: 'obsceno' }, protocolo);
  }
});

/** Um servidor que recusa o que `regra` apontar no pedido: devolve o motivo, ou nada se aceita. */
function exigente(regra, protocolo = 'chat', mais = {}) {
  const corpos = [];
  const fetch = async (_url, o) => {
    const corpo = JSON.parse(o.body), motivo = regra(corpo);
    corpos.push(corpo);
    return motivo === undefined ? resposta(200, FORMATOS[protocolo].pronta) : resposta(400, { error: { message: motivo } });
  };
  return { corpos, p: criarProvedor(conexao(protocolo, mais), { fetch }) };
}

test('o que o servidor não conhece sai do pedido, e o que funcionou fica valendo', async () => {
  const antigo = exigente((c) => (c.reasoning_effort ? 'Unrecognized request argument supplied: reasoning_effort' : c.response_format?.type === 'json_schema' ? "response_format 'json_schema' is not supported" : undefined));
  await antigo.p.normalizar('x', 'pt');
  assert.deepEqual(antigo.corpos.map((c) => [c.reasoning_effort, c.response_format.type]), [['none', 'json_schema'], ['low', 'json_schema'], [undefined, 'json_schema'], [undefined, 'json_object']]);
  assert.deepEqual([antigo.p.conexao.esforco, antigo.p.conexao.jeito.esquema], ['', false]);
  await antigo.p.normalizar('y', 'pt'); await antigo.p.gerar('car');
  assert.equal(antigo.corpos.length, 6, 'da segunda vez em diante, vai direto');

  const novo = exigente((c) => ('max_tokens' in c ? "Unsupported parameter: 'max_tokens' is not supported with this model. Use 'max_completion_tokens' instead." : undefined));
  await novo.p.gerar('car');
  assert.deepEqual(novo.corpos.map((c) => [c.max_tokens, c.max_completion_tokens]), [[2500, undefined], [undefined, 2500]]);

  const soEsquema = exigente((c) => (c.response_format?.type === 'json_object' ? "'response_format.type' must be 'json_schema' or 'text'" : undefined)); // LM Studio
  await soEsquema.p.normalizar('x', 'pt'); await soEsquema.p.gerar('car');
  assert.deepEqual(soEsquema.corpos.map((c) => c.response_format?.type), ['json_schema', 'json_object', undefined]);
  assert.equal(soEsquema.p.conexao.jeito.esquema, true, 'o esquema continua: quem não serviu foi o outro');

  const pensa = exigente((c) => (c.thinking ? '"thinking.type.disabled" is not supported for this model' : undefined), 'anthropic');
  await pensa.p.gerar('car');
  assert.deepEqual(pensa.corpos.map((c) => [c.thinking?.type, c.output_config?.effort, c.max_tokens]), [['disabled', undefined, 2500], [undefined, 'low', 4500]], 'pensando, precisa de mais espaço');

  const apertado = exigente((c) => (c.max_tokens > 4096 ? 'max_tokens is too large: 6500. This model supports at most 4096 completion tokens' : undefined), 'chat', { esforco: '' });
  await apertado.p.gerar('car');
  assert.deepEqual(apertado.corpos.map((c) => c.max_tokens), [6500, 2500]);
});

test('sem pista no motivo, experimenta uma coisa de cada vez, até o servidor responder pela primeira vez', async () => {
  const mudo = exigente((c) => (c.response_format ? 'Bad Request' : undefined));
  await mudo.p.gerar('car');
  assert.equal(mudo.p.conexao.jeito.objeto, false);

  let quebrado = false;
  const depois = exigente(() => (quebrado ? 'Your prompt was flagged' : undefined), 'chat', { modelo: 'gpt-6-luna' }); // um nome que o motivo não cita
  await depois.p.gerar('car');
  quebrado = true;
  await assert.rejects(depois.p.gerar('x'), { status: 400 });
  assert.equal(depois.corpos.length, 2, 'uma recusa dessas é do texto: insistir não muda');

  const errado = exigente(() => 'model `m` is not available');
  await assert.rejects(errado.p.gerar('car'), { status: 400 });
  assert.equal(errado.corpos.length, 1, 'o motivo só cita o modelo');
  const nunca = exigente(() => '');
  await assert.rejects(nunca.p.gerar('car'), { status: 400 });
  assert.ok(nunca.corpos.length <= 8, 'e uma hora desiste');
});

test('o pior custo cresce com o raciocínio, e o que é de graça custa zero', () => {
  const maximo = (mais) => criarProvedor(conexao('chat', mais)).custoMaximo;
  assert.ok(Math.abs(maximo().gerar - (2600 * 1 + 2500 * 2) / 1e6) < 1e-12);
  assert.ok(Math.abs(maximo({ esforco: 'high' }).gerar - (2600 * 1 + 10_500 * 2) / 1e6) < 1e-12);
  assert.deepEqual(maximo({ precos: { entrada: 0, saida: 0, vetor: 0 }, vetorModelo: null }), { normalizar: 0, gerar: 0, vetor: 0 });
});

// ── serviços e modelos ──────────────────────────────────────────────────
test('a lista de modelos: preço, tipo e o que não serve', () => {
  const ler = (bruto) => { const m = lerModelo(bruto); return m && [m.id, m.nome, m.tipo, m.precos && [m.precos.entrada, m.precos.saida]]; };
  assert.deepEqual(ler({ id: 'gpt-6-luna', object: 'model' }), ['gpt-6-luna', 'gpt-6-luna', 'texto', [0.125, 0.5]], 'preço da tabela');
  assert.deepEqual(ler({ id: 'claude-haiku-4-5-20251001', display_name: 'Claude Haiku 4.5' }), ['claude-haiku-4-5-20251001', 'Claude Haiku 4.5', 'texto', [1, 5]], 'a data não muda o preço');
  assert.deepEqual(ler({ id: 'x/y:free', name: 'Y', pricing: { prompt: '0.00000015', completion: '0.0000006' }, architecture: { output_modalities: ['text'] } }), ['x/y:free', 'Y', 'texto', [0.15, 0.6]], 'OpenRouter, por token');
  assert.deepEqual(ler({ id: 'auto', pricing: { prompt: '-1', completion: '-1' } }), ['auto', 'auto', 'texto', null], '"depende" não é preço');
  assert.deepEqual(ler({ id: 't', type: 'chat', display_name: 'T', pricing: { input: 0.3, output: 1.2 } }), ['t', 'T', 'texto', [0.3, 1.2]], 'Together, por milhão');
  assert.deepEqual(ler({ id: 'g', type: 'chat', cost: { text: { input: { price: 0.1, cache: { write: { '30m': 0.125, '12h': 0.2 } } }, output: { price: 0.5 } } } }), ['g', 'g', 'texto', [0.125, 0.5]], 'OpenCode, com a gravação de cache');
  assert.deepEqual(ler({ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] }), ['gemini-2.5-flash', 'Gemini 2.5 Flash', 'texto', [0.3, 2.5]]);
  assert.deepEqual(ler({ name: 'models/gemini-embedding-001', supportedGenerationMethods: ['embedContent'] }), ['gemini-embedding-001', 'gemini-embedding-001', 'vetor', [0.15, 0]]);
  assert.deepEqual(ler({ id: 'mistral-small-latest', type: 'base', capabilities: { completion_chat: true } })?.[2], 'texto');
  assert.equal(ler({ id: 'text-embedding-3-small' })[2], 'vetor');
  const fora = [{ id: 'whisper-1' }, { id: 'gpt-image-2' }, { id: 'd', type: 'decision' }, { id: 'm', capabilities: { completion_chat: false } }, { id: 'i', architecture: { output_modalities: ['image'] } }, { name: 'models/v', supportedGenerationMethods: ['predict'] }, { id: '../../etc' }, { id: '<b>' }, { id: '' }, {}, null, 'x'];
  for (const x of fora) assert.equal(ler(x), null, JSON.stringify(x));
  assert.equal(precoDe('constructor'), null);
});

test('a lista vem em páginas e não se repete para sempre', async () => {
  const c = cliente(conexao('anthropic'), resposta(200, { data: [{ id: 'a' }], has_more: true, last_id: 'a' }), resposta(200, { data: [{ id: 'b' }, { id: 'a' }], has_more: false, last_id: 'b' }));
  assert.deepEqual((await c.modelos()).map((m) => m.id), ['a', 'b']);
  assert.deepEqual(c.pedidos.map((p) => [p.method, p.url.split('?')[1]]), [['GET', 'limit=1000'], ['GET', 'limit=1000&after_id=a']]);
  const semFim = criarCliente(conexao('gemini'), { fetch: async () => resposta(200, { models: [{ name: 'models/x' }], nextPageToken: 'x' }) });
  assert.equal((await semFim.modelos()).length, 1);
});

test('todo serviço pronto tem endereço https, fora os do computador do dono', () => {
  for (const [id, { enderecos, local, lista, modelo }] of Object.entries(SERVICOS)) {
    for (const [protocolo, url] of Object.entries(enderecos)) {
      assert.ok(PROTOCOLOS[protocolo], id);
      assert.deepEqual(lerEndereco(url), { endereco: url }, id);
      assert.equal(url.startsWith('http://localhost'), !!local, id);
    }
    if (lista) assert.ok(enderecos[lista], id);
    if (modelo) assert.ok(precoDe(modelo), id);
  }
  for (const id of Object.keys(SERVICOS)) assert.equal(lerConfig({ PROVEDOR: id, LLM_API_KEY: 'k', LLM_MODELO: 'x', EMBEDDING_MODELO: 'y', PRECO_ENTRADA: '1', PRECO_SAIDA: '1', PRECO_EMBEDDING: '1' }).llm.servico, id);
});

test('endereço de um LLM próprio: http só na rede de casa, e nunca onde as nuvens guardam credenciais', () => {
  const ler = (t) => { const r = lerEndereco(t); return r.erro ?? r.endereco; };
  assert.equal(ler('https://llm.exemplo.com/v1/'), 'https://llm.exemplo.com/v1');
  assert.equal(ler('https://llm.exemplo.com/v1/chat/completions'), 'https://llm.exemplo.com/v1', 'com a rota junto, como na documentação');
  assert.equal(ler('https://llm.exemplo.com'), 'https://llm.exemplo.com');
  for (const local of ['http://localhost:11434/v1', 'http://127.0.0.1:1234/v1', 'http://192.168.0.7:8000/v1', 'http://10.1.2.3/v1', 'http://100.100.1.1/v1', 'http://[::1]:8080/v1', 'http://[fd12::7]/v1', 'http://ollama:11434/v1', 'http://pc.local:1234/v1', 'http://host.docker.internal:11434/v1']) assert.equal(ler(local), local);
  for (const fora of ['http://llm.exemplo.com/v1', 'http://8.8.8.8/v1', 'http://172.32.0.1/v1', 'http://localhost.exemplo.com/v1', 'http://[2001:db8::1]/v1']) assert.equal(ler(fora), 'sem_https', fora);
  for (const nuvem of ['http://169.254.169.254/latest', 'https://169.254.169.254/v1', 'http://2852039166/v1', 'http://[::ffff:169.254.169.254]/v1', 'http://[fe80::1]/v1', 'http://[fd00:ec2::254]/v1', 'http://metadata.google.internal/v1', 'http://metadata/v1']) assert.equal(ler(nuvem), 'proibido', nuvem);
  for (const ruim of ['', 'exemplo.com/v1', 'ftp://exemplo.com', 'javascript:alert(1)', 'https://eu:senha@exemplo.com/v1', 'https://exemplo.com/v1?x=1', 'https://exemplo.com/v1#x']) assert.equal(ler(ruim), 'invalido', ruim);
});
