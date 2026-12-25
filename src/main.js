// Singularity Portal — ponto de entrada.
import './app/base.js';
import './app/estilo.css';

import { observarBordas } from './alvorada/js/alvorada.js';
import { contato, idioma, mudancas, previa, projetos, t } from './app/abrir.js';
import { contatos } from './app/conteudo.js';
import { el } from './app/dom.js';
import { ligarTema } from './app/tema.js';
import { glitch } from './app/glitch.js';
import { LIMIARES, decidirModo, propagandaDaLeve, salvarResultado } from './app/capacidade.js';
import { api } from './app/api.js';
import { lerSessao, gravarSessao, limparSessao } from './app/sessao.js';
import { receber } from './app/recepcao.js';
import { abrirCaptcha } from './app/captcha.js';
import { criarLeve } from './app/leve.js';
import { criarAcompanhar } from './app/acompanhar.js';

const $ = (s) => document.querySelector(s);
const endereco = new URLSearchParams(location.search);
const simulada = previa ? { visitas: Math.max(1, parseInt(endereco.get('visita'), 10) || 1), topo: endereco.has('topo') } : null;
if (previa) import('./admin/previa.js').then((m) => m.avisar(idioma, simulada)); // como se fosse a visita de número tal
let modo = 'completa'; // ou 'leve'
let cena = null;       // só na versão completa
let leve = null;       // só na versão leve
let motivoDaLeve = '';

// ── textos: os marcados no HTML já estão no lugar (ver abrir.js) ─────────
if (mudancas['pagina.titulo']) document.title = mudancas['pagina.titulo'];
$('meta[name="description"]').content = t.descricaoPagina;
$('#saudacao-completa').textContent = `${t.saudacao} João Pedro${t.ponto}`;
$('#desejo').placeholder = t.placeholder;

// 3ª tela: projetos, sobre, stack, contato
projetos.forEach((p, i) => {
  const card = el(p.link ? 'a' : 'article', { class: 'alv-card alv-borda', href: p.link || null, target: p.link ? '_blank' : null, rel: p.link ? 'noopener' : null },
    el('div', { class: 'alv-card__cabecalho' }, el('span', { text: `~/projetos/${p.slug}` }), el('span', { text: 'zsh' })),
    el('div', { class: 'alv-card__corpo' },
      el('h3', { class: 'alv-card__titulo' }, el('span', { class: 'alv-card__indice', text: `[${i + 1}]` }), p.titulo),
      el('p', { class: 'alv-card__descricao', text: p.descricao }),
      el('div', { class: 'alv-tags' }, ...p.tags.map((tag) => el('span', { class: 'alv-tag', text: tag })))));
  $('#lista-projetos').append(card);
});
t.sobre.forEach((txt) => $('#sobre-paragrafos').append(el('p', { class: 'alv-body-mono', text: txt })));
t.stack.forEach((s) => $('#lista-stack').append(el('span', { class: 'alv-tag', text: s })));
contatos(contato).forEach(({ rotulo, ...attrs }, i) => {
  const a = el('a', { class: i === 0 ? 'alv-btn alv-btn--primario' : 'alv-btn alv-btn--secundario alv-borda alv-borda--p', 'data-borda': i === 0 ? null : 'acao', ...attrs, text: rotulo });
  $('#contato-links').append(i === 0 ? el('span', { class: 'alv-btn-moldura alv-borda alv-borda--p', 'data-borda': 'acao' }, a) : a);
});

observarBordas();

// ── tema ─────────────────────────────────────────────────────────────────
ligarTema($('#tema'), t.tema, () => leve?.atualizar());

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

// ── objetos em órbita: o nome ao apontar, e a câmera que acompanha ───────
const orbita = criarAcompanhar({ cena: () => cena, t, idioma });

// ── scroll: barra, aproximação da câmera e vidro da nave ─────────────────
const janelas = [...document.querySelectorAll('[data-janela]')];
const alvos = janelas.map((a) => document.querySelector(a.getAttribute('href')));
const vidro = $('.vidro'), barra = $('#barra');
let pendenteScroll = false, janelaAtual = 0;

