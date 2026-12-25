// Os serviços de LLM que o painel oferece prontos, os preços conhecidos e a leitura da lista de modelos de cada um.
// Qualquer outro entra como "outro", com o endereço dele, desde que fale um dos formatos de protocolos.js.
import { daRedeDoDono } from './endereco.js';

/**
 * `enderecos`: um por formato que o serviço fala; o primeiro é o padrão. `local`: roda no computador do dono, sem chave.
 * `limite`: como o serviço chama o limite de tokens. Os modelos novos da OpenAI recusam max_tokens; vários dos outros só obedecem a ele.
 * `modelo` e `vetorModelo`: os que o site já usou e mediu.
 */
export const SERVICOS = {
  openai: { nome: 'OpenAI', enderecos: { chat: 'https://api.openai.com/v1', responses: 'https://api.openai.com/v1' }, limite: 'max_completion_tokens', modelo: 'gpt-6-luna', vetorModelo: 'text-embedding-3-small' },
  anthropic: { nome: 'Anthropic (Claude)', enderecos: { anthropic: 'https://api.anthropic.com/v1' } },
  gemini: { nome: 'Google Gemini', enderecos: { gemini: 'https://generativelanguage.googleapis.com/v1beta' } },
  openrouter: { nome: 'OpenRouter', enderecos: { chat: 'https://openrouter.ai/api/v1' } },
  groq: { nome: 'Groq', enderecos: { chat: 'https://api.groq.com/openai/v1' } },
  mistral: { nome: 'Mistral', enderecos: { chat: 'https://api.mistral.ai/v1' } },
  deepseek: { nome: 'DeepSeek', enderecos: { chat: 'https://api.deepseek.com' } },
  xai: { nome: 'xAI (Grok)', enderecos: { chat: 'https://api.x.ai/v1' } },
  ollama: { nome: 'Ollama', enderecos: { chat: 'http://localhost:11434/v1' }, local: true },
  lmstudio: { nome: 'LM Studio', enderecos: { chat: 'http://localhost:1234/v1' }, local: true },
  'opencode-go': { // para desenvolver: os termos do OpenCode são de uso interno, não para site público
    nome: 'OpenCode Go', limite: 'max_completion_tokens', modelo: 'gpt-6-luna', vetorModelo: 'text-embedding-3-small',
    sessao: 'x-opencode-session', bearer: true, lista: 'chat', // a chave vai do mesmo jeito em todos os formatos, e a lista de modelos só existe no primeiro
    enderecos: { chat: 'https://opencode.ai/inference/go/openai/v1', responses: 'https://opencode.ai/inference/go/openai/v1', anthropic: 'https://opencode.ai/inference/go/anthropic/v1', gemini: 'https://opencode.ai/inference/go/google/v1beta' },
  },
};

/**
 * Quem recebe o que o visitante escreve, para a página de privacidade: { onde, nome }. 'servico': um destes, pelo nome.
 * 'proprio': um computador do dono. 'outro': um endereço que só ele conhece, e que daqui não sai. 'ninguem': não há LLM.
 */
export function quemLe({ servico, endereco, modelo } = {}) {
  if (!endereco) return { onde: 'ninguem', nome: null };
  const { nome, local, enderecos } = SERVICOS[servico] ?? { enderecos: {} }, { origin } = new URL(endereco);
  const repassa = /[-:]cloud$/.test(modelo); // o Ollama do dono manda estes para a nuvem do Ollama
  if (local && daRedeDoDono(endereco) && !repassa) return { onde: 'proprio', nome: null };
  // com LLM_BASE_URL ou o endereço trocado, pode ser qualquer um
  return Object.values(enderecos).some((e) => new URL(e).origin === origin) || (local && repassa) ? { onde: 'servico', nome } : { onde: 'outro', nome: null };
}

