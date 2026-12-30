// Peças que as telas do painel repetem, com as classes do Alvorada.
import { el } from '../app/dom.js';

export const NOMES = { pt: 'português', en: 'inglês', es: 'espanhol', 'zh-Hans': 'chinês' };
export const mudancasNoTexto = (n) => (n === 1 ? '1 mudança' : `${n} mudanças`);

const ponto = () => el('span', { class: 'alv-ponto', text: '.' });
/** O alto de cada tela: o comando que a abriria num terminal, e o título. */
export const cabecalho = (comando, titulo) => el('header', { class: 'cabecalho' },
  el('div', { class: 'alv-prompt' }, el('span', { class: 'alv-prompt__usuario', text: 'dono@painel' }), ' :~$ ', el('span', { class: 'alv-prompt__comando', text: comando })),
  el('h1', { class: 'alv-display-l', tabindex: '-1' }, titulo, ponto()));
export const subtitulo = (texto, attrs) => el('h2', { class: 'alv-heading', tabindex: '-1', ...attrs }, texto, ponto());

// ── botões: com href, são links ──────────────────────────────────────────
const clicavel = (attrs, ...filhos) => el(attrs.href ? 'a' : 'button', { type: attrs.href ? null : 'button', ...attrs }, ...filhos);
/** O principal: um por tela. */
export const principal = (texto, attrs = {}) => el('span', { class: 'alv-btn-moldura alv-borda alv-borda--p', 'data-borda': 'acao' }, clicavel({ class: 'alv-btn alv-btn--primario', ...attrs }, texto));
export const secundario = (texto, attrs = {}) => clicavel({ class: 'alv-btn alv-btn--secundario alv-borda alv-borda--p', 'data-borda': 'acao', ...attrs }, el('span', { text: texto }));
export const discreto = (texto, attrs = {}) => clicavel({ class: 'alv-btn alv-btn--texto', ...attrs }, texto);

/** Enquanto a tarefa não termina, o botão não aceita outro clique e, se ela demora, diz o que está acontecendo. */
export async function ocupar(botao, tarefa, texto) {
  if (botao.getAttribute('aria-busy') === 'true') return;
  const onde = botao.querySelector('span') ?? botao, antes = onde.textContent; // no secundário, a Borda mora ao lado do <span>
  botao.setAttribute('aria-busy', 'true');
  if (texto) onde.textContent = texto;
  try { return await tarefa(); }
  finally { botao.removeAttribute('aria-busy'); onde.textContent = antes; }
}

// ── campos ───────────────────────────────────────────────────────────────
/** O que há em volta de toda entrada: em cima, o rótulo e o que fica `aoLado` dele; embaixo, a ajuda ou o erro. */
function criarCampo(tag, { id, rotulo, ajuda = '', ...attrs }, opcoes, ...aoLado) {
  const mensagem = el('span', { class: 'alv-campo__ajuda', id: `${id}-ajuda`, text: ajuda });
  const entrada = el(tag, { class: 'alv-campo__entrada', id, 'aria-describedby': `${id}-ajuda`, autocomplete: 'off', ...attrs }, ...opcoes);
  const elemento = el('div', { class: 'alv-campo' },
    el('div', { class: 'campo__topo' }, el('label', { class: 'alv-campo__rotulo', for: id, text: rotulo }), ...aoLado),
    el('span', { class: 'alv-campo__moldura alv-borda alv-borda--p', 'data-borda': 'foco' }, entrada), mensagem);
  return {
    elemento, entrada,
    ajudar(texto) { ajuda = texto; this.errar(''); },
    errar(texto) {
      elemento.classList.toggle('alv-campo--erro', !!texto);
      entrada.setAttribute('aria-invalid', String(!!texto));
      mensagem.textContent = texto || ajuda;
    },
  };
}
/** Com contador, só quando o fim está perto. `aoLado` do rótulo e `noFim` da mesma linha cabem outras peças. */
export function campoDeTexto({ max = 0, longo = false, aoLado = null, noFim = null, ...resto }) {
  const contador = el('span', { class: 'alv-meta' }), campo = criarCampo(longo ? 'textarea' : 'input', resto, [], aoLado, contador, noFim), { entrada } = campo;
  function medir() {
    const texto = entrada.value, n = [...texto.trim()].length;
    contador.textContent = max && n > max * 0.8 ? `${n} de ${max}` : '';
    if (longo) entrada.rows = Math.min(12, texto.split('\n').reduce((linhas, l) => linhas + Math.max(1, Math.ceil(l.length / 45)), 0)); // onde field-sizing não existe
  }
  entrada.addEventListener('input', medir);
  return { ...campo, escrever(texto) { if (entrada.value !== texto) entrada.value = texto; medir(); } };
}
/** `opcoes`: [valor, nome]. */
export function campoDeEscolha({ opcoes = [], ...resto }) {
  const criar = (lista) => lista.map(([value, nome]) => el('option', { value, text: nome }));
  const campo = criarCampo('select', resto, criar(opcoes)), { entrada } = campo;
  return {
    ...campo,
    /** Troca as opções e fica com `valor` ou, se ele não estiver entre elas, com a primeira. */
    oferecer(lista, valor = entrada.value) { entrada.replaceChildren(...criar(lista)); entrada.value = lista.some(([v]) => v === valor) ? valor : lista[0]?.[0] ?? ''; },
  };
}

