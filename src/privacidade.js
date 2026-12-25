// A página /privacidade: o que o site guarda, por quanto tempo, para onde vai e o que ele lembra de quem está olhando.
// Os textos estão em i18n.js. Da API vem o que muda sem ninguém mexer neles: quem lê os pedidos, o prazo dos objetos e a data.
import './app/base.js';
import './app/privacidade.css';

import { observarBordas } from './alvorada/js/alvorada.js';
import { contato, idioma, previa, t } from './app/abrir.js';
import { api } from './app/api.js';
import { contatos } from './app/conteudo.js';
import { el } from './app/dom.js';
import { GUARDADOS } from './app/guardados.js';
import { limparSessao } from './app/sessao.js';
import { ligarTema } from './app/tema.js';

const $ = (s) => document.querySelector(s);
const p = t.privacidade;

document.title = `${p.titulo} · joão pedro gonçalves.`;
$('meta[name="description"]').content = p.abertura;
$('#janela-atual').textContent = `5:${p.link}`;

// ── datas e prazos, como se escrevem em cada idioma ──────────────────────
/** Nos textos em chinês, algarismos e letras têm um espaço entre si, que o navegador não põe. */
const espacar = (texto) => texto.replace(/(\p{Script=Han})(\d)/gu, '$1 $2').replace(/(\d)(\p{Script=Han})/gu, '$1 $2');
const prazo = (quanto, unidade) => espacar(new Intl.NumberFormat(t.htmlLang, { style: 'unit', unit: unidade, unitDisplay: 'long' }).format(quanto));
const data = (ms, comHora = {}) => espacar(new Intl.DateTimeFormat(t.htmlLang, { dateStyle: 'long', ...comHora }).format(ms));

// ── as partes ────────────────────────────────────────────────────────────
const paragrafos = (textos) => textos.map((texto) => el('p', { text: texto }));
const parte = (id, titulo, ...filhos) => el('section', { class: 'parte', 'aria-labelledby': id },
  el('h2', { class: 'alv-title', id, text: titulo }), el('div', { class: 'parte__texto alv-ui-body' }, ...filhos));

/** `llm`: quem lê (ver quemLe, em server/llm/servicos.js). `dias`: quanto o objeto fica em órbita. */
function escrita({ llm, dias }) {
  const deFora = llm.onde === 'servico' || llm.onde === 'outro', emenda = idioma === 'zh-Hans' ? '' : ' ';
  return paragrafos(p.escrita.texto.map((texto) => (texto.includes('{servico}') && deFora ? `${texto}${emenda}${p.escrita.deFora}` : texto)
    .replaceAll('{servico}', () => llm.nome ?? p.servico[llm.onde]).replaceAll('{dias}', () => prazo(dias, 'day'))));
}
const comEscrita = parte('escrita', p.escrita.titulo, ...escrita({ llm: { onde: 'outro' }, dias: 7 })); // vale para qualquer LLM, se a API não responder

const lista = el('dl', { class: 'guardados' }, ...GUARDADOS.map(({ nome, onde, prazo: quanto, texto }) => el('div', { class: 'guardados__item' },
  el('dt', {}, el('code', { class: 'alv-code', text: nome }), el('span', { class: 'alv-meta', text: `${onde} · ${quanto ? prazo(...quanto) : p.navegador.semPrazo}` })),
  el('dd', { text: p.navegador.itens[texto] }))));

const falar = el('div', { class: 'parte__contatos' }, ...contatos(contato).map(({ rotulo, ...attrs }) => el('a', { class: 'alv-btn alv-btn--secundario alv-borda alv-borda--p', 'data-borda': 'acao', ...attrs, text: rotulo })));

