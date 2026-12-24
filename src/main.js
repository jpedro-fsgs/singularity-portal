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
import { LIMIARES, decidirModo, propagandaDaLeve, salvarResultado } from './app/capacidade.js';
import { api } from './app/api.js';
import { lerSessao, gravarSessao, limparSessao } from './app/sessao.js';
import { abrirCaptcha } from './app/captcha.js';
import { criarLeve } from './app/leve.js';
import { CONTATO, LINKS_PROJETOS } from './app/config.js';

const $ = (s) => document.querySelector(s);
const idioma = detectarIdioma();
const t = textos(idioma);
let modo = 'completa'; // ou 'leve'
let cena = null;       // só na versão completa
let leve = null;       // só na versão leve
let motivoDaLeve = '';

// ── textos ───────────────────────────────────────────────────────────────
document.documentElement.lang = t.htmlLang;
const pegar = (chave) => chave.split('.').reduce((o, k) => o?.[k], t);
document.querySelectorAll('[data-i18n]').forEach((n) => {
  const k = n.dataset.i18n;
  n.textContent = k === 'saudacaoCompleta' ? `${t.saudacao} João Pedro${t.ponto}` : pegar(k);
});
document.querySelectorAll('[data-i18n-rotulo]').forEach((n) => n.setAttribute('aria-label', pegar(n.dataset.i18nRotulo)));
$('meta[name="description"]').content = t.descricaoPagina;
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
const rotularTema = () => { botaoTema.textContent = t.tema[temaAtual()]; leve?.atualizar(); };
botaoTema.addEventListener('click', () => {
  const novo = temaAtual() === 'noite' ? 'dia' : 'noite';
  definirTema(novo);
  try { localStorage.setItem('sp:tema', novo); } catch { /* segue sem lembrar */ }
  rotularTema();
});
matchMedia('(prefers-color-scheme: light)').addEventListener('change', rotularTema);
rotularTema();

// ── movimento: quem quiser pausa as órbitas (ou o vídeo da versão leve) ──
const botaoMovimento = $('#movimento');
let movimento = null; // escolha do visitante: 'ligado' | 'pausado'. Sem escolha, valem as preferências do aparelho
try { movimento = localStorage.getItem('sp:movimento'); } catch { /* sem storage */ }
function pausado() {
  if (movimento) return movimento === 'pausado';
  return matchMedia('(prefers-reduced-motion: reduce)').matches || (modo === 'leve' && !!navigator.connection?.saveData);
}
function aplicarMovimento() {
  botaoMovimento.textContent = t.movimento[pausado() ? 'pausado' : 'ligado'];
  cena?.pausar(pausado());
  leve?.pausar(pausado());
}
botaoMovimento.addEventListener('click', () => {
  movimento = pausado() ? 'ligado' : 'pausado';
  try { localStorage.setItem('sp:movimento', movimento); } catch { /* segue sem lembrar */ }
  aplicarMovimento();
});
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', aplicarMovimento);
aplicarMovimento();

// ── saudação com glitch ──────────────────────────────────────────────────
const intro = glitch($('#saudacao-glitch'), t.saudacao, { parado: pausado() });

// ── scroll: barra, aproximação da câmera e vidro da nave ─────────────────
const janelas = [...document.querySelectorAll('[data-janela]')];
const alvos = janelas.map((a) => document.querySelector(a.getAttribute('href')));
const vidro = $('.vidro'), barra = $('#barra');
let pendenteScroll = false, janelaAtual = 0;