// US$ por 1 milhão de tokens: [entrada, saída]. Na OpenAI, a entrada já conta a gravação de cache (1,25×), para o teto
// diário errar para cima. Servem de sugestão no painel, onde o dono confere e corrige; muitos serviços já mandam os deles na lista.
const PRECOS = {
  'gpt-6-luna': [0.125, 0.5], 'gpt-6-sol': [2.5, 10], 'gpt-6.1-sol': [2.5, 10], 'gpt-6.2-sol': [2.5, 10], 'gpt-6.1-terra': [1.25, 5],
  'gpt-6-astra': [12.5, 50], 'gpt-6.2-astra': [10, 40], 'gpt-6.3-astra': [10, 40], 'gpt-5.6-luna': [0.25, 1.2],
  'gpt-5-mini': [0.25, 2], 'gpt-5-nano': [0.05, 0.4], 'gpt-4.1-mini': [0.4, 1.6], 'gpt-4o-mini': [0.15, 0.6],
  'text-embedding-3-small': [0.02, 0], 'text-embedding-3-large': [0.13, 0],
  'claude-haiku-5-5': [0.1, 0.5], 'claude-haiku-4-5': [1, 5], 'claude-sonnet-5-6': [2, 10], 'claude-sonnet-5-5': [2, 10], 'claude-sonnet-5': [2, 10], 'claude-sonnet-4-6': [3, 15],
  'claude-opus-5-6': [4, 20], 'claude-opus-5-5': [4, 20], 'claude-opus-5': [5, 25], 'claude-opus-4-8': [5, 25], 'claude-fable-5-2': [8, 40],
  'gemini-2.5-flash-lite': [0.1, 0.4], 'gemini-2.5-flash': [0.3, 2.5], 'gemini-2.5-pro': [1.25, 10], 'gemini-3.1-flash-lite': [0.25, 1.5], 'gemini-3.5-flash-lite': [0.3, 2.5],
  'gemini-3.5-flash': [1.5, 9], 'gemini-3.8-flash': [0.75, 3.75], 'gemini-4-hydrogen': [1.5, 7.5], 'gemini-4-neon': [3, 15], 'gemini-4-argon': [4, 20], 'gemini-4-carbon': [4, 20],
  'gemini-embedding-001': [0.15, 0], 'gemini-embedding-2': [0.2, 0],
  'mistral-small-latest': [0.15, 0.6], 'mistral-medium-latest': [1.5, 7.5], 'mistral-large-latest': [0.7, 2.1], 'mistral-embed': [0.1, 0],
  'deepseek-flash': [0.3, 1.2], 'deepseek-v4-flash': [0.3, 1.2], 'deepseek-v4-pro': [1.32, 3.96], 'grok-4.3': [1.25, 2.5], 'grok-4.7': [2, 6],
  'openai/gpt-oss-120b': [0.33, 0.71], 'openai/gpt-oss-20b': [0.17, 0.36],
};

/** { entrada, saida } de um modelo conhecido, ou null. Uma versão com data vale o preço do modelo. */
export function precoDe(modelo) {
  const nome = Object.hasOwn(PRECOS, modelo) ? modelo : modelo.replace(/-(\d{8}|\d{4}-\d\d-\d\d)$/, '');
  if (!Object.hasOwn(PRECOS, nome)) return null;
  const [entrada, saida] = PRECOS[nome];
  return { entrada, saida };
}

// ── a lista de modelos ──────────────────────────────────────────────────
const numero = (n) => (n == null || n === '' || !(Number(n) >= 0) || !Number.isFinite(Number(n)) ? null : Number(n)); // a OpenRouter usa -1 para "depende"
const porToken = (n) => numero(n) !== null ? numero(n) * 1e6 : null;
/** Uns dizem por token, outros por milhão. Menos de US$ 0,0001 por milhão não existe. */
const porMilhao = (n) => (numero(n) > 0 && numero(n) < 1e-4 ? porToken(n) : numero(n));
const par = (entrada, saida) => (entrada === null || saida === null ? null : { entrada: Number(entrada.toPrecision(6)), saida: Number(saida.toPrecision(6)) });

/** O preço que veio na lista, cada serviço com o seu jeito de dizer. */
function precoNaLista({ pricing, cost }) {
  const { price, cache } = cost?.text?.input ?? {}, gravar = Object.values(Object(cache?.write)).concat(cache?.write).filter(Number.isFinite);
  return par(porToken(pricing?.prompt), porToken(pricing?.completion)) // OpenRouter
    ?? par(porMilhao(pricing?.input), porMilhao(pricing?.output)) // Together e outros
    ?? par(numero(gravar.length ? Math.max(price, Math.min(...gravar)) : price), numero(cost?.text?.output?.price)); // OpenCode, com a gravação de cache
}

// Poucos serviços dizem o que cada modelo faz. Na dúvida, aparece; pelo nome, sai o que não escreve texto nem calcula vetores
const VETOR = /embed/i, NADA_DISSO = /whisper|transcri|tts|speech|audio|realtime|dall-e|image|imagine|veo|video|sora|lyria|moderation|rerank|guard|ocr|decision|babbage|davinci/i;
const diz = (lista, o) => !Array.isArray(lista) || lista.includes(o); // quem não diz nada não é barrado
function tipoDe(id, { type = '', supportedGenerationMethods: faz, capabilities, architecture }) {
  if (VETOR.test(`${id} ${type} ${faz}`)) return 'vetor';
  const escreve = !NADA_DISSO.test(`${id} ${type}`) && diz(faz, 'generateContent') && diz(architecture?.output_modalities, 'text') && capabilities?.completion_chat !== false;
  return escreve ? 'texto' : null;
}

/** Um item da lista, igual para todos: { id, nome, tipo: 'texto' | 'vetor', precos }. null: não serve ao site. */
export function lerModelo(bruto) {
  const id = String(bruto?.id ?? bruto?.name ?? '').replace(/^models\//, ''), tipo = id && MODELO.test(id) ? tipoDe(id, bruto) : null;
  if (!tipo) return null;
  const nome = [bruto.display_name, bruto.displayName, bruto.id && bruto.name].find((n) => typeof n === 'string' && n.trim()) ?? id;
  return { id, nome: nome.trim().slice(0, 100), tipo, precos: precoNaLista(bruto) ?? precoDe(id) };
}

/** Como um modelo pode se chamar: "gpt-6-luna", "anthropic/claude-haiku-5.5:beta", "hf.co/fulano/Modelo-GGUF:Q4_K_M". */
export const MODELO = /^(?!.*\.\.)[\w@~][\w.:@/+~-]{0,199}$/;
