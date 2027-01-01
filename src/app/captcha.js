// CAPTCHA existencial = loading disfarçado. Cada gesto imita um CAPTCHA de verdade: a caixa, a grade de fotos, a palavra torta,
// a peça que desliza, o objeto para girar, o botão para segurar, a gravação… O que cada um pede está em captchas.js.
// Sorteia um dos que o dono deixou ligados; qualquer resposta passa, com um comentário. Se a resposta vier antes do
// modelo, entra a animação de espera. O diálogo fecha quando a resposta foi dada E o modelo ficou pronto.
import { aplicarBorda } from '../alvorada/js/alvorada.js';
import { el, svg as criarSvg } from './dom.js';
import { DESENHOS } from './captchas.js';
import './captcha.css';

const MIN_COMENTARIO_MS = 2200;
let anterior = null; // o último que saiu no sorteio

function svg(viewBox, desenho) {
  const s = criarSvg('svg', { viewBox, 'aria-hidden': 'true', class: 'captcha__svg' });
  s.innerHTML = desenho; // desenho é sempre gerado aqui, nunca vem de fora: o que o dono ou a IA escreveu entra por atributo ou como texto
  return s;
}

// ── desenhos geométricos (nada de ilustração: linhas, pontos, órbitas) ─────
const onda = (nm) => {
  const comp = (nm / 700) * 34, pts = [];
  for (let x = 4; x <= 76; x += 1) pts.push(`${x},${30 + Math.sin((x / comp) * Math.PI * 2) * 12}`);
  return `<polyline points="${pts.join(' ')}" fill="none" class="${nm === 700 ? 'tr-sinal' : 'tr-acento'}"/>`;
};
const QUALIA = [
  { rot: '700 nm', d: onda(700) }, { rot: '530 nm', d: onda(530) }, { rot: '470 nm', d: onda(470) },
  { rot: '580 nm', d: onda(580) }, { rot: '?', d: '<circle cx="40" cy="30" r="14" class="tr-acento" fill="none"/><circle cx="40" cy="30" r="1.5" class="pt-sinal"/>' }, { rot: '400 nm', d: onda(400) },
  { rot: '650 nm', d: onda(650) }, { rot: '∅', d: '' }, { rot: '255, 0, 0', d: '<rect x="22" y="12" width="36" height="36" class="tr-acento" fill="none"/>' },
];
const tabua = (i) => {
  const veios = [0, 1, 2].map((k) => `<path d="M10 ${22 + k * 8} C 30 ${18 + k * 8 + (i % 3)}, 50 ${26 + k * 8 - (i % 2) * 3}, 70 ${22 + k * 8}" class="tr-grade" fill="none"/>`).join('');
  return `<rect x="8" y="16" width="64" height="30" class="tr-acento" fill="none"/>${veios}<circle cx="${14 + (i * 7) % 52}" cy="${24 + (i * 5) % 16}" r="2" class="tr-acento" fill="none"/>`;
};
const foto = (i) => `<rect x="10" y="8" width="60" height="44" class="tr-acento" fill="none"/><line x1="10" y1="${34 + (i % 3) * 3}" x2="70" y2="${34 + (i % 3) * 3}" class="tr-grade"/><circle cx="${22 + (i * 9) % 40}" cy="${20 + (i % 2) * 4}" r="${3 + (i % 3)}" class="tr-acento" fill="none"/>`;
/** Todas parecem iguais. Uma tem um fio. */
const ovelha = (i) => `<g${i % 2 ? ' transform="translate(80 0) scale(-1 1)"' : ''} fill="none"><path d="M18 30 L22 18 L34 13 L48 13 L60 19 L63 31 L56 40 L24 40 Z M22 18 L34 26 L48 13 M34 26 L24 40 M34 26 L63 31 M34 26 L56 40" class="tr-acento"/><path d="M60 19 L68 15 L75 23 L70 29 L63 28 M68 15 L65 11 M28 40 L28 52 M34 40 L34 52 M48 40 L48 52 M54 40 L54 52" class="tr-acento"/>${i === 6 ? '<path d="M18 30 L11 34 L11 48 L5 48 M5 45 L5 51" class="tr-sinal"/>' : ''}</g><line x1="8" y1="52" x2="72" y2="52" class="tr-grade"/>`;
const ANOS = ['1839', '1888', '1927', '1969', '1977', '1990', '2001', '2019', null];