/** Retângulos do texto das duas primeiras telas que está à vista, do mais alto para o mais baixo. */
const comZona = [...document.querySelectorAll('[data-zona]')];
function zonasDeTexto() {
  const fim = innerHeight - barra.offsetHeight;
  return comZona.map((bloco) => {
    const r = [...bloco.children].map((f) => f.getBoundingClientRect()).filter((f) => f.width && f.height); // o bloco é mais largo que o texto
    return { left: Math.min(...r.map((f) => f.left)), right: Math.max(...r.map((f) => f.right)), top: Math.max(0, Math.min(...r.map((f) => f.top))), bottom: Math.min(fim, Math.max(...r.map((f) => f.bottom))) };
  }).filter((z) => z.bottom > z.top).sort((a, b) => (b.bottom - b.top) - (a.bottom - a.top));
}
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
    cena?.definirZonas(zonasDeTexto());
    // janela atual: a última seção cujo topo passou do meio da tela
    let atual = 0;
    alvos.forEach((s, i) => { if (s.getBoundingClientRect().top < h * 0.5) atual = i; });
    janelas.forEach((a, i) => (i === atual ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    if (atual !== janelaAtual) { // no celular a barra rola: a janela atual fica sempre à vista
      const a = janelas[janelaAtual = atual];
      barra.scrollTo({ left: a.offsetLeft - (barra.clientWidth - a.offsetWidth) / 2, behavior: pausado() ? 'auto' : 'smooth' });
    }
  });
}
addEventListener('scroll', aoRolar, { passive: true });
addEventListener('resize', aoRolar);
{ const ro = new ResizeObserver(aoRolar); comZona.forEach((bloco) => ro.observe(bloco)); }
aoRolar();

// ── propaganda e estado do campo ─────────────────────────────────────────
const form = $('#criar'), entrada = $('#desejo'), campo = $('#criar-campo'), ajuda = $('#desejo-ajuda'), botaoCriar = $('#criar-botao');
const propaganda = $('#propaganda'), propagandaTexto = $('#propaganda-texto');

