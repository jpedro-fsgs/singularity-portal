// "Que haja…": do texto do visitante ao objeto em órbita.
//   normalizar → memória → modelo pronto (mesmo conceito ou sinônimo) → limites → geração em segundo plano
import { createHash, randomBytes } from 'node:crypto';
import { TetoAtingido } from './limites.js';
import { geometriaDoLlm } from './llm/expandir.js';

export const IDIOMAS = ['pt', 'en', 'es', 'zh-Hans'];
const DIA = 24 * 3600 * 1000;
export const MEMORIA_MS = 30 * DIA;
const PEDIDO_MS = 5 * 60 * 1000;
const RECUSAS = new Set(['gibberish', 'meta', 'obsceno']);

/** O LLM respondeu, mas o site não pode usar. `etapa`: 'normalizar' ou 'gerar'. */
export class FalhaNaCriacao extends Error { constructor(etapa, motivo) { super(motivo); Object.assign(this, { name: 'FalhaNaCriacao', etapa }); } }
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

/** @param {{ provedor: () => object }} o o LLM em uso: pode mudar com o servidor no ar, então cada pedido vai até o fim com o mesmo */
export function criarDesejos({ config, banco, limites, provedor, agora = Date.now, log = { info() {}, warn() {} } }) {
  const { vidaMs, maxObjetos } = config.limites;
  const prazo = () => ({ agora: agora(), vidaMs, maxObjetos });
  const emCurso = new Map(); // conceito → promessa do objeto (dois pedidos iguais dividem a mesma geração)
  const pedidos = new Map(); // id do pedido → { promessa, expira }
  let publicado = null;      // resposta pronta de /universo, refeita só quando algo muda

  /** `etapa`: 'normalizar', 'gerar' ou 'vetor'. */
  const pagar = (llm, etapa, ...pedido) => limites.pagar(llm.custoMaximo[etapa], () => llm[etapa](...pedido));

  async function interpretar(llm, texto, idioma, ip) {
    // "manga" muda de sentido com o idioma, e a resposta muda com as instruções do LLM
    const chave = limites.anonimo([llm.versao, idioma, chaveDoTexto(texto)].join('\n'));
    const lembrado = banco.lembrar(chave, agora() - MEMORIA_MS);
    if (lembrado) return { ...lembrado, chave };
    if (!limites.podeIp(ip, 'leitura')) return { status: 'limite_ip' };
    limites.usarIp(ip, 'leitura');
    if (!limites.cabe(custoDeUmObjeto(llm))) return { status: 'teto_diario' }; // não paga para ler o que não poderia desenhar
    const lido = lerNormalizacao((await pagar(llm, 'normalizar', texto, idioma)).json);
    if (!lido) throw new FalhaNaCriacao('normalizar', 'o LLM devolveu uma normalização inválida');
    banco.memorizar(chave, lido, agora());
    return { ...lido, chave };
  }

  /** Vetor dos rótulos nos quatro idiomas: sinônimos compartilham traduções, vizinhos (gato/cachorro) não. */
  const vetorizar = (llm, rotulos) => pagar(llm, 'vetor', Object.values(rotulos).join(', '));
  async function vetorizarSeDer(llm, rotulos) {
    if (!llm.vetorModelo) return null;
    try { return (await vetorizar(llm, rotulos)).vetor; }
    catch (e) { log.warn({ erro: e.message }, 'sem embeddings: seguindo só pelo conceito'); return null; }
  }

  async function desenhar(llm, conceito) {
    let usd = 0;
    for (let tentativa = 1; tentativa <= 2; tentativa++) {
      const inicio = agora();
      const { json, custo, corte } = await pagar(llm, 'gerar', conceito);
      const geometria = geometriaDoLlm(json);
      usd += custo;
      log.info({ conceito, tentativa, partes: geometria?.partes.length ?? 0, usd: custo, ms: agora() - inicio, corte }, 'geração');
      if (geometria) return { geometria, custo: usd };
    }
    throw new FalhaNaCriacao('gerar', `nenhuma geometria válida para "${conceito}"`);
  }

  async function fabricar(llm, { conceito, rotulos, vetor }) {
    const { geometria } = await desenhar(llm, conceito);
    const objeto = banco.salvarModelo({ conceito, rotulos, geometria, vetor, vetorModelo: llm.vetorModelo, origem: llm.nome }, prazo());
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
    /** `ip` null é o dono, pelo painel: sem limite por visitante, mas com o teto do dia. `llm`: no lugar do que atende os visitantes.
     * @returns {Promise<{status: string, objeto?: object, pedido?: string, rotulos?: object}>} */
    async normalizar({ texto: bruto, idioma, ip, llm = provedor() }) {
      const texto = limparTexto(bruto);
      if (!texto) return { status: 'gibberish' };
      if (!limites.podeIp(ip, 'desejo')) return { status: 'limite_ip' };
      limites.usarIp(ip, 'desejo');
      try {
        const desejo = await interpretar(llm, texto, idioma, ip);
        if (desejo.status !== 'ok') return { status: desejo.status };
        const { conceito, rotulos, chave } = desejo;

        const igual = banco.modeloPorConceito(conceito);
        if (igual) return entregarPronto(igual);
        const vetor = emCurso.has(conceito) ? null : await vetorizarSeDer(llm, rotulos);

        // daqui até iniciar a geração não há await: nenhum outro pedido se mete no meio
        const parecido = vetor && banco.modeloParecido(vetor, llm.vetorModelo, config.semelhancaMinima);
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
          if (!limites.cabe(llm.custoMaximo.gerar)) return { status: 'teto_diario' };
          const devolver = limites.usarIp(ip, 'criacao');
          promessa = fabricar(llm, { conceito, rotulos, vetor }).finally(() => emCurso.delete(conceito));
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

    /** { id, rotulos } do objeto de um conceito, com id null se ele saiu de órbita. null: apagado ou bloqueado. */
    ondeEsta: (conceito) => banco.ondeEsta(conceito, prazo()),
    /** O objeto de um conceito que já existe volta à órbita, sem LLM. Conta como um pedido. null: apagado ou bloqueado. */
    trazerDeVolta({ conceito, ip }) {
      const modelo = conceito && banco.modeloPorConceito(conceito);
      if (!modelo || modelo.bloqueado) return null;
      if (!limites.podeIp(ip, 'desejo')) return { status: 'limite_ip' };
      limites.usarIp(ip, 'desejo');
      return entregarPronto(modelo);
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

    /**
     * Um pedido de verdade ao LLM, do texto ao desenho, sem guardar nada: { rotulos, geometria, custo, ms }, com quanto cada etapa demorou.
     * null: o teto não deixou. Se o LLM falha, lança.
     */
    async provar(llm = provedor()) {
      const cronometrar = async (fazer) => { const inicio = performance.now(), r = await fazer(); return [r, Math.round(performance.now() - inicio)]; };
      try {
        const [lido, normalizar] = await cronometrar(() => pagar(llm, 'normalizar', 'uma melancia', 'pt')), desejo = lerNormalizacao(lido.json);
        if (desejo?.status !== 'ok') throw new FalhaNaCriacao('normalizar', 'o LLM não entendeu "uma melancia"');
        const vetor = llm.vetorModelo ? await vetorizar(llm, desejo.rotulos) : { custo: 0 };
        const [{ geometria, custo }, gerar] = await cronometrar(() => desenhar(llm, desejo.conceito));
        return { rotulos: desejo.rotulos, geometria, custo: lido.custo + vetor.custo + custo, ms: { normalizar, gerar } };
      } catch (e) {
        if (e instanceof TetoAtingido) return null;
        throw e;
      }
    },

    faxina() { limites.faxina(MEMORIA_MS); },
    pendentes: () => Promise.allSettled(emCurso.values()),
  };
}
