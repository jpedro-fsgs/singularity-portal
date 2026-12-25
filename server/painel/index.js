// O painel do dono (/admin): quem entra, as órbitas, o que está na página e um resumo de como vai o site.
import { criarAcesso } from './acesso.js';
import { criarAssistente } from './assistente.js';
import { criarEscolha } from './llm.js';
import { criarOrbitas } from './orbitas.js';
import { criarPagina } from './pagina.js';

export function criarPainel({ config, banco, limites, desejos, visitantes, vigia, copias, llm, agora = Date.now, log, deps }) {
  const orbitas = criarOrbitas({ banco, desejos, limites: config.limites, agora, log });
  const pagina = criarPagina({ banco, agora });
  return {
    acesso: criarAcesso({ banco, agora }),
    orbitas,
    pagina,
    llm: criarEscolha({ llm, config, banco, desejos, vigia, agora, deps }),
    assistente: criarAssistente({ llm: llm.provedor, limites, pagina }),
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
