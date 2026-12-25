// Peças para os testes: relógio que anda quando mandado e um LLM de mentira que conta as chamadas.
import { criarApp } from '../app.js';
import { abrirBanco } from '../banco.js';
import { lerConfig } from '../config.js';
import { criarDesejos } from '../desejos.js';
import { criarLimites } from '../limites.js';
import { criarAtual } from '../llm/atual.js';
import { criarPainel } from '../painel/index.js';
import { criarVigia } from '../vigia.js';
import { criarVisitantes } from '../visitantes.js';

export const HORA = 3600 * 1000, DIA = 24 * HORA;
export const CAIXA = { partes: [{ tipo: 'caixa', dim: [1, 1, 1] }] };
export const ok = (conceito, rotulos = {}) => ({ status: 'ok', conceito, rotulos: { pt: conceito, en: conceito, es: conceito, zh: conceito, ...rotulos } });

/**
 * respostas: texto → JSON de normalização; gerar(conceito, n) → JSON da geometria (ou lança);
 * escrever(o que o painel mandou, n) → JSON da tradução ou das sugestões (ou lança, ou undefined para "não quero").
 */
export function provedorFalso({ respostas = {}, gerar = () => CAIXA, vetores = null, escrever = () => ({}), custo = 0.0001, custoMaximo = 0.001 } = {}) {
  const chamadas = { normalizar: [], gerar: [], vetor: [], escrever: [] };
  return {
    nome: 'falso', versao: 'v1', vetorModelo: vetores ? 'vetor-falso' : null, chamadas,
    custoMaximo: { normalizar: custoMaximo, gerar: custoMaximo, vetor: 0 },
    quanto: () => custoMaximo,
    async normalizar(texto, _idioma) { chamadas.normalizar.push(texto); return { json: respostas[texto] ?? ok(texto.toLowerCase()), custo }; },
    async gerar(conceito) { chamadas.gerar.push(conceito); return { json: await gerar(conceito, chamadas.gerar.length), custo }; },
    async vetor(texto) { chamadas.vetor.push(texto); return { vetor: Float32Array.from(vetores(texto)), custo: 0 }; },
    async escrever({ usuario, ...pergunta }) {
      const dados = JSON.parse(usuario);
      chamadas.escrever.push({ ...pergunta, dados });
      const escrito = await escrever(dados, chamadas.escrever.length);
      return { json: escrito ?? null, custo, recusa: escrito === undefined };
    },
  };
}

export const json = (status, corpo, headers) => new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status, headers });
/**
 * Um serviço compatível com o da OpenAI, no lugar do fetch, para a tela em que o dono escolhe o LLM.
 * `s.falha(url, corpo)`, se devolver algo, responde no lugar dele. `s.pedidos` guarda o que chegou.
 */
export function servicoFalso() {
  const pedidos = [], s = { pedidos, falha: () => null };
  const conversar = (sistema, usuario) => {
    if (!sistema.startsWith('A visitor')) return CAIXA;
    const conceito = JSON.parse(usuario).texto.split(' ').at(-1);
    return { assunto: 'thing', conceito, rotulos: { pt: conceito, en: conceito, es: conceito, zh: conceito } };
  };
  s.fetch = async (url, { headers, body }) => {
    const corpo = body && JSON.parse(body), chave = headers.Authorization?.slice(7) ?? headers['x-api-key'] ?? null;
    pedidos.push({ url, chave, corpo });
    const falha = await s.falha(url, corpo);
    if (falha instanceof Error) throw falha;
    if (falha) return falha;
    if (url.endsWith('/models')) return json(200, { data: [{ id: 'gpt-6-luna' }, { id: 'modelo-sem-preco' }, { id: 'text-embedding-3-small' }, { id: 'whisper-1' }] });
    if (url.endsWith('/embeddings')) return json(200, { data: [{ index: 0, embedding: [1, 0] }], usage: { prompt_tokens: 10 } });
    const texto = JSON.stringify(conversar(corpo.system ?? corpo.messages[0].content, corpo.messages.at(-1).content));
    if (url.endsWith('/messages')) return json(200, { content: [{ type: 'text', text: texto }], stop_reason: 'end_turn', usage: { input_tokens: 1000, output_tokens: 100 } });
    return json(200, { choices: [{ message: { content: texto }, finish_reason: 'stop' }], usage: { prompt_tokens: 1000, completion_tokens: 100 } });
  };
  return s;
}

/** `provedor` faz as vezes do LLM até o painel escolher outro; `deps.fetch`, as do serviço que o painel escolher. */
export function montar({ env = {}, provedor = provedorFalso(), banco = abrirBanco(':memory:'), copias = { emDia: () => true, ultimaEm: () => null }, inicio = Date.UTC(2026, 11, 23, 12), deps } = {}) {
  const relogio = { t: inicio };
  const agora = () => relogio.t;
  const config = lerConfig({ PROVEDOR: 'simulado', ...env });
  const limites = criarLimites({ banco, limites: config.limites, agora });
  const llm = criarAtual({ config, banco, simulado: provedor, deps });
  const desejos = criarDesejos({ config, banco, limites, provedor: llm.provedor, agora });
  const visitantes = criarVisitantes({ banco, limites, desejos, agora });
  const vigia = criarVigia({ desejos, limites, visitantes, copias, provedor: llm.provedor, provar: true, agora });
  const painel = criarPainel({ config, banco, limites, desejos, visitantes, vigia, copias, llm, agora, deps });
  const criar = async (texto, ip = '203.0.113.1', idioma = 'pt') => {
    const r = await desejos.normalizar({ texto, idioma, ip });
    return r.pedido ? { ...r, objeto: await desejos.gerar(r.pedido) } : r;
  };
  return { config, banco, limites, llm, desejos, visitantes, vigia, painel, provedor, relogio, criar, vivos: () => JSON.parse(desejos.universo().corpo) };
}

/** O servidor, com o dono já dentro do painel. `pedir` devolve [código, resposta, resposta inteira]. */
export async function subirPainel(opcoes) {
  const s = montar(opcoes), app = await criarApp(s);
  let cookie = '';
  const pedir = async (method, url, payload, headers = {}) => {
    const r = await app.inject({ method, url: `/api/admin${url}`, payload, headers: { cookie, ...headers } });
    return [r.statusCode, r.body && r.json(), r];
  };
  const entrar = async (senha = s.painel.acesso.trocarSenha()) => {
    const [, , r] = await pedir('POST', '/sessao', { senha });
    cookie = r.headers['set-cookie']?.split(';')[0] ?? '';
    return senha;
  };
  await entrar();
  const situacao = async (conceito) => (await pedir('GET', '/orbitas'))[1].itens.find((i) => i.conceito === conceito)?.situacao;
  return { ...s, app, pedir, entrar, situacao, noSite: () => s.vivos().map((o) => o.conceito) };
}
