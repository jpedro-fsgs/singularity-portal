// A página /privacidade: o que o site guarda, por quanto tempo, para onde vai e o que ele lembra de quem está olhando.
// Os textos estão em i18n.js. Da API vem o que muda sem ninguém mexer neles: quem lê os pedidos, o prazo dos objetos e a data.
import './app/base.js';
import './app/privacidade.css';

import { observarBordas } from './alvorada/js/alvorada.js';
import { idioma, previa, t } from './app/abrir.js';
import { api } from './app/api.js';
import { data, escrita } from './app/blocos.js';
import { el } from './app/dom.js';
import { limparSessao } from './app/sessao.js';
import { ligarTema } from './app/tema.js';

const $ = (s) => document.querySelector(s);
const p = t.privacidade;

// ── o que o site lembra de quem está olhando, e o botão que apaga ─────────
const memoria = $('#memoria'), botao = $('#memoria-botao'), rotuloDoBotao = botao?.firstElementChild; // o dono pode esconder a seção em que ficam

const linha = (nome, valor) => el('div', {}, el('dt', { class: 'alv-meta', text: nome }), el('dd', { text: valor }));
let visita = null; // { contando, visitas, vistoEm, objetos }, como a API mandou
function mostrar(nova) {
  visita = nova;
  if (!memoria) return;
  const { contando, visitas, vistoEm, objetos } = visita;
  memoria.replaceChildren(!contando ? el('p', { text: t.visitas.naoConta }) : !visitas ? el('p', { text: p.visitas.nada }) : el('dl', {},
    linha(p.visitas.vezes, String(visitas)), linha(p.visitas.ultima, data(t, vistoEm, { timeStyle: 'short' })), objetos.length && linha(p.visitas.criou, objetos.map((o) => o.rotulos[idioma]).join(', '))));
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

botao?.addEventListener('click', trocar);
observarBordas();
ligarTema($('#tema'), t.tema);
if (previa) import('./admin/previa.js').then((m) => m.avisar(idioma));
{ const atual = $('#janela-atual'), barra = $('#barra'); barra.scrollLeft = atual.offsetLeft - (barra.clientWidth - atual.offsetWidth) / 2; } // no celular a barra rola

async function perguntar() {
  let fatos;
  try { fatos = await api.privacidade(); } catch { memoria?.replaceChildren(el('p', { text: t.erroFalha })); return; }
  $('#atualizada').textContent = `${p.atualizada} ${data(t, fatos.desde)}`;
  $('#escrita + .parte__texto')?.replaceChildren(...escrita(el, { t, idioma, fatos }));
  mostrar(fatos.visita);
}
perguntar();
addEventListener('pageshow', (ev) => { if (ev.persisted) perguntar(); }); // voltou com o botão do navegador, que traz a página como estava