function mostrarPropaganda(caso, { focar = true } = {}) {
  const chave = caso === 'criado' ? (Math.random() < 0.5 ? 'criadoA' : 'criadoB') : caso;
  propagandaTexto.textContent = t.propaganda[chave];
  form.hidden = true;
  propaganda.hidden = false;
  if (focar) { propagandaTexto.focus({ preventScroll: true }); aVista(propaganda); }
}
/** Alinha a 2ª tela se o texto novo ficou cortado, mas só se o visitante ainda está por ali. */
function aVista(bloco) {
  const r = bloco.getBoundingClientRect();
  if (janelaAtual < 2 && (r.top < 0 || r.bottom > innerHeight - barra.offsetHeight)) $('#que-haja').scrollIntoView({ behavior: pausado() ? 'instant' : 'smooth' });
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
/** A API não respondeu: o texto fica no campo, pronto para tentar de novo. */
function falhou() { ocupado(false); erro(t.erroFalha); entrada.focus({ preventScroll: true }); }
entrada.addEventListener('input', () => { if (campo.classList.contains('alv-campo--erro')) erro(null); });
$('#dispensar').addEventListener('click', () => mostrarPropaganda('dismiss'));

// status "em órbita · melancia" na 1ª tela
function statusSessao(rotulo) {
  $('#status-sessao').hidden = !rotulo;
  $('#status-texto').textContent = rotulo ? `${t.emOrbita} · ${rotulo}` : '';
}

// ── modos: completa ou leve ──────────────────────────────────────────────
const botaoCarregar = $('#carregar');

function entrarModoLeve(motivo) {
  modo = 'leve'; motivoDaLeve = motivo;
  document.documentElement.classList.add('modo-leve');
  cena?.destroy(); cena = null;
  $('#cena').hidden = true;
  $('#leve').hidden = false;
  leve ??= criarLeve($('#leve'), { pausada: pausado(), aoSerBarrado: () => { movimento = 'pausado'; aplicarMovimento(); } });
  aplicarMovimento();
  const falhou3d = motivo === 'sem-3d'; // tentar de novo agora daria no mesmo
  botaoCarregar.hidden = falhou3d;
  $('#sem-3d').textContent = falhou3d ? t.sem3d : '';
  statusSessao(null);
  console.info('[singularity] versão leve:', motivo);
}

function sairDoModoLeve() {
  document.documentElement.classList.remove('modo-leve');
  leve?.destroy(); leve = null;
  $('#leve').hidden = true;
  botaoCarregar.hidden = true;
  aplicarMovimento();
}

// "carregar mesmo assim": o vídeo só sai quando a cena está pronta para entrar
botaoCarregar.addEventListener('click', async () => {
  if (modo === 'completa') return; // já está carregando
  modo = 'completa';
  botaoCarregar.setAttribute('aria-busy', 'true');
  botaoCarregar.textContent = t.carregando;
  await montarCompleta({ forcado: true });
  botaoCarregar.removeAttribute('aria-busy');
  botaoCarregar.textContent = t.carregarMesmoAssim;
});

async function montarCompleta({ medir = false, ajustes = false, forcado = false } = {}) {
  const box = $('#cena');
  try {
    const { criarCena } = await import('./app/cena.js'); // three.js só carrega na versão completa
    box.hidden = false;
    cena = criarCena(box, {
      rotulo: t.cenaRotulo,
      ajustes,
      pausada: pausado(),
      aoRebaixar: (degrau) => { if (degrau >= 2) document.documentElement.classList.add('sem-blur'); },
      aoLeve: (fps) => { if (!forcado) { salvarResultado('leve', `monitor-${Math.round(fps)}fps`); entrarModoLeve('monitor'); } },
      aoPerder: () => entrarModoLeve('sem-3d'),
    });
  } catch (e) { // o arquivo não chegou ou o navegador não abriu o WebGL. Nada fica salvo: recarregar tenta de novo
    console.info('[singularity] o 3D não abriu:', e.message);
    entrarModoLeve('sem-3d');
    return;
  }
  if (forcado) salvarResultado('completa', 'forcado');
  sairDoModoLeve();
  aoRolar();
  if (import.meta.env.DEV) window.__cena = cena;

  // medição real escondida na intro (descarta 15 frames, mede 60)
  if (medir) {
    const fps = await cena.medirInicial();
    if (fps < LIMIARES.fpsMinimo) { salvarResultado('leve', `medido-${Math.round(fps)}fps`); entrarModoLeve('medicao'); return; }
    salvarResultado('completa', ajustes ? 'tier-2' : `medido-${Math.round(fps)}fps`);
  }
  await sincronizarUniverso({ inicial: true });
}

// ── universo e sessão ────────────────────────────────────────────────────
let materializados = 0;

async function sincronizarUniverso({ inicial = false } = {}) {
  if (!cena) return;
  const antes = materializados;
  let lista;
  try { lista = await api.universo(); } catch { return; }
  if (!cena || antes !== materializados) return; // lista pedida antes do objeto novo: apagaria o que acabou de surgir
  const vivos = new Map(lista.map((o) => [o.id, o]));
  cena.ids().forEach((id) => { if (!vivos.has(id)) cena.removerObjeto(id); });
  lista.forEach((o) => cena.adicionarObjeto(o, { surgir: !inicial }));

  const sessao = lerSessao();
  if (vivos.has(sessao)) {
    cena.marcarSessao(sessao);
    if (inicial) { cena.focar(sessao); mostrarPropaganda('criado', { focar: false }); }
    statusSessao(vivos.get(sessao).rotulos[idioma]);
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
  materializados++;
  if (cena) {
    cena.adicionarObjeto(objeto, { sessao: true, surgir: true });
    cena.marcarSessao(objeto.id);
    cena.focar(objeto.id);
  }
  gravarSessao(objeto.id);
  statusSessao(objeto.rotulos[idioma]);
  mostrarPropaganda(caso);
}

// ── "Que haja…" ──────────────────────────────────────────────────────────
form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const texto = entrada.value.trim();
  if (!texto) { erro(t.erroVazio); entrada.focus({ preventScroll: true }); return; }
  erro(null);
  if (modo === 'leve') { mostrarPropaganda(propagandaDaLeve(motivoDaLeve)); return; } // a versão leve não chama a API

  ocupado(true);
  let r;
  try { r = await api.normalizar(texto, idioma); }
  catch { falhou(); return; }

  if (r.status === 'cache') { ocupado(false); materializar(r.objeto, 'cache'); return; } // cache hit pula o CAPTCHA
  if (r.status !== 'ok') { ocupado(false); mostrarPropaganda(r.status in t.propaganda ? r.status : 'gibberish'); return; }

  const pronto = api.gerar(r.pedido);
  const captcha = abrirCaptcha({ dialogo: $('#captcha'), t, pronto, rotuloObjeto: r.rotulos[idioma] });
  const [resultado] = await Promise.allSettled([pronto, captcha]);
  if (resultado.status === 'rejected') { falhou(); return; }
  ocupado(false);
  materializar(resultado.value, 'criado');
});

// ── início ───────────────────────────────────────────────────────────────
(async () => {
  const decisao = await decidirModo();
  if (decisao.modo === 'leve') { entrarModoLeve(decisao.motivo); return; }
  await montarCompleta({ medir: decisao.medir, ajustes: decisao.ajustes, forcado: decisao.motivo === 'forcado' });
  await intro;
})();
