// Um provedor sabe normalizar um desejo, gerar a geometria e (se tiver) calcular vetores.
import { criarCliente } from './cliente.js';
import { FORMATO_NORMALIZAR, SISTEMA_GERAR, SISTEMA_NORMALIZAR } from './prompts.js';
import { criarSimulado } from './simulado.js';

// Pior caso de cada chamada, em tokens: base da reserva no teto diário (ver limites.js)
const TOKENS = {
  normalizar: { entrada: 900, saida: 300 },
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
    custoMaximo: {
      normalizar: custo(TOKENS.normalizar, c.precos),
      gerar: custo(TOKENS.gerar, c.precos),
      vetor: custo(TOKENS.vetor, { entrada: c.precos.embedding, saida: 0 }),
    },
    // o texto do visitante vai dentro de um JSON na mensagem do usuário: é dado, não instrução
    normalizar: (texto, idioma) => cliente.completarJson({
      sistema: SISTEMA_NORMALIZAR, usuario: JSON.stringify({ texto, idioma }), formato: FORMATO_NORMALIZAR,
      maxTokens: TOKENS.normalizar.saida, timeoutMs: 10_000,
    }),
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
