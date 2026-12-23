// Configuração por variáveis de ambiente (ver .env.example). Falha cedo e diz o que falta.

// Preços em US$ por 1 milhão de tokens. A entrada do gpt-6-luna já conta a gravação de cache (1,25×),
// para o teto diário errar para cima. Outro modelo: definir PRECO_ENTRADA e PRECO_SAIDA.
const PRECOS = {
  'gpt-6-luna': { entrada: 0.125, saida: 0.5 },
  'text-embedding-3-small': { entrada: 0.02 },
};

const PROVEDORES = {
  openai: { baseUrl: 'https://api.openai.com/v1', cabecalhoSessao: null },
  'opencode-go': { baseUrl: 'https://opencode.ai/inference/go/openai/v1', cabecalhoSessao: 'x-opencode-session' },
};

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

export function lerConfig(env = process.env) {
  const producao = env.NODE_ENV === 'production';
  const chave = env.LLM_API_KEY?.trim() || '';
  let provedor = env.PROVEDOR?.trim() || 'openai';
  if (provedor !== 'simulado' && !Object.hasOwn(PROVEDORES, provedor)) {
    throw new ErroDeConfig(`PROVEDOR=${provedor} não existe. Use openai, opencode-go ou simulado.`);
  }
  let aviso = null;
  if (provedor !== 'simulado' && !chave) {
    if (producao) throw new ErroDeConfig('Falta LLM_API_KEY. Para rodar sem chave, use PROVEDOR=simulado.');
    aviso = `sem LLM_API_KEY: usando o provedor simulado no lugar de "${provedor}"`;
    provedor = 'simulado';
  }

  let llm = null;
  if (provedor !== 'simulado') {
    const modelo = env.LLM_MODELO?.trim() || 'gpt-6-luna';
    const modeloEmbedding = env.EMBEDDING_MODELO?.trim() || 'text-embedding-3-small';
    const precos = {
      entrada: numero(env, 'PRECO_ENTRADA', PRECOS[modelo]?.entrada),
      saida: numero(env, 'PRECO_SAIDA', PRECOS[modelo]?.saida),
      embedding: numero(env, 'PRECO_EMBEDDING', PRECOS[modeloEmbedding]?.entrada),
    };
    // sem preço não existe teto diário: melhor não subir do que gastar às cegas
    if (precos.entrada === undefined || precos.saida === undefined) {
      throw new ErroDeConfig(`Não sei o preço de ${modelo}: defina PRECO_ENTRADA e PRECO_SAIDA (US$ por 1 milhão de tokens).`);
    }
    if (precos.embedding === undefined) throw new ErroDeConfig(`Não sei o preço de ${modeloEmbedding}: defina PRECO_EMBEDDING.`);
    llm = {
      ...PROVEDORES[provedor],
      ...(env.LLM_BASE_URL?.trim() ? { baseUrl: env.LLM_BASE_URL.trim().replace(/\/$/, '') } : {}),
      chave,
      modelo,
      esforco: env.LLM_ESFORCO?.trim() ?? 'none', // vazio = não envia o parâmetro
      modeloEmbedding,
      precos,
      userAgent: 'portal-api/1.0',
    };
  }

  return {
    producao,
    aviso,
    provedor,
    llm,
    porta: numero(env, 'PORTA', numero(env, 'PORT', 3000, { max: 65535, inteiro: true }), { max: 65535, inteiro: true }),
    endereco: env.ENDERECO?.trim() || '0.0.0.0',
    // geometrias simuladas não podem virar cache de produção: banco separado
    banco: env.BANCO?.trim() || (provedor === 'simulado' ? 'dados/simulado.db' : 'dados/portal.db'),
    confiarProxy: proxy(env.CONFIAR_PROXY),
    nivelLog: env.NIVEL_LOG?.trim() || 'info',
    atrasoSimulado: numero(env, 'ATRASO_SIMULADO_MS', 2500, { max: 60_000 }),
    limites: {
      criacoesPorHora: numero(env, 'CRIACOES_POR_HORA', 3, { inteiro: true }),
      desejosPorHora: numero(env, 'DESEJOS_POR_HORA', 30, { inteiro: true }),
      tetoDiarioUsd: numero(env, 'TETO_DIARIO_USD', 2),
      maxObjetos: numero(env, 'MAX_OBJETOS', 100, { min: 1, max: 500, inteiro: true }),
      vidaMs: numero(env, 'DIAS_DE_VIDA', 7, { min: 0.01, max: 365 }) * 24 * 3600 * 1000,
    },
    semelhancaMinima: numero(env, 'SEMELHANCA_MINIMA', 0.86, { max: 1 }),
  };
}
