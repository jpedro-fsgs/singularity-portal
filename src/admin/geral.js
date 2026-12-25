// Visão geral: como vai o site e o que precisa do dono.
import { el } from '../app/dom.js';
import { pedir } from './api.js';
import { criarCartao, enderecoDasOrbitas } from './orbitas.js';
import { cabecalho, carregando, discreto, dolares, naoCarregou, quando, subtitulo, viradaDoDia } from './pecas.js';

// os avisos de server/vigia.js: o que houve, o que fazer e onde
const AVISOS = {
  llm: ['O LLM parou de responder.', 'Ninguém cria nada novo até ele voltar. Teste de novo para ver o motivo.', ['Testar o LLM →', '#/llm']],
  sem_llm: ['Falta escolher o LLM.', 'Sem ele, ninguém consegue criar nada novo no site.', ['Escolher o LLM →', '#/llm']],
  teto: ['Acabou o que o teto do dia já liberou.', 'Quem pede algo novo lê um aviso, e o que já existe continua no ar. Espere, ou aumente TETO_DIARIO_USD no servidor.'],
  copia: ['A cópia do banco falhou.', 'Confira o espaço em disco do servidor.'],
  erro: ['Um visitante encontrou um defeito na última hora.', 'O motivo está no log do servidor.'],
};
const RECENTES = 6;

function verAvisos({ avisos, llm }) {
  const todos = llm.origem === 'nenhum' ? ['sem_llm', ...avisos.filter((a) => a !== 'llm')] : avisos;
  if (!todos.length) return el('p', { class: 'alv-status alv-status--ok' }, el('span', { class: 'alv-status__ponto', 'aria-hidden': 'true' }), 'Tudo em ordem');
  return el('ul', { class: 'avisos' }, ...todos.map((a) => {
    const [houve, fazer, onde] = AVISOS[a];
    return el('li', {}, el('strong', { text: houve }), ` ${fazer} `, onde && el('a', { href: onde[1], text: onde[0] }));
  }));
}

const numero = (nome, valor, detalhe, ...mais) => el('div', { class: 'numero alv-borda' },
  el('dt', { class: 'alv-ui-label', text: nome }), el('dd', { class: 'alv-title', text: valor }), el('dd', { class: 'alv-ui-body-s' }, detalhe, ...mais));

const DE_ONDE = { painel: 'Escolhido aqui no painel.', env: 'Vem do .env do servidor.', simulado: 'Não é um LLM de verdade.' };
const sobreOLlm = ({ origem, provar, provadoEm }) => {
  if (origem === 'nenhum') return 'Ninguém consegue criar nada novo.';
  const teste = !provar ? 'O teste diário só acontece no servidor publicado.' : provadoEm ? `Respondeu ao teste ${quando(provadoEm)}.` : 'Ainda não respondeu ao teste desde que o servidor subiu.';
  return `${DE_ONDE[origem]} ${teste}`;
};

const verNumeros = ({ orbitas: o, visitantes: v, gasto, llm, copiadoEm, pagina }) => el('dl', { class: 'numeros' },
  numero('Visitantes', v.todos.toLocaleString('pt-BR'), `${v.voltaram.toLocaleString('pt-BR')} já ${v.voltaram === 1 ? 'voltou' : 'voltaram'}. Cada navegador conta como um. Quem pede para ser esquecido sai da conta.`),
  numero('Em órbita', `${o.orbita} de ${o.maximo}`, `Fixados: ${o.fixado}. Fora de órbita: ${o.guardado} guardados e ${o.bloqueado} bloqueados.`),
  numero('Gasto de hoje', dolares(gasto.hoje), `De ${dolares(gasto.liberado)} liberados até agora. O teto do dia é ${dolares(gasto.teto)} e recomeça às ${viradaDoDia()}.`),
  numero('LLM', llm.nome, sobreOLlm(llm), ' ', el('a', { href: '#/llm', text: llm.origem === 'nenhum' ? 'Escolher →' : 'Trocar →' })),
  numero('Cópia do banco', copiadoEm ? quando(copiadoEm) : 'nenhuma ainda', 'Uma por dia, no próprio servidor. Leve uma para fora de vez em quando.'),
  numero('Página', pagina.versao ? `versão ${pagina.versao}` : 'original', pagina.versao ? `No ar desde ${quando(pagina.publicadaEm)}.` : 'Os textos são os do código.', ' ', el('a', { href: '#/pagina', text: 'Editar →' })));

export function telaGeral() {
  const corpo = el('div', { class: 'tela-corpo' }, carregando());
  async function carregar() {
    try {
      const [resumo, { itens }] = await Promise.all([pedir('GET', '/resumo'), pedir('GET', '/orbitas')]);
      corpo.replaceChildren(verAvisos(resumo), verNumeros(resumo), subtitulo('Últimos objetos'),
        itens.length ? el('ul', { class: 'cartoes' }, ...itens.slice(0, RECENTES).map((i) => el('li', {}, criarCartao(i).elemento))) : el('p', { class: 'vazio', text: 'Ninguém criou nada ainda.' }),
        discreto('Ver todas as órbitas →', { href: enderecoDasOrbitas() }));
    } catch (e) { corpo.replaceChildren(naoCarregou(e, carregar)); }
  }
  carregar();
  return { elemento: el('div', { class: 'tela' }, cabecalho('uptime', 'Visão geral'), corpo), ir() {} };
}
