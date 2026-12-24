// "Que haja…": do texto do visitante ao objeto em órbita.
//   normalizar → memória → modelo pronto (mesmo conceito ou sinônimo) → limites → geração em segundo plano
import { createHash, randomBytes } from 'node:crypto';
import { geometriaDoLlm } from './llm/expandir.js';

export const IDIOMAS = ['pt', 'en', 'es', 'zh-Hans'];
const DIA = 24 * 3600 * 1000;
const MEMORIA_MS = 30 * DIA;
const PEDIDO_MS = 5 * 60 * 1000;
const RECUSAS = new Set(['gibberish', 'meta', 'obsceno']);

export class FalhaNaCriacao extends Error { constructor(m) { super(m); this.name = 'FalhaNaCriacao'; } }
class TetoAtingido extends Error {}
/** Quem falhou foi o LLM (502) ou o servidor (500)? */
export const falhaDoLlm = (e) => e.name === 'ErroLLM' || e.name === 'FalhaNaCriacao';
/** O pior custo de um objeto, do texto ao desenho. */
export const custoDeUmObjeto = ({ custoMaximo }) => custoMaximo.normalizar + custoMaximo.gerar;

/** Texto do visitante: uma linha, sem caracteres de controle ou invisíveis, até 120 caracteres. */
export const limparTexto = (t) => t.normalize('NFKC').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 120).trim();
// Só ignora o que não muda o sentido: com emoji ou símbolo fora da chave, "melancia 🍆" envenenaria "melancia".
const BORDA = String.raw`[\s.,;:!?¡¿…"'“”‘’。、]+`;
const chaveDoTexto = (t) => t.toLowerCase().replace(new RegExp(`^${BORDA}|${BORDA}$`, 'gu'), '') || t;

