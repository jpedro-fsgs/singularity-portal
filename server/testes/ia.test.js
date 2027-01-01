// A IA do painel usa sempre o OpenCode Go, com a chave dela, e nunca a do LLM que atende os visitantes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { json, servicoFalso, subirPainel } from './apoio.js';

const CHAVE = 'chave-do-opencode-1234', GO = 'https://opencode.ai/inference/go/openai/v1';
const DO_SITE = { PROVEDOR: 'openai', LLM_API_KEY: 'chave-do-site-abcdef' };
const TEXTO = { textos: [{ campo: 'tagline', linhas: ['Frase nova.'], para: ['en'] }] };
/** O serviço responde ao teste e às traduções; o resto é o de sempre. */
function servico() {
  const s = servicoFalso();
  const dizer = (v) => json(200, { choices: [{ message: { content: JSON.stringify(v) }, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 10 } });
  s.falha = (_, corpo) => {
    const sistema = corpo?.messages?.[0].content ?? '';
    if (sistema.startsWith('Reply with the JSON object {"ok"')) return dizer({ ok: true });
    return sistema.startsWith('You translate') ? dizer({ texts: [{ id: 0, lines: ['New line.'] }] }) : null;
  };
  return s;
}
const subir = async (env, falso = servico()) => ({ falso, ...(await subirPainel({ env, deps: { fetch: falso.fetch } })) });

test('sem a chave do OpenCode Go, o painel não usa a do site: diz o que falta', async () => {
  const { pedir, falso } = await subir(DO_SITE);
  assert.deepEqual((await pedir('GET', '/ia'))[1], { origem: 'nenhuma', modelo: 'gpt-6-luna', fim: '', padrao: 'gpt-6-luna' });
  for (const [rota, corpo] of [['/textos/traduzir', TEXTO], ['/textos/sugerir', { campo: 'tagline', linhas: [] }], ['/captcha/criar', { descricao: 'x' }], ['/orbitas', { texto: 'uma melancia' }]]) {
    assert.deepEqual((await pedir('POST', rota, corpo)).slice(0, 2), [409, { erro: 'sem_ia' }], rota);
  }
  assert.equal(falso.pedidos.length, 0);
});

test('com a chave do .env, tudo o que a IA faz no painel vai ao OpenCode Go, e o visitante continua com o LLM do site', async () => {
  const { pedir, falso, criar, limites } = await subir({ ...DO_SITE, PAINEL_LLM_API_KEY: CHAVE });
  assert.deepEqual((await pedir('GET', '/ia'))[1], { origem: 'env', modelo: 'gpt-6-luna', fim: '1234', padrao: 'gpt-6-luna' });
  assert.deepEqual((await pedir('POST', '/textos/traduzir', TEXTO))[1].textos, [{ n: 0, idioma: 'en', linhas: ['New line.'] }]);
  assert.equal((await pedir('POST', '/orbitas', { texto: 'uma melancia' }))[1].item.conceito, 'melancia');
  assert.ok(falso.pedidos.length >= 3 && falso.pedidos.every((p) => p.url.startsWith(GO) && p.chave === CHAVE), JSON.stringify(falso.pedidos.map((p) => p.url)));
  assert.ok(limites.gastoHoje() > 0);
  falso.pedidos.length = 0;
  await criar('um foguete');
  assert.ok(falso.pedidos.length && falso.pedidos.every((p) => p.url.startsWith('https://api.openai.com/') && p.chave === DO_SITE.LLM_API_KEY));
});

test('a chave digitada só fica depois de o modelo responder, não volta para o navegador e dá para esquecer', async () => {
  const { pedir, falso, banco } = await subir(DO_SITE);
  const [status, r, { body }] = await pedir('PUT', '/ia', { chave: ` Bearer ${CHAVE} `, modelo: 'gpt-6-luna' });
  assert.deepEqual([status, r.origem, r.fim], [200, 'painel', '1234']); assert.ok(r.custo > 0);
  assert.ok(!body.includes(CHAVE) && !(await pedir('GET', '/ia'))[2].body.includes(CHAVE));
  assert.equal(banco.ia().chave, CHAVE);
  assert.equal((await pedir('PUT', '/ia', { modelo: 'gpt-5-mini' }))[1].modelo, 'gpt-5-mini', 'troca só o modelo, com a mesma chave');
  assert.equal(falso.pedidos.at(-1).chave, CHAVE);

  falso.falha = () => json(401, { error: { message: `bad key outra-chave` } });
  assert.deepEqual((await pedir('PUT', '/ia', { chave: 'outra-chave', modelo: 'gpt-6-luna' })).slice(0, 2), [502, { erro: 'llm', porque: 'chave', dito: 'bad key …' }]);
  assert.equal(banco.ia().chave, CHAVE, 'a que funcionava continua');
  assert.equal((await pedir('DELETE', '/ia'))[1].origem, 'nenhuma');
  assert.equal(banco.ia(), null);
});

test('o que não dá para usar é recusado antes de gastar', async () => {
  const { pedir, falso } = await subir(DO_SITE), tentar = async (corpo) => (await pedir('PUT', '/ia', corpo)).slice(0, 2);
  assert.deepEqual(await tentar({ modelo: 'gpt-6-luna' }), [400, { erro: 'falta_chave' }]);
  assert.deepEqual(await tentar({ chave: 'não é', modelo: 'gpt-6-luna' }), [400, { erro: 'chave_estranha' }]);
  assert.deepEqual(await tentar({ chave: CHAVE, modelo: '../x' }), [400, { erro: 'modelo_estranho' }]);
  assert.equal(falso.pedidos.length, 0);
  assert.deepEqual(await tentar({ chave: CHAVE, modelo: 'modelo-sem-preco' }), [400, { erro: 'sem_preco' }]);
  assert.ok(falso.pedidos.every((p) => p.url.endsWith('/models')));
});

test('se o site já usa o OpenCode Go, a chave é a mesma; no modo simulado, a IA também é', async () => {
  const comGo = await subir({ PROVEDOR: 'opencode-go', LLM_API_KEY: CHAVE });
  assert.equal((await comGo.pedir('GET', '/ia'))[1].origem, 'site');
  assert.equal((await comGo.pedir('PUT', '/ia', { modelo: 'gpt-5-mini' }))[1].origem, 'site');
  assert.equal(comGo.banco.ia().chave, undefined, 'não guarda uma cópia');
  const simulado = await subir({});
  assert.equal((await simulado.pedir('GET', '/ia'))[1].origem, 'simulado');
  assert.equal((await simulado.pedir('POST', '/orbitas', { texto: 'uma melancia' }))[0], 200);
});
