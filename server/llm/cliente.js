// Chama um LLM por HTTP: tenta de novo o que vale a pena, calcula o custo e não deixa a chave ir parar em outro lugar.
// Só fetch nativo: o corpo é JSON, a resposta é JSON e nada do que volta é executado.
import { randomUUID } from 'node:crypto';
import { PROTOCOLOS } from './protocolos.js';
import { lerModelo } from './servicos.js';

export class ErroLLM extends Error {
  /**
   * @param {string} mensagem vai para o log, então nunca leva o texto do provedor, que pode repetir o do visitante
   * @param {{ status?: number, cobravel?: boolean, motivo?: string }} [extra] cobravel: o provedor pode ter cobrado mesmo sem responder; motivo: o que ele disse
   */
  constructor(mensagem, { status = 0, cobravel = false, motivo = '' } = {}) {
    super(mensagem);
    Object.assign(this, { name: 'ErroLLM', status, cobravel, motivo });
  }
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const POR_MILHAO = 1e6;
const PAGINAS = 10; // da lista de modelos
const NEM_SAIU = /^(ECONNREFUSED|ENOTFOUND|EAI_AGAIN|EHOSTUNREACH|ENETUNREACH|UND_ERR_CONNECT_TIMEOUT|CERT_|DEPTH_|SELF_|UNABLE_|ERR_TLS)/;

/** Extrai o primeiro objeto JSON do texto (há modelos que embrulham em ```json, e os que pensam em voz alta antes). */
export function lerJson(texto) {
  if (typeof texto !== 'string') return null;
  const dito = texto.slice(texto.lastIndexOf('</think>') + 1), ini = dito.indexOf('{'), fim = dito.lastIndexOf('}');
  if (ini < 0 || fim <= ini) return null;
  try { return JSON.parse(dito.slice(ini, fim + 1)); } catch { return null; }
}

/** O que o provedor disse do erro, sem o resto da resposta: há os que devolvem junto o pedido inteiro. */
function motivoDe(erro) {
  if (typeof erro === 'string') return erro;
  if (Array.isArray(erro)) return erro.map(motivoDe).filter(Boolean).join('; ');
  if (Object(erro) !== erro) return '';
  const dito = motivoDe(erro.message ?? erro.msg ?? erro.detail ?? erro.error ?? erro.errors);
  return Array.isArray(erro.loc) ? `${erro.loc.join('.')}: ${dito}` : dito; // qual campo do pedido foi recusado
}

/**
 * @param {object} c a conexão (ver protocolos.js), com `precos` { entrada, saida, vetor } em US$ por milhão de tokens
 * @param {{ fetch?: typeof fetch }} [deps]
 */
export function criarCliente(c, { fetch: buscar = fetch } = {}) {
  const protocolo = PROTOCOLOS[c.protocolo];
  const cabecalhos = {
    'User-Agent': 'portal-api/1.0',
    ...protocolo.cabecalhos(c.bearer ? '' : c.chave),
    ...(c.bearer && { Authorization: `Bearer ${c.chave}` }),
    ...(c.sessao && { [c.sessao]: `ses_${randomUUID()}` }), // estável por conexão: ajuda o cache de prompt do provedor
  };

  async function pedir(caminho, corpo, { timeoutMs, tentativas = 2 }) {
    const prazo = Date.now() + timeoutMs;
    let ultimo;
    for (let i = 0; i < tentativas; i++) {
      const resta = prazo - Date.now();
      if (resta < 500) break;
      let r;
      try {
        r = await buscar(c.endereco + caminho, {
          method: corpo ? 'POST' : 'GET',
          headers: corpo ? { 'Content-Type': 'application/json', ...cabecalhos } : cabecalhos,
          body: corpo && JSON.stringify(corpo),
          redirect: 'manual', // seguindo sozinho, o Node levaria a chave para o endereço novo, mesmo em outro site
          signal: AbortSignal.timeout(resta),
        });
      } catch (e) {
        // sem resposta: não dá para saber se foi cobrado, então conta como se tivesse sido. A não ser que o pedido nem tenha saído
        const demorou = e.name === 'TimeoutError', porque = e.cause?.code ?? e.name;
        ultimo = new ErroLLM(`sem resposta do provedor (${porque})`, { cobravel: !NEM_SAIU.test(porque), motivo: demorou ? 'demorou' : '' });
        if (demorou) break;
        await dormir(250);
        continue;
      }
      if (r.ok) {
        try { return await r.json(); }
        catch { throw new ErroLLM('resposta que não é JSON', { status: r.status, cobravel: true }); }
      }
      const motivo = motivoDe(await r.json().catch(() => null)).replaceAll(c.chave || '\0', '…').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 300);
      ultimo = new ErroLLM(`HTTP ${r.status}`, { status: r.status, motivo });
      if (r.status !== 429 && r.status < 500) break; // o resto não melhora repetindo
      const espera = Number(r.headers.get('retry-after')) * 1000 || 400 * (i + 1);
      if (espera > prazo - Date.now()) break;
      await dormir(espera);
    }
    throw ultimo ?? new ErroLLM('prazo esgotado', { motivo: 'demorou' });
  }

