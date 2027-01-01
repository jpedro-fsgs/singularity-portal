// O painel do dono (/admin): as órbitas, o que está na página e um resumo de como vai o site.
import { criarAssistente } from './assistente.js';
import { criarIa } from './ia.js';
import { criarEscolha } from './llm.js';
import { criarOrbitas } from './orbitas.js';
import { criarPagina } from './pagina.js';

export function criarPainel({ config, banco, limites, desejos, visitantes, vigia, copias, llm, agora = Date.now, log, deps }) {
  const ia = criarIa({ config, banco, limites, llm, deps, log });
  const orbitas = criarOrbitas({ banco, desejos, ia: ia.provedor, limites: config.limites, agora, log });
  const pagina = criarPagina({ banco, agora });
  return {
    orbitas,
    pagina,
    llm: criarEscolha({ llm, config, banco, desejos, vigia, agora, deps }),
    ia,
    assistente: criarAssistente({ llm: ia.provedor, limites, pagina }),
    resumo() {
      const { versao, criadaEm } = pagina.noAr();
      return {
        avisos: vigia.avisos(),
        orbitas: orbitas.contar(),
        visitantes: visitantes.contar(),
        gasto: { hoje: limites.gastoHoje(), liberado: limites.liberado(), teto: config.limites.tetoDiarioUsd },
        llm: { nome: llm.provedor().nome, origem: llm.origem(), provar: vigia.provar, provadoEm: vigia.provadoEm() },
        copiadoEm: copias.ultimaEm(),
        pagina: { versao, publicadaEm: criadaEm },
      };
    },
  };
}