/** Linhas de um quadro de 100 por 100 (ver lerDesenho, em captchas.js). */
const tracar = (linhas, classe = 'tr-acento') => criarSvg('g', { class: classe, fill: 'none' }, ...linhas.map((pontos) => criarSvg('polyline', { points: pontos.map((p) => p.join(',')).join(' ') })));
const comSvg = (viewBox, ...filhos) => criarSvg('svg', { viewBox, 'aria-hidden': 'true', class: 'captcha__svg' }, ...filhos);
/** Chama `cada(ms)` a cada quadro enquanto ele devolver true e o CAPTCHA estiver na tela. */
function animar(elemento, cada) {
  let antes = performance.now();
  requestAnimationFrame(function quadro(agora) { const ms = Math.max(0, agora - antes); antes = agora; if (elemento.isConnected && cada(ms)) requestAnimationFrame(quadro); });
}
const parado = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── peças que se repetem ───────────────────────────────────────────────────
/** `repor`: o quadrado escolhido some, e outro entra no lugar. É a grade que não acaba. */
function grade(itens, { repor = false } = {}) {
  const g = el('div', { class: 'captcha__grade', role: 'group' });
  let seguinte = 0;
  const preencher = (q, { rotulo, desenho }) => {
    q.setAttribute('aria-label', rotulo); q.setAttribute('aria-pressed', 'false');
    q.querySelectorAll(':scope > .captcha__svg, :scope > .captcha__dizer').forEach((n) => n.remove()); // as linhas da Borda ficam
    if (desenho === undefined) q.append(el('span', { class: 'captcha__dizer captcha__palavra', text: rotulo, 'aria-hidden': 'true' }));
    else q.append(svg('0 0 80 60', desenho), el('span', { class: 'captcha__dizer alv-meta', text: rotulo, 'aria-hidden': 'true' }));
  };
  for (const item of itens) {
    const q = el('div', { class: 'captcha__ladrilho alv-borda alv-borda--pp', 'data-borda': 'selecao', role: 'button', tabindex: '0' });
    preencher(q, item);
    g.append(q);
    if (!repor) continue;
    new MutationObserver(() => { // quem troca o aria-pressed é a própria Borda, no clique ou no teclado
      if (q.getAttribute('aria-pressed') !== 'true' || q.dataset.saindo) return;
      q.dataset.saindo = 'sim';
      setTimeout(() => { delete q.dataset.saindo; if (q.getAttribute('aria-disabled') !== 'true') preencher(q, itens[(seguinte++ * 4 + 2) % itens.length]); }, 900);
    }).observe(q, { attributeFilter: ['aria-pressed'] });
  }
  return g;
}

/** Um controle que desliza. `mover(n)` muda o desenho, e `dizer(n)` é o que se lê embaixo. */
function comControle(quadro, { rotulo, min = 0, max, valor, mover, dizer }) {
  const saida = el('output', { class: 'alv-meta captcha__saida' });
  const range = el('input', { type: 'range', min: String(min), max: String(max), value: String(valor), step: '1', class: 'captcha__range', 'aria-label': rotulo });
  const acertar = () => { const n = Number(range.value); mover(n); saida.textContent = dizer(n); range.setAttribute('aria-valuetext', dizer(n)); };
  range.addEventListener('input', acertar);
  acertar();
  return el('div', { class: 'captcha__coluna' }, quadro, range, saida);
}