// ── o que o site lembra de quem está olhando, e o botão que apaga ─────────
const memoria = el('div', { class: 'quadro__memoria' }), botao = el('button', { class: 'alv-btn alv-btn--secundario alv-borda alv-borda--p', 'data-borda': 'acao', type: 'button', hidden: true, onclick: trocar });
const rotuloDoBotao = el('span', {});
botao.append(rotuloDoBotao);
const quadro = el('section', { class: 'quadro alv-card alv-borda', 'aria-labelledby': 'quadro' },
  el('div', { class: 'alv-card__cabecalho', 'aria-hidden': 'true' }, el('span', { text: 'sp_visita' }), el('span', { text: 'cookie' })),
  el('div', { class: 'alv-card__corpo' }, el('h3', { class: 'alv-ui-strong', id: 'quadro', text: p.visitas.quadro }), memoria, botao));

const linha = (nome, valor) => el('div', {}, el('dt', { class: 'alv-meta', text: nome }), el('dd', { text: valor }));
let visita = null; // { contando, visitas, vistoEm, objeto }, como a API mandou
function mostrar(nova) {
  visita = nova;
  const { contando, visitas, vistoEm, objeto } = visita;
  memoria.replaceChildren(!contando ? el('p', { text: t.visitas.naoConta }) : !visitas ? el('p', { text: p.visitas.nada }) : el('dl', {},
    linha(p.visitas.vezes, String(visitas)), linha(p.visitas.ultima, data(vistoEm, { timeStyle: 'short' })), objeto && linha(p.visitas.criou, objeto.rotulos[idioma])));
  rotuloDoBotao.textContent = !contando ? t.visitas.contar : visitas ? t.visitas.esquecer : p.visitas.naoContar;
  botao.hidden = !navigator.cookieEnabled; // sem cookies, não há conta nem onde guardar o pedido
}
async function trocar() {
  if (botao.getAttribute('aria-busy') === 'true') return;
  memoria.style.minHeight = `${memoria.getBoundingClientRect().height}px`; // o texto novo pode ser mais curto, e o botão fica onde a pessoa clicou
  if (previa) { mostrar(visita.contando ? { contando: false } : { contando: true, visitas: 0 }); return; } // só para o dono ler os outros textos
  memoria.setAttribute('role', 'status'); // o que muda daqui em diante, o leitor de tela diz
  botao.setAttribute('aria-busy', 'true');
  try {
    if (visita.contando) { await api.esquecer(); limparSessao(); } else await api.visita({ contar: true });
    mostrar((await api.privacidade()).visita);
  } catch { memoria.replaceChildren(el('p', { text: t.erroFalha })); }
  botao.removeAttribute('aria-busy');
}

$('#conteudo').append(
  comEscrita,
  parte('visitas', p.visitas.titulo, ...paragrafos(p.visitas.texto), quadro),
  parte('ip', p.ip.titulo, ...paragrafos(p.ip.texto)),
  parte('navegador', p.navegador.titulo, ...paragrafos(p.navegador.texto), lista),
  parte('ausentes', p.ausentes.titulo, ...paragrafos(p.ausentes.texto)),
  parte('direitos', p.direitos.titulo, ...paragrafos(p.direitos.texto), falar),
);
observarBordas();
ligarTema($('#tema'), t.tema);
if (previa) import('./admin/previa.js').then((m) => m.avisar(idioma));
{ const atual = $('#janela-atual'), barra = $('#barra'); barra.scrollLeft = atual.offsetLeft - (barra.clientWidth - atual.offsetWidth) / 2; } // no celular a barra rola

async function perguntar() {
  let fatos;
  try { fatos = await api.privacidade(); } catch { memoria.replaceChildren(el('p', { text: t.erroFalha })); return; }
  $('#atualizada').textContent = `${p.atualizada} ${data(fatos.desde)}`;
  comEscrita.lastElementChild.replaceChildren(...escrita(fatos));
  mostrar(fatos.visita);
}
perguntar();
addEventListener('pageshow', (ev) => { if (ev.persisted) perguntar(); }); // voltou com o botão do navegador, que traz a página como estava
