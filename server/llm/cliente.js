// Cliente mínimo da API Chat Completions e Embeddings (OpenAI e compatíveis).
// Só fetch nativo: o corpo é JSON, a resposta é JSON e nada do que volta é executado.
import { randomUUID } from 'node:crypto';

export class ErroLLM extends Error {
  /**
   * @param {string} mensagem
   * @param {{ status?: number, cobravel?: boolean }} [extra] cobravel: o provedor pode ter cobrado mesmo sem responder
   */
  constructor(mensagem, { status = 0, cobravel = false } = {}) {
    super(mensagem);
    this.name = 'ErroLLM';
    this.status = status;
    this.cobravel = cobravel;
  }
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const POR_MILHAO = 1e6;

/** Extrai o primeiro objeto JSON do texto (há modelos que embrulham em ```json). */
export function lerJson(texto) {
  if (typeof texto !== 'string') return null;
  const ini = texto.indexOf('{'), fim = texto.lastIndexOf('}');
  if (ini < 0 || fim <= ini) return null;
  try { return JSON.parse(texto.slice(ini, fim + 1)); } catch { return null; }
}

/**
 * @param {object} c configuração do provedor (ver config.js)
 * @param {{ fetch?: typeof fetch }} [deps]
 */
export function criarCliente(c, { fetch: buscar = fetch } = {}) {
  const sessao = `ses_${randomUUID()}`; // estável por processo: ajuda o cache de prompt do provedor

  async function pedir(caminho, corpo, { timeoutMs, tentativas = 2 }) {
    const prazo = Date.now() + timeoutMs;
    let ultimo;
    for (let i = 0; i < tentativas; i++) {
      const resta = prazo - Date.now();
      if (resta < 500) break;
      let r;
      try {
        r = await buscar(c.baseUrl + caminho, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${c.chave}`,
            'User-Agent': c.userAgent,
            ...(c.cabecalhoSessao ? { [c.cabecalhoSessao]: sessao } : {}),
          },
          body: JSON.stringify(corpo),
          signal: AbortSignal.timeout(resta),
        });
      } catch (e) {
        // sem resposta: não dá para saber se foi cobrado, então conta como se tivesse sido
        ultimo = new ErroLLM(`sem resposta do provedor (${e.name})`, { cobravel: true });
        if (e.name === 'TimeoutError') break;
        await dormir(250);
        continue;
      }
      if (r.ok) {
        try { return await r.json(); }
        catch { throw new ErroLLM('resposta que não é JSON', { status: r.status, cobravel: true }); }
      }
      const detalhe = (await r.text().catch(() => '')).slice(0, 300);
      ultimo = new ErroLLM(`HTTP ${r.status}: ${detalhe}`, { status: r.status });
      if (r.status !== 429 && r.status < 500) break; // 4xx não melhora repetindo
      const espera = Number(r.headers.get('retry-after')) * 1000 || 400 * (i + 1);
      if (espera > prazo - Date.now()) break;
      await dormir(espera);
    }
    throw ultimo ?? new ErroLLM('prazo esgotado');
  }

  /** Custo em US$: usa o informado pelo provedor, senão calcula pela tabela de preços. */
  function custoDe(uso, precos) {
    const informado = uso?.opencode?.list_cost;
    if (Number.isFinite(informado)) return informado;
    const entrada = uso?.prompt_tokens ?? uso?.total_tokens ?? 0, saida = uso?.completion_tokens ?? 0;
    return (entrada * precos.entrada + saida * precos.saida) / POR_MILHAO;
  }

  return {
    /** Pede uma resposta em JSON. Devolve { json, custo, tokens, corte }. */
    async completarJson({ sistema, usuario, formato, maxTokens, timeoutMs }) {
      const corpo = {
        model: c.modelo,
        messages: [{ role: 'system', content: sistema }, { role: 'user', content: usuario }],
        max_completion_tokens: maxTokens,
        response_format: formato ?? { type: 'json_object' },
        ...(c.esforco ? { reasoning_effort: c.esforco } : {}),
      };
      const r = await pedir('/chat/completions', corpo, { timeoutMs });
      const escolha = r?.choices?.[0];
      return {
        json: lerJson(escolha?.message?.content),
        custo: custoDe(r?.usage, c.precos),
        tokens: { entrada: r?.usage?.prompt_tokens ?? 0, saida: r?.usage?.completion_tokens ?? 0 },
        corte: escolha?.finish_reason === 'length',
      };
    },

    /** Vetores normalizados (norma 1), um por texto. */
    async vetores(textos, { timeoutMs = 8000 } = {}) {
      const r = await pedir('/embeddings', { model: c.modeloEmbedding, input: textos }, { timeoutMs });
      const dados = [...(r?.data ?? [])].sort((a, b) => a.index - b.index);
      if (dados.length !== textos.length) throw new ErroLLM('embeddings incompletos', { cobravel: true });
      return {
        vetores: dados.map((d) => {
          const v = Float32Array.from(d.embedding);
          const norma = Math.hypot(...v) || 1;
          return v.map((x) => x / norma);
        }),
        custo: custoDe(r?.usage, { entrada: c.precos.embedding, saida: 0 }),
      };
    },
  };
}
