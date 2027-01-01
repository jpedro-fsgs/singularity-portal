// Configuração por variáveis de ambiente (ver .env.example). Falha cedo e diz o que falta.

import { jeitoInicial } from './llm/protocolos.js';
import { precoDe, SERVICOS } from './llm/servicos.js';
import { criarPorteiro } from './painel/porteiro.js';

export class ErroDeConfig extends Error {}

function numero(env, nome, padrao, { min = 0, max = Infinity, inteiro = false } = {}) {
  const bruto = env[nome];
  if (bruto === undefined || bruto.trim() === '') return padrao;
  const n = Number(bruto);
  if (!Number.isFinite(n) || n < min || n > max || (inteiro && !Number.isInteger(n))) {
    throw new ErroDeConfig(`${nome}=${bruto} é inválido (esperado: ${inteiro ? 'inteiro' : 'número'} de ${min} a ${max === Infinity ? '∞' : max}).`);
  }
  return n;
}

/** De quem aceitar X-Forwarded-For: IPs, CIDRs ou os nomes loopback, linklocal e uniquelocal, separados por vírgula. */
function proxy(valor = '') {
  const v = valor.trim();
  if (v === '' || v === 'false') return false;
  // "true" ou um número de saltos deixariam qualquer um forjar o próprio IP e furar o limite de criações
  if (v === 'true' || /^\d+$/.test(v)) throw new ErroDeConfig(`CONFIAR_PROXY=${v} não é aceito: informe a rede do proxy (ex.: loopback,uniquelocal).`);
  return v;
}

const separar = (valor = '') => valor.split(',').map((v) => v.trim().toLowerCase()).filter(Boolean);
/** Onde o painel atende. Ele não tem senha, então fica numa porta só dele, que por padrão só esta máquina alcança (ver server/painel/porteiro.js). */
function lerPainel(env, portaDoSite) {
  const painel = {
    porta: numero(env, 'PAINEL_PORTA', 3001, { min: 1, max: 65535, inteiro: true }),
    endereco: env.PAINEL_ENDERECO?.trim() || '127.0.0.1',
    redes: separar(env.PAINEL_REDES),
    nomes: separar(env.PAINEL_NOMES),
    ia: { chave: env.PAINEL_LLM_API_KEY?.trim() || '', modelo: env.PAINEL_LLM_MODELO?.trim() || undefined }, // a do OpenCode Go (ver server/painel/ia.js)
  };
  if (painel.porta === portaDoSite) throw new ErroDeConfig(`PAINEL_PORTA=${painel.porta} já é a porta do site: o painel precisa de outra, que não fique pública.`);
  if (painel.ia.modelo && !precoDe(painel.ia.modelo)) throw new ErroDeConfig(`Não sei o preço de ${painel.ia.modelo}: deixe PAINEL_LLM_MODELO vazio e escolha o modelo no painel.`);
  try { criarPorteiro(painel); } catch (e) { throw new ErroDeConfig(`PAINEL_REDES: ${e.message}`); }
  return painel;
}