function campo(rotulo, { linhas = 0, exemplo = null } = {}) {
  const id = 'captcha-resposta', atributos = { class: 'alv-campo__entrada', id, maxlength: '280', autocomplete: 'off', placeholder: exemplo };
  return el('div', { class: 'alv-campo alv-app' },
    el('label', { class: 'alv-campo__rotulo', for: id, text: rotulo }),
    el('span', { class: 'alv-campo__moldura alv-borda alv-borda--p', 'data-borda': 'foco' }, linhas ? el('textarea', { ...atributos, rows: String(linhas) }) : el('input', atributos)));
}
const botaoComBorda = (texto, attrs = {}) => el('button', { type: 'button', ...attrs, class: `alv-btn alv-btn--secundario alv-borda alv-borda--p ${attrs.class ?? ''}`, 'data-borda': 'acao' }, el('span', { text: texto }));
const escreverNo = (botao, texto) => { botao.querySelector('span').textContent = texto; }; // só o texto: a moldura mora dentro do botão

function escolha(nome, opcoes, legenda) {
  const fs = el('fieldset', { class: 'captcha__escolhas' }, el('legend', { class: 'alv-sr-only', text: legenda }));
  opcoes.forEach((o, i) => {
    const texto = typeof o === 'string' ? o : o.texto;
    const lang = typeof o === 'string' ? null : o.lang;
    const input = el('input', { type: 'radio', name: nome, value: String(i), class: 'captcha__radio' });
    const rotulo = el('label', { class: 'captcha__opcao alv-borda alv-borda--p' }, input, el('span', { text: texto, lang }));
    fs.append(rotulo);
  });
  fs.addEventListener('change', () => fs.querySelectorAll('.captcha__opcao').forEach((l) => l.classList.toggle('alv-ativo', l.querySelector('input').checked)));
  return fs;
}

