// Singularity Portal — ponto de entrada.
import '@fontsource/funnel-display/700.css';
import '@fontsource/funnel-display/800.css';
import '@fontsource/geist-sans/400.css';
import '@fontsource/geist-sans/500.css';
import '@fontsource/geist-sans/600.css';
import '@fontsource/geist-mono/300.css';
import '@fontsource/geist-mono/400.css';
import '@fontsource/geist-mono/600.css';
import './alvorada/css/alvorada.css';
import './app/estilo.css';

import { observarBordas, temaAtual, definirTema } from './alvorada/js/alvorada.js';
import { detectarIdioma, textos } from './app/i18n.js';
import { glitch } from './app/glitch.js';
import { decidirModo, salvarResultado } from './app/capacidade.js';
import { api } from './app/api.js';
import { lerSessao, gravarSessao, limparSessao } from './app/sessao.js';
import { abrirCaptcha } from './app/captcha.js';
import { CONTATO, LINKS_PROJETOS } from './app/config.js';

const $ = (s) => document.querySelector(s);
const idioma = detectarIdioma();
const t = textos(idioma);

// ── textos ───────────────────────────────────────────────────────────────
document.documentElement.lang = t.htmlLang;
const pegar = (chave) => chave.split('.').reduce((o, k) => o?.[k], t);
document.querySelectorAll('[data-i18n]').forEach((n) => {
  const k = n.dataset.i18n;
  n.textContent = k === 'saudacaoCompleta' ? `${t.saudacao} João Pedro${t.ponto}` : pegar(k);
});
$('#desejo').placeholder = t.placeholder;
document.querySelectorAll('[data-janela]').forEach((a) => { const i = Number(a.dataset.janela); a.textContent = `${i}:${t.nav[i]}`; });

function el(tag, attrs = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v); }
  e.append(...filhos.filter((f) => f != null));
  return e;
}

// 3ª tela: projetos, sobre, stack, contato
t.projetos.forEach((p, i) => {
  const link = LINKS_PROJETOS[p.slug];
  const card = el(link ? 'a' : 'article', { class: 'alv-card alv-borda', href: link || null, target: link ? '_blank' : null, rel: link ? 'noopener' : null },
    el('div', { class: 'alv-card__cabecalho' }, el('span', { text: `~/projetos/${p.slug}` }), el('span', { text: 'zsh' })),
    el('div', { class: 'alv-card__corpo' },
      el('h3', { class: 'alv-card__titulo' }, el('span', { class: 'alv-card__indice', text: `[${i + 1}]` }), p.titulo),
      el('p', { class: 'alv-card__descricao', text: p.descricao }),
      el('div', { class: 'alv-tags' }, ...p.tags.map((tag) => el('span', { class: 'alv-tag', text: tag })))));
  $('#lista-projetos').append(card);
});
t.sobre.forEach((txt) => $('#sobre-paragrafos').append(el('p', { class: 'alv-body-mono', text: txt })));
t.stack.forEach((s) => $('#lista-stack').append(el('span', { class: 'alv-tag', text: s })));
{
  const links = [
    CONTATO.email && { href: `mailto:${CONTATO.email}`, rotulo: 'email.sh' },
    CONTATO.github && { href: CONTATO.github, rotulo: 'github.sh ↗', externo: true },
    CONTATO.linkedin && { href: CONTATO.linkedin, rotulo: 'linkedin.sh ↗', externo: true },
  ].filter(Boolean);
  links.forEach((l, i) => {
    const a = el('a', { class: i === 0 ? 'alv-btn alv-btn--primario' : 'alv-btn alv-btn--secundario alv-borda alv-borda--p', 'data-borda': i === 0 ? null : 'acao', href: l.href, target: l.externo ? '_blank' : null, rel: l.externo ? 'noopener' : null, text: l.rotulo });
    $('#contato-links').append(i === 0 ? el('span', { class: 'alv-btn-moldura alv-borda alv-borda--p', 'data-borda': 'acao' }, a) : a);
  });
}

observarBordas();

