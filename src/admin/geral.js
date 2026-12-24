// Visão geral: como vai o site e o que precisa do dono.
import { el } from '../app/dom.js';
import { pedir } from './api.js';
import { criarCartao, enderecoDasOrbitas } from './orbitas.js';
import { cabecalho, carregando, discreto, dolares, naoCarregou, quando, subtitulo, viradaDoDia } from './pecas.js';

// os avisos de server/vigia.js: o que houve e o que fazer
const AVISOS = {
  llm: ['O LLM parou de responder.', 'Ninguém cria nada novo até ele voltar. Confira a chave e o saldo no provedor; o motivo está no log do servidor.'],
  teto: ['Acabou o que o teto do dia já liberou.', 'Quem pede algo novo lê um aviso, e o que já existe continua no ar. Espere, ou aumente TETO_DIARIO_USD no servidor.'],
  copia: ['A cópia do banco falhou.', 'Confira o espaço em disco do servidor.'],
  erro: ['Um visitante encontrou um defeito na última hora.', 'O motivo está no log do servidor.'],
};
const RECENTES = 6;

const verAvisos = (avisos) => (avisos.length
  ? el('ul', { class: 'avisos' }, ...avisos.map((a) => el('li', {}, el('strong', { text: AVISOS[a][0] }), ' ', AVISOS[a][1])))
  : el('p', { class: 'alv-status alv-status--ok' }, el('span', { class: 'alv-status__ponto', 'aria-hidden': 'true' }), 'Tudo em ordem'));

const numero = (nome, valor, detalhe) => el('div', { class: 'numero alv-borda' },
  el('dt', { class: 'alv-ui-label', text: nome }), el('dd', { class: 'alv-title', text: valor }), el('dd', { class: 'alv-ui-body-s', text: detalhe }));

const testeDoLlm = ({ provar, provadoEm }) => {
  if (!provar) return 'O teste diário só acontece no servidor publicado.';
  return provadoEm ? `Respondeu ao teste ${quando(provadoEm)}.` : 'Ainda não respondeu ao teste desde que o servidor subiu.';
};

const verNumeros = ({ orbitas: o, gasto, llm, copiadoEm, pagina }) => el('dl', { class: 'numeros' },
  numero('Em órbita', `${o.orbita} de ${o.maximo}`, `Fixados: ${o.fixado}. Fora de órbita: ${o.guardado} guardados e ${o.bloqueado} bloqueados.`),
  numero('Gasto de hoje', dolares(gasto.hoje), `De ${dolares(gasto.liberado)} liberados até agora. O teto do dia é ${dolares(gasto.teto)} e recomeça às ${viradaDoDia()}.`),
  numero('LLM', llm.nome, testeDoLlm(llm)),
  numero('Cópia do banco', copiadoEm ? quando(copiadoEm) : 'nenhuma ainda', 'Uma por dia, no próprio servidor. Leve uma para fora de vez em quando.'),
  numero('Página', pagina.versao ? `versão ${pagina.versao}` : 'original', pagina.versao ? `No ar desde ${quando(pagina.publicadaEm)}.` : 'Os textos são os do código.'));

export function telaGeral() {
  const corpo = el('div', { class: 'tela-corpo' }, carregando());
  async function carregar() {
    try {
      const [resumo, { itens }] = await Promise.all([pedir('GET', '/resumo'), pedir('GET', '/orbitas')]);
      corpo.replaceChildren(verAvisos(resumo.avisos), verNumeros(resumo), subtitulo('Últimos objetos'),
        itens.length ? el('ul', { class: 'cartoes' }, ...itens.slice(0, RECENTES).map((i) => el('li', {}, criarCartao(i).elemento))) : el('p', { class: 'vazio', text: 'Ninguém criou nada ainda.' }),
        discreto('Ver todas as órbitas →', { href: enderecoDasOrbitas() }));
    } catch (e) { corpo.replaceChildren(naoCarregou(e, carregar)); }
  }
  carregar();
  return { elemento: el('div', { class: 'tela' }, cabecalho('uptime', 'Visão geral'), corpo), ir() {} };
}