  /** Custo em US$: o informado pelo provedor ou o da tabela. Se ele não disser quantos tokens foram, erra para cima. */
  function custoDe(r, { entrada, saida }, precos, enviado, recebido = '') {
    const informado = (r?.usage ?? r?.usageMetadata)?.opencode?.list_cost;
    if (Number.isFinite(informado)) return informado;
    return ((entrada ?? enviado.length / 2) * precos.entrada + (saida ?? recebido.length / 2) * precos.saida) / POR_MILHAO;
  }

  return {
    /** Pede uma resposta em JSON. Devolve { json, custo, tokens, corte, recusa }. */
    async completarJson({ sistema, usuario, esquema = null, nome, maxTokens, timeoutMs }) {
      let r;
      try { r = await pedir(...protocolo.pedido(c, { sistema, usuario, esquema, nome, maxTokens }), { timeoutMs }); }
      catch (e) { e.comEsquema = !!esquema; throw e; }
      const { texto, corte, recusa, uso } = protocolo.resposta(r);
      return { json: lerJson(texto), custo: custoDe(r, uso, c.precos, sistema + usuario, texto), tokens: { entrada: uso.entrada ?? 0, saida: uso.saida ?? 0 }, corte, recusa };
    },

    /** Vetores normalizados (norma 1), um por texto. */
    async vetores(textos, { timeoutMs = 8000 } = {}) {
      const r = await pedir(...protocolo.vetores.pedido(c, textos), { timeoutMs });
      const { vetores, uso } = protocolo.vetores.resposta(r);
      if (vetores.length !== textos.length || !vetores.every((v) => v?.length)) throw new ErroLLM('embeddings incompletos', { cobravel: true });
      return {
        vetores: vetores.map((bruto) => { const v = Float32Array.from(bruto), norma = Math.hypot(...v) || 1; return v.map((x) => x / norma); }),
        custo: custoDe(r, { ...uso, saida: 0 }, { entrada: c.precos.vetor, saida: 0 }, textos.join('')),
      };
    },

    /** Os modelos que servem ao site, na ordem do serviço (ver lerModelo). */
    async modelos({ timeoutMs = 15_000 } = {}) {
      const achados = new Map();
      for (let pagina = 0, depois = null; pagina < PAGINAS; pagina++) {
        const r = protocolo.modelos.resposta(await pedir(protocolo.modelos.caminho(depois), null, { timeoutMs }));
        for (const modelo of r.modelos.map(lerModelo)) if (modelo) achados.set(modelo.id, modelo);
        if (!(depois = r.depois)) break;
      }
      return [...achados.values()];
    },
  };
}