// O que o LLM devolve também é entrada não confiável: só passam letras, números e pouca pontuação.
export const limparConceito = (c) => String(c ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9' -]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).trim();
export const limparRotulo = (r) => (typeof r === 'string' ? r.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}' ’·-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).trim() : '');

export function lerNormalizacao(json) {
  if (RECUSAS.has(json?.status)) return { status: json.status };
  if (json?.status !== 'ok') return null;
  const conceito = limparConceito(json.conceito);
  if (!/[a-z0-9]/.test(conceito)) return null;
  const { pt, en, es, zh } = json.rotulos ?? {};
  const rotulos = Object.fromEntries(IDIOMAS.map((idioma, i) => [idioma, limparRotulo([pt, en, es, zh][i]) || conceito]));
  return { status: 'ok', conceito, rotulos };
}

export function criarDesejos({ config, banco, limites, provedor, agora = Date.now, log = { info() {}, warn() {} } }) {
  const { vidaMs, maxObjetos } = config.limites;
  const prazo = () => ({ agora: agora(), vidaMs, maxObjetos });
  const emCurso = new Map(); // conceito → promessa do objeto (dois pedidos iguais dividem a mesma geração)
  const pedidos = new Map(); // id do pedido → { promessa, expira }
  let publicado = null;      // resposta pronta de /universo, refeita só quando algo muda

  /** Chamada paga: reserva o pior custo no teto do dia e acerta com o custo real. */
  async function pagar(tipo, chamar) {
    const acertar = limites.reservar(provedor.custoMaximo[tipo]);
    if (!acertar) throw new TetoAtingido();
    try { const r = await chamar(); acertar(r.custo); return r; }
    catch (e) { acertar(e.cobravel ? provedor.custoMaximo[tipo] : 0); throw e; }
  }

  async function interpretar(texto, idioma, ip) {
    // "manga" muda de sentido com o idioma, e a resposta muda com as instruções do LLM
    const chave = limites.anonimo([provedor.versao, idioma, chaveDoTexto(texto)].join('\n'));
    const lembrado = banco.lembrar(chave, agora() - MEMORIA_MS);
    if (lembrado) return { ...lembrado, chave };
    if (!limites.podeIp(ip, 'leitura')) return { status: 'limite_ip' };
    limites.usarIp(ip, 'leitura');
    if (!limites.cabe(custoDeUmObjeto(provedor))) return { status: 'teto_diario' }; // não paga para ler o que não poderia desenhar
    const lido = lerNormalizacao((await pagar('normalizar', () => provedor.normalizar(texto, idioma))).json);
    if (!lido) throw new FalhaNaCriacao('o LLM devolveu uma normalização inválida');
    banco.memorizar(chave, lido, agora());
    return { ...lido, chave };
  }

  /** Vetor dos rótulos nos quatro idiomas: sinônimos compartilham traduções, vizinhos (gato/cachorro) não. */
  const vetorizar = async (rotulos) => (await pagar('vetor', () => provedor.vetor(Object.values(rotulos).join(', ')))).vetor;
  async function vetorizarSeDer(rotulos) {
    if (!provedor.vetorModelo) return null;
    try { return await vetorizar(rotulos); }
    catch (e) { log.warn({ erro: e.message }, 'sem embeddings: seguindo só pelo conceito'); return null; }
  }

  async function desenhar(conceito) {
    for (let tentativa = 1; tentativa <= 2; tentativa++) {
      const inicio = agora();
      const { json, custo, corte } = await pagar('gerar', () => provedor.gerar(conceito));
      const geometria = geometriaDoLlm(json);
      log.info({ conceito, tentativa, partes: geometria?.partes.length ?? 0, usd: custo, ms: agora() - inicio, corte }, 'geração');
      if (geometria) return geometria;
    }
    throw new FalhaNaCriacao(`nenhuma geometria válida para "${conceito}"`);
  }

  async function fabricar({ conceito, rotulos, vetor }) {
    const geometria = await desenhar(conceito);
    const objeto = banco.salvarModelo({ conceito, rotulos, geometria, vetor, vetorModelo: provedor.vetorModelo, origem: provedor.nome }, prazo());
    publicado = null;
    return objeto;
  }

  function abrirPedido(promessa) {
    for (const [id, p] of pedidos) if (p.expira <= agora()) pedidos.delete(id);
    const id = randomBytes(16).toString('base64url');
    pedidos.set(id, { promessa, expira: agora() + PEDIDO_MS });
    return id;
  }

  function entregarPronto(modelo) {
    if (modelo.bloqueado) return { status: 'obsceno' }; // o dono do site bloqueou (server/moderar.js)
    const { objeto, novo } = banco.trazerModelo(modelo, prazo());
    if (novo) publicado = null;
    return { status: 'cache', objeto };
  }

  return {
    /** `ip` null é o dono, pelo painel: sem limite por visitante, mas com o teto do dia.
     * @returns {Promise<{status: string, objeto?: object, pedido?: string, rotulos?: object}>} */
    async normalizar({ texto: bruto, idioma, ip }) {
      const texto = limparTexto(bruto);
      if (!texto) return { status: 'gibberish' };
      if (!limites.podeIp(ip, 'desejo')) return { status: 'limite_ip' };
      limites.usarIp(ip, 'desejo');
      try {
        const desejo = await interpretar(texto, idioma, ip);
        if (desejo.status !== 'ok') return { status: desejo.status };
        const { conceito, rotulos, chave } = desejo;

        const igual = banco.modeloPorConceito(conceito);
        if (igual) return entregarPronto(igual);
        const vetor = emCurso.has(conceito) ? null : await vetorizarSeDer(rotulos);

        // daqui até iniciar a geração não há await: nenhum outro pedido se mete no meio
        const parecido = vetor && banco.modeloParecido(vetor, provedor.vetorModelo, config.semelhancaMinima);
        const modelo = banco.modeloPorConceito(conceito) ?? parecido?.modelo;
        if (modelo) {
          if (modelo.conceito !== conceito) {
            log.info({ conceito, igualA: modelo.conceito, semelhanca: Number(parecido.cosseno.toFixed(3)) }, 'sinônimo');
            banco.memorizar(chave, { status: 'ok', conceito: modelo.conceito, rotulos: JSON.parse(modelo.rotulos) }, agora());
          }
          return entregarPronto(modelo);
        }

        let promessa = emCurso.get(conceito);
        if (!promessa) {
          if (!limites.podeIp(ip, 'criacao')) return { status: 'limite_ip' };
          if (!limites.cabe(provedor.custoMaximo.gerar)) return { status: 'teto_diario' };
          const devolver = limites.usarIp(ip, 'criacao');
          promessa = fabricar({ conceito, rotulos, vetor }).finally(() => emCurso.delete(conceito));
          emCurso.set(conceito, promessa);
          promessa.catch((e) => { devolver(); log.warn({ conceito, erro: e.message }, 'criação falhou'); }); // falha não gasta a cota
        }
        return { status: 'ok', pedido: abrirPedido(promessa), rotulos };
      } catch (e) {
        if (e instanceof TetoAtingido) return { status: 'teto_diario' };
        throw e;
      }
    },

    /** Espera a geração que começou em normalizar(). null = pedido desconhecido ou vencido. */
    async gerar(pedido) {
      const p = pedidos.get(pedido);
      if (!p || p.expira <= agora()) return null;
      return p.promessa;
    },

    /** { etag, corpo } com os objetos vivos, prontos para enviar. */
    universo() {
      const versao = banco.versaoExterna();
      if (!publicado || publicado.valeAte <= agora() || publicado.versao !== versao) {
        const objetos = banco.universo(prazo());
        const corpo = JSON.stringify(objetos);
        const etag = `W/"${createHash('sha1').update(corpo).digest('base64url')}"`;
        publicado = { corpo, etag, versao, valeAte: (banco.primeiroAVencer() ?? Infinity) + vidaMs };
      }
      return publicado;
    },
    /** O painel mexeu nos objetos: a resposta pronta não vale mais. */
    mudaramAsOrbitas() { publicado = null; },

    /** Um pedido de verdade ao LLM, do texto ao desenho, sem guardar nada. false: o teto não deixou; se o LLM falha, lança. */
    async provar() {
      try {
        const lido = lerNormalizacao((await pagar('normalizar', () => provedor.normalizar('uma melancia', 'pt'))).json);
        if (lido?.status !== 'ok') throw new FalhaNaCriacao('o LLM não entendeu "uma melancia"');
        if (provedor.vetorModelo) await vetorizar(lido.rotulos);
        await desenhar(lido.conceito);
        return true;
      } catch (e) {
        if (e instanceof TetoAtingido) return false;
        throw e;
      }
    },

    faxina() { limites.faxina(MEMORIA_MS); },
    pendentes: () => Promise.allSettled(emCurso.values()),
  };
}