// ── tema ─────────────────────────────────────────────────────────────────
const botaoTema = $('#tema');
const rotularTema = () => { botaoTema.textContent = t.tema[temaAtual()]; };
botaoTema.addEventListener('click', () => {
  const novo = temaAtual() === 'noite' ? 'dia' : 'noite';
  definirTema(novo);
  try { localStorage.setItem('sp:tema', novo); } catch { /* segue sem lembrar */ }
  rotularTema();
});
matchMedia('(prefers-color-scheme: light)').addEventListener('change', rotularTema);
rotularTema();

// ── saudação com glitch ──────────────────────────────────────────────────
const intro = glitch($('#saudacao-glitch'), t.saudacao);

// ── scroll: barra, aproximação da câmera e vidro da nave ─────────────────
const janelas = [...document.querySelectorAll('[data-janela]')];
const alvos = janelas.map((a) => document.querySelector(a.getAttribute('href')));
const vidro = $('.vidro');
let cena = null;
let pendenteScroll = false;
function aoRolar() {
  if (pendenteScroll) return;
  pendenteScroll = true;
  requestAnimationFrame(() => {
    pendenteScroll = false;
    const h = innerHeight;
    const clamp = (x) => Math.min(1, Math.max(0, x));
    const aprox = clamp(1 - $('#que-haja').getBoundingClientRect().top / h);
    const nave = clamp(1 - ($('#projetos').getBoundingClientRect().top - h * 0.1) / (h * 0.7));
    vidro.style.setProperty('--nave', nave.toFixed(3));
    cena?.definirScroll(aprox, nave);
    // janela atual: a última seção cujo topo passou do meio da tela
    let atual = 0;
    alvos.forEach((s, i) => { if (s.getBoundingClientRect().top < h * 0.5) atual = i; });
    janelas.forEach((a, i) => (i === atual ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  });
}
addEventListener('scroll', aoRolar, { passive: true });
addEventListener('resize', aoRolar);
aoRolar();

// ── propaganda e estado do campo ─────────────────────────────────────────
const form = $('#criar'), entrada = $('#desejo'), campo = $('#criar-campo'), ajuda = $('#desejo-ajuda'), botaoCriar = $('#criar-botao');
const propaganda = $('#propaganda'), propagandaTexto = $('#propaganda-texto');

function mostrarPropaganda(caso, { focar = true } = {}) {
  const chave = caso === 'criado' ? (Math.random() < 0.5 ? 'criadoA' : 'criadoB') : caso;
  propagandaTexto.textContent = t.propaganda[chave];
  form.hidden = true;
  propaganda.hidden = false;
  if (focar) propagandaTexto.focus({ preventScroll: true });
}
function mostrarCampo() {
  propaganda.hidden = true;
  form.hidden = false;
  entrada.value = '';
  ocupado(false);
}
function ocupado(sim) {
  entrada.disabled = sim;
  botaoCriar.setAttribute('aria-busy', String(sim));
  botaoCriar.textContent = sim ? t.criando : t.criar;
}
function erro(mensagem) {
  campo.classList.toggle('alv-campo--erro', !!mensagem);
  entrada.setAttribute('aria-invalid', mensagem ? 'true' : 'false');
  ajuda.textContent = mensagem || t.campoAjuda;
}
entrada.addEventListener('input', () => { if (campo.classList.contains('alv-campo--erro')) erro(null); });
$('#dispensar').addEventListener('click', () => mostrarPropaganda('dismiss'));

// status "em órbita · melancia" na 1ª tela
function statusSessao(rotulo) {
  $('#status-sessao').hidden = !rotulo;
  $('#status-texto').textContent = rotulo ? `${t.emOrbita} · ${rotulo}` : '';
}

// ── modos: completa ou leve ──────────────────────────────────────────────
let modo = 'completa';

function entrarModoLeve(motivo) {
  modo = 'leve';
  document.documentElement.classList.add('modo-leve');
  cena?.destroy(); cena = null;
  $('#cena').hidden = true;
  $('#leve').hidden = false;
  $('#leve').setAttribute('role', 'img');
  $('#leve').setAttribute('aria-label', t.leveRotulo);
  $('#carregar').hidden = false;
  statusSessao(null);
  console.info('[singularity] versão leve:', motivo);
  if (propaganda.hidden) mostrarCampo();
}

$('#carregar').addEventListener('click', async () => {
  salvarResultado('completa', 'forcado');
  document.documentElement.classList.remove('modo-leve');
  $('#leve').hidden = true; $('#cena').hidden = false;
  $('#carregar').hidden = true;
  modo = 'completa';
  await montarCompleta({ forcado: true });
});

async function montarCompleta({ medir = false, ajustes = false, forcado = false } = {}) {
  const { criarCena } = await import('./app/cena.js'); // three.js só carrega na versão completa
  cena = criarCena($('#cena'), {
    rotulo: t.cenaRotulo,
    ajustes,
    aoRebaixar: (degrau) => { if (degrau >= 2) document.documentElement.classList.add('sem-blur'); },
    aoLeve: (fps) => { if (!forcado) { salvarResultado('leve', `monitor-${Math.round(fps)}fps`); entrarModoLeve('monitor'); } },
  });
  aoRolar();
  if (import.meta.env.DEV) window.__cena = cena;

  // medição real escondida na intro (descarta 15 frames, mede 60)
  if (medir) {
    const fps = await cena.medirInicial();
    if (fps < 30) { salvarResultado('leve', `medido-${Math.round(fps)}fps`); entrarModoLeve('medicao'); return; }
    salvarResultado('completa', ajustes ? 'tier-2' : `medido-${Math.round(fps)}fps`);
  }
  await sincronizarUniverso({ inicial: true });
}

// ── universo e sessão ────────────────────────────────────────────────────
async function sincronizarUniverso({ inicial = false } = {}) {
  if (!cena) return;
  let lista;
  try { lista = await api.universo(); } catch { return; }
  if (!cena || !lista) return;
  const vivos = new Set(lista.map((o) => o.id));
  cena.ids().forEach((id) => { if (!vivos.has(id)) cena.removerObjeto(id); });
  lista.forEach((o) => cena.adicionarObjeto(o, { surgir: !inicial }));

  const sessao = lerSessao();
  if (sessao && vivos.has(sessao.id)) {
    cena.marcarSessao(sessao.id);
    if (inicial) { cena.focar(sessao.id); mostrarPropaganda('criado', { focar: false }); }
    statusSessao(sessao.rotulo);
  } else if (sessao) {
    // objeto da sessão destruído: volta para a visão aberta e o campo reaparece
    limparSessao();
    cena.focar(null);
    statusSessao(null);
    if (form.hidden) mostrarCampo();
  }
}
setInterval(() => { if (!document.hidden) sincronizarUniverso(); }, 60_000);

function materializar(objeto, caso) {
  if (cena) {
    cena.adicionarObjeto(objeto, { sessao: true, surgir: true });
    cena.marcarSessao(objeto.id);
    cena.focar(objeto.id);
  }
  gravarSessao(objeto);
  statusSessao(objeto.rotulo);
  mostrarPropaganda(caso);
}

// ── "Que haja…" ──────────────────────────────────────────────────────────
form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const texto = entrada.value.trim();
  if (!texto) { erro(t.erroVazio); entrada.focus({ preventScroll: true }); return; }
  erro(null);
  if (modo === 'leve') { mostrarPropaganda('leve'); return; } // a versão leve não chama a API

  ocupado(true);
  let r;
  try { r = await api.normalizar(texto, idioma); }
  catch { ocupado(false); erro(t.erroFalha); return; }

  if (r.status === 'cache') { ocupado(false); materializar(r.objeto, 'cache'); return; } // cache hit pula o CAPTCHA
  if (r.status !== 'ok') { ocupado(false); mostrarPropaganda(r.status in t.propaganda ? r.status : 'gibberish'); return; }

  const pronto = api.gerar(r.conceito, r.rotulo);
  const captcha = abrirCaptcha({ dialogo: $('#captcha'), t, pronto, rotuloObjeto: r.rotulo });
  let objeto;
  try { objeto = await pronto; }
  catch { await captcha; ocupado(false); erro(t.erroFalha); entrada.focus({ preventScroll: true }); return; }
  await captcha;
  ocupado(false);
  if (!objeto) { erro(t.erroFalha); return; }
  materializar(objeto, 'criado');
});

// ── início ───────────────────────────────────────────────────────────────
(async () => {
  const decisao = await decidirModo();
  if (decisao.modo === 'leve') { entrarModoLeve(decisao.motivo); return; }
  await montarCompleta({ medir: decisao.medir, ajustes: decisao.ajustes, forcado: decisao.motivo === 'forcado' });
  await intro;
})();
