// Um provedor sabe normalizar um desejo, gerar a geometria, escrever textos para o painel e, se tiver, calcular vetores.
import { createHash } from 'node:crypto';
import { criarCliente, ErroLLM } from './cliente.js';
import { ASSUNTOS, ESQUEMA_NORMALIZAR, SISTEMA_GERAR, SISTEMA_NORMALIZAR } from './prompts.js';
import { ceder } from './protocolos.js';

// Pior caso de cada chamada, em tokens: base da reserva no teto diário (ver limites.js). O Claude conta quase o dobro do GPT.
const TOKENS = {
  normalizar: { entrada: 2000, saida: 300 },
  gerar: { entrada: 2600, saida: 2500 },
  vetor: { entrada: 100, saida: 0 },
};
// O raciocínio gasta do mesmo limite de tokens da resposta. Sem esforço definido, o modelo decide se pensa.
const FOLGA = { none: 0, low: 2000, medium: 4000, high: 8000 }, FOLGA_DO_MODELO = 4000;
// Quanto esperar. O site espera 30 s para entender e 60 s para desenhar: um LLM lento, que o teste do painel mede, usa quase tudo.
const PRAZOS = { normalizar: 10_000, gerar: 20_000, vetor: 5000 }, PRAZOS_LENTOS = { normalizar: 22_000, gerar: 50_000, vetor: 5000 };

/** Sem LLM configurado, o site abre e os objetos continuam em órbita, mas ninguém cria nada. */
export function criarAusente() {
  const recusar = async () => { throw new ErroLLM('nenhum LLM configurado'); };
  return { nome: 'nenhum', versao: 'nenhum', vetorModelo: null, custoMaximo: { normalizar: 0, gerar: 0, vetor: 0 }, quanto: () => 0, normalizar: recusar, gerar: recusar, escrever: recusar };
}

/** @param {object} conexao { servico, protocolo, endereco, chave, modelo, vetorModelo, esforco, precos, jeito, sessao?, bearer?, lento?, desde? } */
export function criarProvedor(conexao, deps) {
  let c = conexao, cliente = criarCliente(c, deps), respondeu = !!c.desde; // a do painel já passou no teste
  const prazos = c.lento ? PRAZOS_LENTOS : PRAZOS;
  const folga = (x) => (x.jeito.folga ? FOLGA[x.esforco] ?? FOLGA_DO_MODELO : 0);
  const quanto = ({ entrada, saida }) => (entrada * c.precos.entrada + (saida + folga(c)) * c.precos.saida) / 1e6;

  /** Pergunta ao LLM. Se o servidor recusar um ajuste do pedido, tenta sem ele, e fica com o que funcionou. */
  async function perguntar({ maxTokens, ...pergunta }) {
    for (let tentativa = c, atual = cliente; ;) {
      try {
        const r = await atual.completarJson({ ...pergunta, maxTokens: maxTokens + folga(tentativa) });
        [c, cliente, respondeu] = [tentativa, atual, true];
        return r;
      } catch (e) {
        const outra = e instanceof ErroLLM ? ceder(tentativa, e, { asCegas: !respondeu }) : null;
        if (!outra) throw e;
        [tentativa, atual] = [outra, criarCliente(outra, deps)];
      }
    }
  }

  return {
    nome: `${c.servico}/${c.modelo}`,
    vetorModelo: c.vetorModelo,
    /** Muda com as instruções: o que foi entendido pelas antigas não vale mais (ver desejos.js). */
    versao: createHash('sha256').update(JSON.stringify([c.modelo, SISTEMA_NORMALIZAR, ASSUNTOS])).digest('base64url').slice(0, 8),
    /** A conexão, com o que já se descobriu sobre o que o servidor aceita. */
    get conexao() { return c; },
    /** O pior custo, em US$, de uma chamada deste tamanho em tokens. */
    quanto,
    get custoMaximo() {
      return { normalizar: quanto(TOKENS.normalizar), gerar: quanto(TOKENS.gerar), vetor: c.vetorModelo ? TOKENS.vetor.entrada * c.precos.vetor / 1e6 : 0 };
    },
    // o texto do visitante vai dentro de um JSON na mensagem do usuário: é dado, não instrução
    async normalizar(texto, idioma) {
      const { json, recusa, ...resto } = await perguntar({
        sistema: SISTEMA_NORMALIZAR, usuario: JSON.stringify({ texto, idioma }), esquema: ESQUEMA_NORMALIZAR, nome: 'normalizacao',
        maxTokens: TOKENS.normalizar.saida, timeoutMs: prazos.normalizar,
      });
      if (recusa) return { ...resto, json: { status: 'obsceno' } }; // a proteção do próprio modelo barrou o texto
      return { ...resto, json: json && { status: ASSUNTOS[json.assunto], conceito: json.conceito, rotulos: json.rotulos } };
    },
    gerar: (conceito) => perguntar({
      sistema: SISTEMA_GERAR, usuario: JSON.stringify({ concept: conceito }),
      maxTokens: TOKENS.gerar.saida, timeoutMs: prazos.gerar,
    }),
    async vetor(texto) {
      const { vetores, custo } = await cliente.vetores([texto], { timeoutMs: prazos.vetor });
      return { vetor: vetores[0], custo };
    },
    /** Textos para o painel (ver server/painel/assistente.js): { json, custo, corte, recusa }. */
    escrever: perguntar,
  };
}
