// O que o servidor faz sozinho, a cada 15 minutos (faxina, cópia do dia, prova do LLM), e os avisos para o dono.
import { custoDeUmObjeto, falhaDoLlm } from './desejos.js';

const HORA = 3600 * 1000, DIA = 24 * HORA;

/** @param {{ provar: boolean }} o provar: pergunta algo ao LLM uma vez por dia, para a chave vencida aparecer antes do visitante */
export function criarVigia({ desejos, limites, visitantes, copias, provedor, provar, agora = Date.now, log = { info() {}, warn() {}, error() {} } }) {
  let suspeito = true, llmFalhou = false, provadoEm = -Infinity; // a primeira ronda sempre prova
  let copiaFalhou = false, erroEm = -Infinity, anteriores = '';

  /** Um visitante recebeu um erro. Do LLM, pode ser um soluço: quem decide é a prova, na próxima ronda. */
  const falhou = (erro) => { if (falhaDoLlm(erro)) suspeito = true; else erroEm = agora(); };

  const avisos = () => [
    llmFalhou && 'llm',
    limites.acabou(custoDeUmObjeto(provedor())) && 'teto',
    copiaFalhou && 'copia',
    agora() - erroEm < HORA && 'erro',
  ].filter(Boolean);

  function copiar() {
    try {
      if (!copias.emDia()) log.info({ arquivo: copias.copiar() }, 'banco copiado');
      copiaFalhou = false;
    } catch (e) { copiaFalhou = true; log.error({ erro: e.message }, 'a cópia do banco falhou'); }
  }

  async function provarLlm() {
    if (!provar || !(suspeito || llmFalhou || agora() - provadoEm >= DIA)) return;
    try {
      if (!(await desejos.provar())) return; // o teto não deixou: fica para a próxima ronda
      suspeito = llmFalhou = false;
      provadoEm = agora();
      log.info('o LLM passou na prova');
    } catch (e) {
      if (!falhaDoLlm(e)) throw e;
      llmFalhou = true;
      log.error({ erro: e.message, motivo: e.motivo }, 'o LLM não passou na prova'); // o texto da prova é do site: o motivo pode ir para o log
    }
  }

  function anotar() {
    const atuais = avisos().join(', ');
    if (atuais !== anteriores) log.warn({ avisos: atuais || 'nenhum' }, 'os avisos mudaram');
    anteriores = atuais;
  }

  return {
    falhou, provar,
    /** O dono trocou o LLM pelo painel. `provado`: ele acabou de passar no teste; senão, quem diz é a próxima ronda. */
    trocouLlm(provado) { suspeito = !provado; llmFalhou = false; provadoEm = provado ? agora() : -Infinity; },
    /** O que precisa do dono agora: 'llm', 'teto', 'copia' ou 'erro'. Sem números, porque /api/avisos é público. */
    avisos,
    /** Quando o LLM passou na prova pela última vez; null se ainda não passou desde que o servidor subiu. */
    provadoEm: () => (Number.isFinite(provadoEm) ? provadoEm : null),
    /** Nunca lança: uma tarefa que quebra não impede as outras nem derruba o servidor. */
    async ronda() {
      for (const tarefa of [desejos.faxina, visitantes.faxina, copiar, provarLlm, anotar]) {
        try { await tarefa(); } catch (e) { falhou(e); log.error({ erro: e.message }, 'a ronda falhou'); }
      }
    },
  };
}
