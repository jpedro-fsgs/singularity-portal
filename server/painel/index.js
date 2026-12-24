// O painel do dono (/admin): quem entra, as órbitas, o que está na página e um resumo de como vai o site.
import { criarAcesso } from './acesso.js';
import { criarOrbitas } from './orbitas.js';
import { criarPagina } from './pagina.js';

export function criarPainel({ config, banco, limites, desejos, vigia, copias, provedor, agora = Date.now, log }) {
  const orbitas = criarOrbitas({ banco, desejos, limites: config.limites, agora, log });
  const pagina = criarPagina({ banco, agora });
  return {
    acesso: criarAcesso({ banco, agora }),
    orbitas,
    pagina,
    resumo() {
      const { versao, criadaEm } = pagina.noAr();
      return {
        avisos: vigia.avisos(),
        orbitas: orbitas.contar(),
        gasto: { hoje: limites.gastoHoje(), liberado: limites.liberado(), teto: config.limites.tetoDiarioUsd },
        llm: { nome: provedor.nome, provar: vigia.provar, provadoEm: vigia.provadoEm() },
        copiadoEm: copias.ultimaEm(),
        pagina: { versao, publicadaEm: criadaEm },
      };
    },
  };
}