/** O LLM do .env, na forma que server/llm/provedores.js entende. O do painel, quando há, vale mais (ver server/llm/atual.js). */
function lerLlm(env, servico, chave) {
  const { enderecos, limite, sessao, bearer, ...padrao } = SERVICOS[servico], [protocolo] = Object.keys(enderecos);
  const modelo = env.LLM_MODELO?.trim() || padrao.modelo, vetorModelo = env.EMBEDDING_MODELO?.trim() || padrao.vetorModelo || null;
  if (!modelo) throw new ErroDeConfig(`Falta LLM_MODELO: o ${padrao.nome} não tem um modelo padrão aqui.`);
  const precos = {
    entrada: numero(env, 'PRECO_ENTRADA', precoDe(modelo)?.entrada),
    saida: numero(env, 'PRECO_SAIDA', precoDe(modelo)?.saida),
    vetor: numero(env, 'PRECO_EMBEDDING', vetorModelo ? precoDe(vetorModelo)?.entrada : 0),
  };
  // sem preço não existe teto diário: melhor não subir do que gastar às cegas
  if (precos.entrada === undefined || precos.saida === undefined) {
    throw new ErroDeConfig(`Não sei o preço de ${modelo}: defina PRECO_ENTRADA e PRECO_SAIDA (US$ por 1 milhão de tokens).`);
  }
  if (precos.vetor === undefined) throw new ErroDeConfig(`Não sei o preço de ${vetorModelo}: defina PRECO_EMBEDDING.`);
  const endereco = env.LLM_BASE_URL?.trim().replace(/\/$/, '') || enderecos[protocolo];
  if (!URL.canParse(endereco)) throw new ErroDeConfig(`LLM_BASE_URL=${endereco} não é um endereço (ex.: https://exemplo.com/v1).`);
  return {
    servico, protocolo, endereco, chave, modelo, vetorModelo, precos,
    esforco: env.LLM_ESFORCO?.trim() ?? 'none', // vazio = não envia o parâmetro
    jeito: jeitoInicial(protocolo, limite),
    ...(sessao && { sessao }), ...(bearer && { bearer }),
  };
}

export function lerConfig(env = process.env) {
  const producao = env.NODE_ENV === 'production';
  const chave = env.LLM_API_KEY?.trim() || '';
  let provedor = env.PROVEDOR?.trim() || 'openai';
  if (provedor !== 'simulado' && !Object.hasOwn(SERVICOS, provedor)) {
    throw new ErroDeConfig(`PROVEDOR=${provedor} não existe. Use ${Object.keys(SERVICOS).join(', ')} ou simulado.`);
  }
  let aviso = null;
  if (provedor !== 'simulado' && !chave && !SERVICOS[provedor].local) { // o dono ainda pode escolher um LLM no painel
    aviso = producao ? 'sem LLM_API_KEY: se não houver um LLM configurado no painel, ninguém cria nada' : `sem LLM_API_KEY: usando o provedor simulado no lugar de "${provedor}"`;
    provedor = producao ? 'nenhum' : 'simulado';
  }
  const llm = provedor === 'simulado' || provedor === 'nenhum' ? null : lerLlm(env, provedor, chave);
  const porta = numero(env, 'PORTA', numero(env, 'PORT', 3000, { max: 65535, inteiro: true }), { max: 65535, inteiro: true });

  return {
    producao,
    aviso,
    provedor,
    llm,
    porta,
    endereco: env.ENDERECO?.trim() || '0.0.0.0',
    painel: lerPainel(env, porta),
    // geometrias simuladas não podem virar cache de produção: banco separado
    banco: env.BANCO?.trim() || (provedor === 'simulado' ? 'dados/simulado.db' : 'dados/portal.db'),
    confiarProxy: proxy(env.CONFIAR_PROXY),
    nivelLog: env.NIVEL_LOG?.trim() || 'info',
    atrasoSimulado: numero(env, 'ATRASO_SIMULADO_MS', 2500, { max: 60_000 }),
    limites: {
      criacoesPorHora: numero(env, 'CRIACOES_POR_HORA', 3, { inteiro: true }),
      desejosPorHora: numero(env, 'DESEJOS_POR_HORA', 30, { inteiro: true }),
      tetoDiarioUsd: numero(env, 'TETO_DIARIO_USD', 2),
      objetosPorPessoa: numero(env, 'OBJETOS_POR_PESSOA', 5, { min: 1, max: 20, inteiro: true }),
      maxObjetos: numero(env, 'MAX_OBJETOS', 100, { min: 1, max: 500, inteiro: true }),
      vidaMs: numero(env, 'DIAS_DE_VIDA', 7, { min: 0.01, max: 365 }) * 24 * 3600 * 1000,
    },
    semelhancaMinima: numero(env, 'SEMELHANCA_MINIMA', 0.86, { max: 1 }),
  };
}