/**
 * Um grupo de campos, com o nome e o que fica `aoLado` dele na mesma linha. Embaixo, um botão sairia do lugar quando um erro
 * aparece, e o clique nele se perderia. `titulo`: o grupo é uma seção inteira da tela.
 */
export const agrupar = ({ id, rotulo, ajuda, titulo = false, aoLado = [] }, ...filhos) => el('div', { class: 'campo', role: 'group', 'aria-labelledby': `grupo-${id}` },
  el('div', { class: 'campo__topo' }, el(titulo ? 'h3' : 'span', { class: titulo ? 'alv-title' : 'alv-ui-strong', id: `grupo-${id}`, text: rotulo }), ...aoLado),
  ajuda && el('p', { class: 'alv-campo__ajuda', text: ajuda }), ...filhos);

// ── avisos ───────────────────────────────────────────────────────────────
/** Diz em voz alta, para quem usa leitor de tela, o que mudou na tela. */
export function anunciar(texto) {
  const aviso = document.querySelector('#aviso');
  aviso.textContent = '';
  setTimeout(() => { aviso.textContent = texto; }, 50); // repetir a mesma frase não seria anunciado
}
/** No lugar do que não carregou, o motivo e outra tentativa. */
export const naoCarregou = (erro, tentar) => el('div', { class: 'vazio', role: 'alert' }, el('p', { text: erro.message }), secundario('Tentar de novo', { onclick: tentar }));
export const carregando = () => el('p', { class: 'vazio vazio--esperando', text: 'Carregando…' });

// ── datas e dinheiro ─────────────────────────────────────────────────────
const DIA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }), HORA = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
/** "hoje às 14:02" ou "24/12/2026 às 14:02", no fuso de quem lê. */
export const quando = (ms) => `${DIA.format(ms) === DIA.format(Date.now()) ? 'hoje' : DIA.format(ms)} às ${HORA.format(ms)}`;
/** A meia-noite de Londres, que é quando o servidor vira o dia, na hora de quem lê. */
export const viradaDoDia = () => HORA.format(Date.UTC(2026, 0, 1));
const DOLAR = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' }), DECIMAL = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
export const dolares = (usd) => DOLAR.format(usd);
/** "0,125", para um campo: um preço de milésimos não pode ser arredondado. */
export const decimal = (n) => DECIMAL.format(n);
const MIUDO = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD', maximumSignificantDigits: 2 });
/** "US$ 0,00028": o que custa uma pergunta ao LLM. */
export const custo = (usd) => MIUDO.format(usd);