// ── um construtor por gesto ────────────────────────────────────────────────
/** `responder()`: o gesto já foi a resposta, e não há botão de verificar. */
const GESTOS = {
  caixa(item) {
    const input = el('input', { type: 'checkbox', class: 'captcha__radio' }), giro = el('span', { class: 'captcha__pensando', 'aria-hidden': 'true' });
    const l = el('label', { class: 'captcha__opcao captcha__opcao--check alv-borda alv-borda--p' }, input, giro, el('span', { text: item.pergunta }));
    input.addEventListener('change', () => {
      l.classList.toggle('alv-ativo', input.checked);
      l.classList.toggle('captcha__opcao--pensando', input.checked); // finge consultar alguém
      setTimeout(() => l.classList.remove('captcha__opcao--pensando'), 900);
    });
    return l;
  },
  grade({ slug, opcoes }, { t }) {
    if (slug === 'qualia') return grade(QUALIA.map((q) => ({ rotulo: q.rot, desenho: q.d })), { repor: true });
    if (slug === 'teseu') return grade(Array.from({ length: 9 }, (_, i) => ({ rotulo: t.tabua(i + 1), desenho: tabua(i) })));
    if (slug === 'russell') return grade(ANOS.map((a, i) => ({ rotulo: a || t.agoraMenos, desenho: foto(i) })));
    if (slug === 'ovelhas') return grade(Array.from({ length: 9 }, (_, i) => ({ rotulo: t.ovelha(i + 1), desenho: ovelha(i) })));
    return grade(opcoes.map((rotulo) => ({ rotulo })));
  },
  palavra({ opcoes: [palavra] }, { t }) {
    const letras = [...palavra], passo = Math.min(52, 270 / letras.length), inicio = 150 - passo * (letras.length - 1) / 2;
    const linha = (fase) => Array.from({ length: 31 }, (_, i) => [i * 10, 45 + Math.sin(i / 3.2 + fase) * 22]);
    const quadro = comSvg('0 0 300 90', tracar([linha(0), linha(2.4), linha(4.1)], 'tr-grade'),
      ...letras.map((letra, i) => criarSvg('text', { class: 'captcha__letra', 'text-anchor': 'middle', 'font-size': String(Math.min(50, passo * 1.15)),
        transform: `translate(${inicio + i * passo} ${60 + Math.sin(i * 2.1) * 9}) rotate(${Math.sin(i * 3.7 + 1) * 24}) skewX(${Math.cos(i * 2.9) * 16})` }, letra)));
    return el('div', { class: 'captcha__coluna' }, quadro, el('p', { class: 'alv-sr-only', text: `${t.gestos.palavra}: ${palavra}` }), campo(t.gestos.resposta));
  },
  encaixe({ desenho = DESENHOS.encaixe }, { t }) {
    const LUGAR = 72, em = (n) => `translate(${10 + n * 2.1} 20) scale(.7)`;
    const vaga = tracar(desenho, 'tr-grade'), peca = tracar(desenho);
    vaga.setAttribute('transform', em(LUGAR));
    return comControle(comSvg('0 0 300 110', vaga, peca), { rotulo: t.gestos.eixo, max: 100, valor: 0, dizer: (n) => `${n}%`,
      mover(n) { peca.setAttribute('transform', em(n)); peca.setAttribute('class', Math.abs(n - LUGAR) < 2 ? 'tr-sinal' : 'tr-acento'); } });
  },
  giro({ desenho = DESENHOS.prumo }, { t }) {
    const objeto = tracar(desenho);
    return comControle(comSvg('0 0 300 130', tracar([[[40, 115], [260, 115]]], 'tr-grade'), criarSvg('g', { transform: 'translate(100 10)' }, objeto)), { rotulo: t.gestos.giro, max: 359, valor: 137, dizer: (n) => `${n}°`,
      mover(n) { objeto.setAttribute('transform', `rotate(${n} 50 50)`); } });
  },
  segurar({ opcoes: [rotulo], desenho = DESENHOS.instante }, { responder }) {
    const TEMPO = 3000, TOQUE = 300; // ms
    const objeto = tracar(desenho), barra = criarSvg('line', { x1: '60', y1: '124', x2: '60', y2: '124', class: 'tr-sinal' });
    const botao = botaoComBorda(rotulo, { class: 'captcha__agir' });
    let desde = 0, preso = false, sozinho = false, cheio = 0, andando = false;
    function segurar() {
      if (preso || sozinho) return;
      preso = true; desde = performance.now();
      if (andando) return;
      andando = true;
      animar(botao, (ms) => {
        if (botao.disabled) return false;
        cheio = Math.min(1, Math.max(0, cheio + (preso || sozinho ? ms : -2 * ms) / TEMPO)); // soltou, escorre de volta
        barra.setAttribute('x2', String(60 + 180 * cheio));
        if (cheio === 1) { responder(); return false; }
        return (andando = preso || sozinho || cheio > 0);
      });
    }
    function soltar() { // um toque só também vale: quem não consegue segurar não fica de fora
      if (preso && performance.now() - desde < TOQUE) sozinho = true;
      preso = false;
    }
    botao.addEventListener('pointerdown', (ev) => { if (ev.button === 0) { botao.setPointerCapture(ev.pointerId); segurar(); } });
    for (const fim of ['pointerup', 'pointercancel', 'blur']) botao.addEventListener(fim, soltar);
    botao.addEventListener('contextmenu', (ev) => ev.preventDefault()); // no celular, segurar abriria o menu
    const tecla = (ev) => ev.key === ' ' || ev.key === 'Enter';
    botao.addEventListener('keydown', (ev) => { if (tecla(ev)) { ev.preventDefault(); if (!ev.repeat) segurar(); } });
    botao.addEventListener('keyup', (ev) => { if (tecla(ev)) { ev.preventDefault(); soltar(); } });
    botao.addEventListener('click', () => { if (!andando) { segurar(); soltar(); } }); // leitor de tela e comando de voz só mandam o clique
    return el('div', { class: 'captcha__coluna' }, comSvg('0 0 300 130', criarSvg('g', { transform: 'translate(100 8)' }, objeto), tracar([[[60, 124], [240, 124]]], 'tr-grade'), barra), botao);
  },
  ordem({ opcoes }, { t }) {
    const ditas = [], botoes = opcoes.map((texto) => {
      const numero = el('span', { class: 'captcha__numero', 'aria-hidden': 'true' });
      const b = el('button', { type: 'button', class: 'captcha__item alv-borda alv-borda--pp', 'aria-label': texto, onclick() { if (!ditas.includes(b)) { ditas.push(b); numerar(); } } }, numero, el('span', { text: texto }));
      return Object.assign(b, { numero, texto });
    });
    const outraVez = el('button', { type: 'button', class: 'alv-btn alv-btn--texto', text: t.gestos.outraVez, onclick() { ditas.length = 0; numerar(); botoes[0].focus(); } });
    function numerar() {
      botoes.forEach((b) => {
        const n = ditas.indexOf(b) + 1;
        b.numero.textContent = n ? `[${n}]` : '[ ]';
        b.classList.toggle('alv-ativo', !!n);
        b.setAttribute('aria-label', n ? `${n}: ${b.texto}` : b.texto);
      });
      outraVez.hidden = !ditas.length;
    }
    numerar();
    return el('div', { class: 'captcha__coluna' }, el('div', { class: 'captcha__itens' }, ...botoes), outraVez);
  },
  quantidade({ slug, pergunta, opcoes }, { t }) {
    const MAX = 1000, monte = svg('0 0 240 90', '');
    function mover(n) {
      const pontos = Math.round((n / MAX) * 140);
      let d = '', i = 0;
      for (let linha = 0; i < pontos; linha++) { // monte triangular de pontos, de baixo para cima
        const largura = 20 - linha;
        for (let c = 0; c < largura && i < pontos; c++, i++) d += `<circle cx="${120 - largura * 5 + c * 10 + 5}" cy="${84 - linha * 8}" r="1.6" class="pt-acento"/>`;
      }
      monte.innerHTML = `${d}<line x1="10" y1="88" x2="230" y2="88" class="tr-grade"/>`;
    }
    const doCodigo = slug === 'sorites';
    return comControle(monte, { rotulo: doCodigo ? t.graosRotulo : pergunta, max: MAX, valor: MAX, mover, dizer: doCodigo ? t.graos : (n) => `${n} ${opcoes[0]}` });
  },
  escolha({ slug, pergunta, opcoes }, { t }) { return escolha('escolha', slug === 'quarto' ? t.quarto : slug === 'berkeley' ? [t.sim, t.nao] : opcoes, pergunta); },
  olho({ pergunta, opcoes }) {
    // um olho de arestas. A pupila respira e, a cada resposta, se abre de repente; a agulha ao lado mede isso
    const LADOS = 12, volta = (raio) => Array.from({ length: LADOS + 1 }, (_, i) => { const a = (i / LADOS) * Math.PI * 2; return [150 + Math.cos(a) * raio, 60 + Math.sin(a) * raio]; });
    const palpebra = (lado) => Array.from({ length: 21 }, (_, i) => [50 + i * 10, 60 + lado * Math.sin((i / 20) * Math.PI) * 46]);
    const iris = criarSvg('path', { class: 'tr-acento', fill: 'none' }), pupila = criarSvg('polygon', { class: 'tr-sinal captcha__pupila' }), agulha = criarSvg('path', { d: 'M 272 0 L 284 -5 L 284 5 Z', class: 'tr-sinal', fill: 'none' });
    const fora = volta(38), MENOR = 9, MAIOR = 28;
    let raio = 13, alvo = 13, susto = 0, tempo = 0;
    function por(n) {
      const dentro = volta(n);
      raio = n;
      pupila.setAttribute('points', dentro.slice(0, -1).map((p) => p.join(',')).join(' '));
      iris.setAttribute('d', dentro.slice(0, -1).map((p, i) => `M ${p} L ${fora[i]} L ${dentro[i + 1]}`).join(' '));
      agulha.setAttribute('transform', `translate(0 ${100 - 80 * ((n - MENOR) / (MAIOR - MENOR))})`);
    }
    por(raio);
    const respostas = escolha('olho', opcoes, pergunta);
    respostas.addEventListener('change', (ev) => { alvo = 15 + (Number(ev.target.value) * 5) % 9; susto = 500; if (parado()) por(alvo); });
    const marcas = Array.from({ length: 9 }, (_, i) => [[264 - (i % 4 ? 5 : 10), 20 + i * 10], [264, 20 + i * 10]]);
    const elemento = el('div', { class: 'captcha__coluna captcha__olho' }, comSvg('0 0 300 120', tracar([palpebra(-1), palpebra(1), fora]), iris, pupila, tracar([[[264, 20], [264, 100]], ...marcas], 'tr-grade'), agulha), respostas);
    requestAnimationFrame(() => { // já na tela
      if (!parado()) animar(elemento, (ms) => {
        tempo += ms; susto = Math.max(0, susto - ms);
        const para = susto ? MAIOR - 1 : alvo + Math.sin(tempo / 700) * 1.2;
        por(raio + (para - raio) * Math.min(1, ms / (susto ? 90 : 400)));
        return true;
      });
    });
    return elemento;
  },
  repetir({ opcoes: [palavra, ...perguntas] }, { responder }) {
    // a cada pergunta, a mesma palavra. A demora de cada resposta é um desvio na linha de base
    const PASSO = 260 / perguntas.length, LENTO = 4000; // ms
    const traco = criarSvg('polyline', { class: 'tr-sinal', fill: 'none' }), pontos = [[20, 62]];
    const dita = el('p', { class: 'captcha__dita', 'aria-live': 'polite', text: perguntas[0] });
    const saida = el('p', { class: 'alv-meta captcha__saida', text: `0/${perguntas.length}` });
    const botao = botaoComBorda(palavra, { class: 'captcha__agir', 'data-vezes': String(perguntas.length) });
    let feitas = 0, desde = performance.now();
    botao.addEventListener('click', () => {
      if (feitas === perguntas.length) return;
      const agora = performance.now(), demora = Math.round(agora - desde), x = 20 + PASSO * feitas, alto = 62 - 6 - 46 * Math.min(1, demora / LENTO);
      desde = agora; feitas++;
      pontos.push([x + PASSO * 0.35, 62], [x + PASSO * 0.45, alto], [x + PASSO * 0.55, 62 + (62 - alto) * 0.25], [x + PASSO * 0.65, 62], [x + PASSO, 62]);
      traco.setAttribute('points', pontos.map((p) => p.join(',')).join(' '));
      saida.textContent = `${feitas}/${perguntas.length} · ${demora} ms`;
      if (feitas === perguntas.length) responder(); else dita.textContent = perguntas[feitas];
    });
    botao.addEventListener('keydown', (ev) => { if (ev.repeat) ev.preventDefault(); }); // tecla presa não responde a tudo de uma vez
    return el('div', { class: 'captcha__coluna' }, comSvg('0 0 300 80', tracar([[[20, 62], [280, 62]]], 'tr-grade'), traco), dita, botao, saida);
  },
  audio(_item, { t }) {
    const DURA = 3500, agulha = criarSvg('line', { x1: '10', y1: '10', x2: '10', y2: '50', class: 'tr-sinal' });
    const onda = Array.from({ length: 141 }, (_, i) => [10 + i * 2, 30 + (i % 47 === 20 ? 1.5 : 0)]); // quase nada
    const botao = botaoComBorda(t.gestos.ouvir);
    let tocando = false;
    botao.addEventListener('click', () => {
      if (tocando) return;
      tocando = true; let passou = 0;
      escreverNo(botao, t.gestos.ouvindo);
      animar(botao, (ms) => {
        passou += ms;
        const x = String(10 + 280 * Math.min(1, passou / DURA));
        agulha.setAttribute('x1', x); agulha.setAttribute('x2', x);
        if (passou < DURA) return true;
        tocando = false; escreverNo(botao, t.gestos.ouvir);
        return false;
      });
    });
    return el('div', { class: 'captcha__coluna' }, comSvg('0 0 300 60', tracar([onda]), agulha), botao, campo(t.gestos.resposta));
  },
  pontuacao(_item, { t }) {
    const NOTA = 0.5, DURA = 2400, x = (n) => 20 + 260 * n;
    const marcas = Array.from({ length: 11 }, (_, i) => [[x(i / 10), 44], [x(i / 10), i % 5 ? 50 : 56]]), agulha = criarSvg('path', { d: 'M -6 14 L 6 14 L 0 38 Z', class: 'tr-sinal', fill: 'none' });
    const saida = el('p', { class: 'alv-meta captcha__saida', role: 'status', text: t.gestos.analisando });
    const por = (n) => agulha.setAttribute('transform', `translate(${x(n)} 0)`);
    function concluir() { por(NOTA); saida.textContent = `${t.gestos.humanidade}: ${new Intl.NumberFormat(t.htmlLang, { minimumFractionDigits: 1 }).format(NOTA)}`; }
    const elemento = el('div', { class: 'captcha__coluna' }, comSvg('0 0 300 62', tracar([[[x(0), 44], [x(1), 44]], ...marcas]), agulha), saida);
    por(0);
    let passou = 0;
    requestAnimationFrame(() => { // já na tela
      if (parado()) { concluir(); return; }
      animar(elemento, (ms) => {
        const k = Math.min(1, (passou += ms) / DURA);
        por(NOTA * k + Math.sin(k * 19) * 0.42 * (1 - k) * k ** 0.5 * 1.1);
        if (k === 1) concluir();
        return k < 1;
      });
    });
    return elemento;
  },
  relato({ slug }, { t }) { return slug === 'morcego' ? campo(t.morcegoRotulo, { linhas: 3, exemplo: t.morcegoPlaceholder }) : campo(t.gestos.resposta, { linhas: 3 }); },
  alavanca(_item, { t, rotuloObjeto, responder }) {
    const quadro = svg('0 0 300 110', `
      <line x1="10" y1="80" x2="290" y2="80" class="tr-grade"/>
      <path d="M120 80 C 160 80, 170 30, 210 30 L 290 30" class="tr-grade" fill="none"/>
      <circle cx="120" cy="80" r="3" class="pt-sinal"/>
      <g class="captcha__vagao"><rect x="-12" y="-10" width="24" height="16" class="tr-acento" fill="none"/><circle cx="-6" cy="8" r="3" class="tr-acento" fill="none"/><circle cx="6" cy="8" r="3" class="tr-acento" fill="none"/></g>
      <g class="captcha__alavanca"><line x1="120" y1="100" x2="120" y2="84" class="tr-acento"/><line class="captcha__haste tr-acento" x1="120" y1="100" x2="104" y2="88"/></g>`);
    const botao = botaoComBorda(t.puxar, { class: 'captcha__agir' });
    const elemento = el('div', { class: 'captcha__bonde' }, quadro, el('span', { class: 'alv-meta captcha__vagao-rotulo', text: rotuloObjeto }), botao);
    botao.addEventListener('click', () => {
      elemento.classList.add('captcha__bonde--puxado');
      escreverNo(botao, t.alavancaPuxada);
      setTimeout(responder, 900);
    }, { once: true });
    return elemento;
  },
};