const faixa = document.createRange();
/** Cada linha de texto do bloco que deixa ver a cena: o campo e o botão principal têm fundo próprio. */
function linhasDe(bloco) {
  const linhas = [], textos = document.createTreeWalker(bloco, NodeFilter.SHOW_TEXT);
  for (let n; (n = textos.nextNode());) {
    if (!n.data.trim() || n.parentElement.closest('.alv-btn--primario')) continue;
    faixa.selectNodeContents(n);
    linhas.push(...faixa.getClientRects());
  }
  return linhas;
}
/**
 * Retângulos dos blocos à vista que ficam direto sobre a cena (`data-zona`), do mais alto para o mais baixo. A cena abre espaço para eles
 * e apaga o que passa atrás do texto. `opaca`: o bloco tem fundo próprio e só precisa do espaço. `discreta`: só apaga, sem sair do lugar.
 */
const comZona = [...document.querySelectorAll('[data-zona]')];
function zonasDeTexto() {
  const fim = innerHeight - barra.offsetHeight;
  return comZona.map((bloco) => {
    const r = [...bloco.children].map((f) => f.getBoundingClientRect()).filter((f) => f.width && f.height); // o bloco é mais largo que o texto
    return { opaca: bloco.dataset.zona === 'opaca', discreta: bloco.dataset.zona === 'discreta', linhas: linhasDe(bloco), left: Math.min(...r.map((f) => f.left)), right: Math.max(...r.map((f) => f.right)), top: Math.max(0, Math.min(...r.map((f) => f.top))), bottom: Math.min(fim, Math.max(...r.map((f) => f.bottom))) };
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
    const nave = clamp(1 - ($('#projetos').getBoundingClientRect().top - h * 0.35) / (h * 0.55)); // fechado antes de o título chegar à luz da versão leve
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

// A rolagem suave só vale depois que a página carrega: quem chega por um link para uma parte (/#contato) vai direto a ela.
// Com a página ainda se montando, o WebKit do Safari não chegava ao fim do caminho.
const rolarSuave = () => document.documentElement.classList.add('carregada');
if (document.readyState === 'complete') rolarSuave(); else addEventListener('load', rolarSuave, { once: true }); // no `npm run dev`, este código pode chegar depois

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

// na 1ª tela, o objeto da pessoa: "em órbita · melancia" leva a câmera até ele (ver acompanhar.js); "trazer de volta · melancia", quando ele saiu
const botaoSessao = $('#status-sessao'), avisoDoSistema = $('#sistema-aviso');
let foraDeOrbita = false;
function statusSessao(rotulo, { fora = false } = {}) {
  foraDeOrbita = fora;
  botaoSessao.hidden = !rotulo;
  $('#status-ponto').hidden = fora;
  $('#status-texto').textContent = rotulo ? `${fora ? t.trazerDeVolta : t.emOrbita} · ${rotulo}` : '';
}

// ── modos: completa ou leve ──────────────────────────────────────────────
const botaoCarregar = $('#carregar');

/** "Um LLM lê o que você escreve", ao pé do campo. A versão leve não manda nada a ninguém: lá, o aviso não seria verdade. */
function avisarDoLlm(sim) {
  $('#desejo-aviso').hidden = !sim;
  entrada.setAttribute('aria-describedby', sim ? 'desejo-ajuda desejo-aviso' : 'desejo-ajuda'); // mesmo escondido, o leitor de tela o leria
}

function entrarModoLeve(motivo) {
  modo = 'leve'; motivoDaLeve = motivo;
  document.documentElement.classList.add('modo-leve');
  avisarDoLlm(false);
  orbita.mostrar(false);
  cena?.destroy(); cena = null;
  $('#cena').hidden = true;
  $('#leve').hidden = false;
  leve ??= criarLeve($('#leve'), { texto: $('.sistema__texto'), pausada: pausado(), aoSerBarrado: () => { movimento = 'pausado'; aplicarMovimento(); } });
  aplicarMovimento();
  const falhou3d = motivo === 'sem-3d'; // tentar de novo agora daria no mesmo
  botaoCarregar.hidden = falhou3d;
  avisoDoSistema.textContent = falhou3d ? t.sem3d : '';
  statusSessao(null);
  console.info('[singularity] versão leve:', motivo);
}

function sairDoModoLeve() {
  document.documentElement.classList.remove('modo-leve');
  avisarDoLlm(true);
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
      aoFocar: orbita.focou,
      aoDesenhar: orbita.seguir,
    });
  } catch (e) { // o arquivo não chegou ou o navegador não abriu o WebGL. Nada fica salvo: recarregar tenta de novo
    console.info('[singularity] o 3D não abriu:', e.message);
    entrarModoLeve('sem-3d');
    return;
  }
  if (forcado) salvarResultado('completa', 'forcado');
  sairDoModoLeve();
  orbita.mostrar(true);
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
const lembrado = receber({ t, idioma, simulada, aoEsquecer: esquecerObjeto }); // o que a pessoa criou, como o servidor lembra
let materializados = 0;

async function sincronizarUniverso({ inicial = false } = {}) {
  if (!cena) return;
  const antes = materializados;
  let lista;
  try { lista = await api.universo(); } catch { return; }
  const criou = inicial ? await lembrado : null; // depois da primeira vez, quem sabe é o cookie da sessão
  if (!cena || antes !== materializados) return; // lista pedida antes do objeto novo: apagaria o que acabou de surgir
  const vivos = new Map(lista.map((o) => [o.id, o]));
  cena.ids().forEach((id) => { if (!vivos.has(id)) cena.removerObjeto(id); });
  lista.forEach((o) => cena.adicionarObjeto(o, { surgir: !inicial }));

  const sessao = lerSessao(), meu = [sessao, criou?.id].find((id) => vivos.has(id));
  if (meu) {
    if (meu !== sessao) gravarSessao(meu);
    cena.marcarSessao(meu);
    if (inicial) { cena.focar(meu); mostrarPropaganda('criado', { focar: false }); }
    statusSessao(vivos.get(meu).rotulos[idioma]);
    return;
  }
  if (sessao) esquecerObjeto(); // destruído
  if (criou) statusSessao(criou.rotulos[idioma], { fora: true });
}
/** O site não sabe mais qual é o objeto da pessoa, e o campo reaparece. Se ele ainda está em órbita, continua lá, como o de qualquer um. */
function esquecerObjeto() {
  if (cena?.foco && cena.foco === lerSessao()) cena.focar(null);
  cena?.marcarSessao(null);
  limparSessao();
  statusSessao(null);
  if (form.hidden) mostrarCampo();
}
setInterval(() => { if (!document.hidden) sincronizarUniverso(); }, 60_000);

function materializar(objeto, caso, opcoes) {
  materializados++;
  if (cena) {
    cena.adicionarObjeto(objeto, { sessao: true, surgir: true });
    cena.marcarSessao(objeto.id);
    cena.focar(objeto.id);
  }
  gravarSessao(objeto.id);
  statusSessao(objeto.rotulos[idioma]);
  mostrarPropaganda(caso, opcoes);
}

botaoSessao.addEventListener('click', async () => {
  if (!foraDeOrbita || botaoSessao.getAttribute('aria-busy') === 'true') return;
  botaoSessao.setAttribute('aria-busy', 'true');
  avisoDoSistema.textContent = '';
  try {
    const r = await api.trazerDeVolta();
    if (r.objeto) materializar(r.objeto, 'criado', { focar: false }); // quem clicou está na 1ª tela: a página não sai dali
    else avisoDoSistema.textContent = t.propaganda[r.status];
  } catch { avisoDoSistema.textContent = t.erroFalha; }
  botaoSessao.removeAttribute('aria-busy');
});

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
