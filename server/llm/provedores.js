// Um provedor sabe normalizar um desejo, gerar a geometria e (se tiver) calcular vetores.
import { createHash } from 'node:crypto';
import { criarCliente } from './cliente.js';
import { ASSUNTOS, FORMATO_NORMALIZAR, SISTEMA_GERAR, SISTEMA_NORMALIZAR } from './prompts.js';
import { criarSimulado } from './simulado.js';

// Pior caso de cada chamada, em tokens: base da reserva no teto diário (ver limites.js)
const TOKENS = {
  normalizar: { entrada: 1250, saida: 300 },
  gerar: { entrada: 2200, saida: 2500 },
  vetor: { entrada: 100, saida: 0 },
};

export function criarProvedor(config, deps) {
  if (config.provedor === 'simulado') return criarSimulado({ atrasoMs: config.atrasoSimulado });

  const c = config.llm, cliente = criarCliente(c, deps);
  const custo = ({ entrada, saida }, p) => (entrada * p.entrada + saida * p.saida) / 1e6;
  return {
    nome: `${config.provedor}/${c.modelo}`,
    vetorModelo: c.modeloEmbedding,
    /** Muda com as instruções: o que foi entendido pelas antigas não vale mais (ver desejos.js). */
    versao: createHash('sha256').update(JSON.stringify([c.modelo, SISTEMA_NORMALIZAR, ASSUNTOS])).digest('base64url').slice(0, 8),
    custoMaximo: {
      normalizar: custo(TOKENS.normalizar, c.precos),
      gerar: custo(TOKENS.gerar, c.precos),
      vetor: custo(TOKENS.vetor, { entrada: c.precos.embedding, saida: 0 }),
    },
    // o texto do visitante vai dentro de um JSON na mensagem do usuário: é dado, não instrução
    async normalizar(texto, idioma) {
      const { json, ...resto } = await cliente.completarJson({
        sistema: SISTEMA_NORMALIZAR, usuario: JSON.stringify({ texto, idioma }), formato: FORMATO_NORMALIZAR,
        maxTokens: TOKENS.normalizar.saida, timeoutMs: 10_000,
      });
      return { ...resto, json: json && { status: ASSUNTOS[json.assunto], conceito: json.conceito, rotulos: json.rotulos } };
    },
    gerar: (conceito) => cliente.completarJson({
      sistema: SISTEMA_GERAR, usuario: JSON.stringify({ concept: conceito }),
      maxTokens: TOKENS.gerar.saida, timeoutMs: 20_000,
    }),
    async vetor(texto) {
      const { vetores, custo: usd } = await cliente.vetores([texto], { timeoutMs: 5000 });
      return { vetor: vetores[0], custo: usd };
    },
  };
}