/**
 * Abre um dos `captchas` (ver montarConteudo), por sorteio. `pronto` é a promessa da geração do modelo.
 * Resolve quando o diálogo fecha (resposta dada e modelo pronto, ou Escape).
 */
export function abrirCaptcha({ dialogo, captchas, t, curto, pronto, rotuloObjeto }) {
  let indice = Math.floor(Math.random() * captchas.length);
  if (captchas[indice].slug === anterior && captchas.length > 1) indice = (indice + 1) % captchas.length; // quem cria outro objeto não responde ao mesmo
  const item = captchas[indice], { gesto } = item;
  anterior = item.slug;

  let modeloPronto = false, falhou = false;
  pronto.then(() => { modeloPronto = true; }, () => { falhou = true; });

  const titulo = el('h2', { class: 'alv-title', id: 'captcha-titulo', text: t.captchaTitulo });
  const pergunta = gesto === 'caixa' ? null : el('p', { class: 'captcha__pergunta', id: 'captcha-pergunta', text: item.pergunta });
  let responder = () => {};
  const interacao = GESTOS[gesto](item, { t, rotuloObjeto: rotuloObjeto || t.seuObjeto, responder: () => responder() });
  const sozinho = !!interacao.querySelector('.captcha__agir'); // o gesto já é a resposta
  const comentario = el('p', { class: 'captcha__comentario', role: 'status' });
  const espera = el('div', { class: 'alv-prompt captcha__espera', 'aria-live': 'polite', hidden: true });
  const verificar = el('button', { type: 'submit', class: 'alv-btn alv-btn--primario', text: t.verificar });
  const acoes = el('div', { class: 'captcha__acoes' }, el('span', { class: 'alv-btn-moldura alv-borda alv-borda--p', 'data-borda': 'acao' }, verificar));
  const form = el('form', { class: 'captcha__corpo', method: 'dialog' }, titulo, pergunta, interacao, comentario, espera, sozinho ? null : acoes);
  const cabecalho = el('div', { class: 'alv-card__cabecalho' }, el('span', { text: `~/verificacao/${item.titulo ?? 'zumbi-filosofico'}` }), el('span', { text: `[${indice + 1}/${captchas.length}]` }));

  dialogo.replaceChildren(cabecalho, form);
  aplicarBorda(dialogo); // antes do primeiro foco: é ouvindo o foco que a moldura do campo se acende
  dialogo.setAttribute('aria-labelledby', 'captcha-titulo');
  if (pergunta) dialogo.setAttribute('aria-describedby', 'captcha-pergunta'); else dialogo.removeAttribute('aria-describedby');

  return new Promise((resolver) => {
    let respondido = false, fechado = false, timerEspera = 0;

    const fechar = () => {
      if (fechado) return;
      fechado = respondido = true; clearInterval(timerEspera);
      if (dialogo.open) dialogo.close();
      resolver();
    };

    const aguardarModelo = () => {
      if (modeloPronto || falhou) return fechar();
      espera.hidden = false;
      let i = Math.floor(Math.random() * t.espera.length);
      const mostrar = () => {
        espera.replaceChildren(el('span', { class: 'alv-prompt__usuario', text: `${curto}@singularidade` }), ' :~$ ',
          el('span', { class: 'alv-prompt__comando', text: t.espera[i % t.espera.length] }), el('span', { class: 'captcha__cursor', 'aria-hidden': 'true', text: '▍' }));
        i++;
      };
      mostrar();
      timerEspera = setInterval(mostrar, 1600);
      const depois = () => setTimeout(fechar, 400);
      pronto.then(depois, depois);
    };

    responder = () => {
      if (respondido) return;
      respondido = true;
      form.classList.add('captcha__corpo--respondido');
      interacao.querySelectorAll('input, textarea, button, [tabindex]').forEach((x) => { x.disabled = true; x.setAttribute('tabindex', '-1'); x.setAttribute('aria-disabled', 'true'); });
      acoes.hidden = true;
      comentario.textContent = item.comentario;
      setTimeout(aguardarModelo, MIN_COMENTARIO_MS);
    };

    form.addEventListener('submit', (ev) => { ev.preventDefault(); responder(); });
    // Escape fecha; o objeto aparece mesmo assim quando ficar pronto.
    for (const fim of ['cancel', 'close']) dialogo.addEventListener(fim, fechar, { once: true });

    dialogo.showModal();
    const primeiro = interacao.querySelector('input, textarea, button, [tabindex="0"]');
    (primeiro || verificar).focus({ preventScroll: true });
  });
}
