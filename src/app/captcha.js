// CAPTCHA existencial = loading disfarçado.
// Sorteia uma pergunta; qualquer resposta passa, com um comentário. Se a resposta vier antes do
// modelo, entra a animação de espera. O diálogo fecha quando a resposta foi dada E o modelo ficou pronto.
import { aplicarBorda } from '../alvorada/js/alvorada.js';
import { TIPOS_CAPTCHA } from './i18n.js';

const NS = 'http://www.w3.org/2000/svg';
const MIN_COMENTARIO_MS = 2200;

function el(tag, attrs = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos) if (f != null) e.append(f);
  return e;
}
function svg(viewBox, desenho) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', viewBox); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'captcha__svg');
  s.innerHTML = desenho; // desenho é sempre gerado aqui, nunca vem de fora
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
const ANOS = ['1839', '1888', '1927', '1969', '1977', '1990', '2001', '2019', null];

// ── construtores por tipo ──────────────────────────────────────────────────
function grade(itens) {
  const g = el('div', { class: 'captcha__grade', role: 'group' });
  itens.forEach(({ rotulo, desenho }) => {
    g.append(el('div', { class: 'captcha__ladrilho alv-borda alv-borda--pp', 'data-borda': 'selecao', role: 'button', tabindex: '0', 'aria-pressed': 'false', 'aria-label': rotulo },
      svg('0 0 80 60', desenho), el('span', { class: 'alv-meta', text: rotulo, 'aria-hidden': 'true' })));
  });
  return g;
}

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

function montarInteracao(tipo, item, t, rotuloObjeto) {
  switch (tipo) {
    case 'qualia': return grade(QUALIA.map((q) => ({ rotulo: q.rot, desenho: q.d })));
    case 'teseu': return grade(Array.from({ length: 9 }, (_, i) => ({ rotulo: t.tabua(i + 1), desenho: tabua(i) })));
    case 'russell': return grade(ANOS.map((a, i) => ({ rotulo: a || t.agoraMenos, desenho: foto(i) })));
    case 'checkbox': {
      const input = el('input', { type: 'checkbox', class: 'captcha__radio' });
      const l = el('label', { class: 'captcha__opcao captcha__opcao--check alv-borda alv-borda--p' }, input, el('span', { text: item.pergunta }));
      input.addEventListener('change', () => l.classList.toggle('alv-ativo', input.checked));
      return l;
    }
    case 'sonho': return escolha('sonho', item.opcoes, item.pergunta);
    case 'quarto': return escolha('quarto', t.quarto, item.pergunta);
    case 'berkeley': return escolha('berkeley', [t.sim, t.nao], item.pergunta);
    case 'sorites': {
      const max = 1000;
      const monte = svg('0 0 240 90', '');
      const saida = el('output', { class: 'alv-meta captcha__saida' });
      const range = el('input', { type: 'range', min: '0', max: String(max), value: String(max), step: '1', class: 'captcha__range', 'aria-label': t.graosRotulo });
      const desenhar = () => {
        const n = Number(range.value);
        const pontos = Math.round((n / max) * 140);
        let d = '';
        // monte triangular de pontos, de baixo para cima
        let i = 0;
        for (let linha = 0; i < pontos; linha++) {
          const largura = 20 - linha;
          for (let c = 0; c < largura && i < pontos; c++, i++) d += `<circle cx="${120 - largura * 5 + c * 10 + 5}" cy="${84 - linha * 8}" r="1.6" class="pt-acento"/>`;
        }
        d += '<line x1="10" y1="88" x2="230" y2="88" class="tr-grade"/>';
        monte.innerHTML = d;
        saida.textContent = t.graos(n);
      };
      range.addEventListener('input', desenhar);
      desenhar();
      return el('div', { class: 'captcha__sorites' }, monte, range, saida);
    }
    case 'morcego': {
      const id = 'captcha-morcego';
      return el('div', { class: 'alv-campo alv-app' },
        el('label', { class: 'alv-campo__rotulo', for: id, text: t.morcegoRotulo }),
        el('span', { class: 'alv-campo__moldura alv-borda alv-borda--p', 'data-borda': 'foco' },
          el('textarea', { class: 'alv-campo__entrada', id, rows: '3', maxlength: '280', placeholder: t.morcegoPlaceholder })));
    }
    case 'bonde': {
      const quadro = svg('0 0 300 110', `
        <line x1="10" y1="80" x2="290" y2="80" class="tr-grade"/>
        <path d="M120 80 C 160 80, 170 30, 210 30 L 290 30" class="tr-grade" fill="none"/>
        <circle cx="120" cy="80" r="3" class="pt-sinal"/>
        <g class="captcha__vagao"><rect x="-12" y="-10" width="24" height="16" class="tr-acento" fill="none"/><circle cx="-6" cy="8" r="3" class="tr-acento" fill="none"/><circle cx="6" cy="8" r="3" class="tr-acento" fill="none"/></g>
        <g class="captcha__alavanca"><line x1="120" y1="100" x2="120" y2="84" class="tr-acento"/><line class="captcha__haste tr-acento" x1="120" y1="100" x2="104" y2="88"/></g>`);
      const legenda = el('span', { class: 'alv-meta captcha__vagao-rotulo', text: rotuloObjeto });
      const botao = el('button', { type: 'button', class: 'alv-btn alv-btn--secundario alv-borda alv-borda--p', 'data-borda': 'acao' }, el('span', { text: t.puxar }));
      return el('div', { class: 'captcha__bonde' }, quadro, legenda, botao);
    }
  }
  return null;
}

/**
 * Abre o CAPTCHA. `pronto` é a promessa da geração do modelo.
 * Resolve quando o diálogo fecha (resposta dada e modelo pronto, ou Escape).
 */
export function abrirCaptcha({ dialogo, t, pronto, rotuloObjeto }) {
  const indice = Math.floor(Math.random() * TIPOS_CAPTCHA.length);
  const tipo = TIPOS_CAPTCHA[indice];
  const item = t.captcha[indice];

  let modeloPronto = false, falhou = false;
  pronto.then(() => { modeloPronto = true; }, () => { falhou = true; });

  const titulo = el('h2', { class: 'alv-title', id: 'captcha-titulo', text: t.captchaTitulo });
  const pergunta = tipo === 'checkbox' ? null : el('p', { class: 'captcha__pergunta', id: 'captcha-pergunta', text: item.pergunta });
  const interacao = montarInteracao(tipo, item, t, rotuloObjeto || t.seuObjeto);
  const comentario = el('p', { class: 'captcha__comentario', role: 'status' });
  const espera = el('div', { class: 'alv-prompt captcha__espera', 'aria-live': 'polite', hidden: true });
  const verificar = el('button', { type: 'submit', class: 'alv-btn alv-btn--primario', text: t.verificar });
  const acoes = el('div', { class: 'captcha__acoes' }, el('span', { class: 'alv-btn-moldura alv-borda alv-borda--p', 'data-borda': 'acao' }, verificar));
  const form = el('form', { class: 'captcha__corpo', method: 'dialog' }, titulo, pergunta, interacao, comentario, espera, tipo === 'bonde' ? null : acoes);
  const cabecalho = el('div', { class: 'alv-card__cabecalho' }, el('span', { text: '~/verificacao/zumbi-filosofico' }), el('span', { text: `[${indice + 1}/10]` }));

  dialogo.replaceChildren(cabecalho, form);
  aplicarBorda(dialogo); // antes do primeiro foco: é ouvindo o foco que a moldura do campo se acende
  dialogo.setAttribute('aria-labelledby', 'captcha-titulo');
  if (pergunta) dialogo.setAttribute('aria-describedby', 'captcha-pergunta'); else dialogo.removeAttribute('aria-describedby');

  return new Promise((resolver) => {
    let respondido = false, fechado = false, timerEspera = 0;

    const fechar = () => {
      if (fechado) return;
      fechado = true; clearInterval(timerEspera);
      if (dialogo.open) dialogo.close();
      resolver();
    };

    const aguardarModelo = () => {
      if (modeloPronto || falhou) return fechar();
      espera.hidden = false;
      let i = Math.floor(Math.random() * t.espera.length);
      const mostrar = () => {
        espera.replaceChildren(el('span', { class: 'alv-prompt__usuario', text: 'jp@singularidade' }), ' :~$ ',
          el('span', { class: 'alv-prompt__comando', text: t.espera[i % t.espera.length] }), el('span', { class: 'captcha__cursor', 'aria-hidden': 'true', text: '▍' }));
        i++;
      };
      mostrar();
      timerEspera = setInterval(mostrar, 1600);
      const depois = () => setTimeout(fechar, 400);
      pronto.then(depois, depois);
    };

    const responder = () => {
      if (respondido) return;
      respondido = true;
      form.classList.add('captcha__corpo--respondido');
      interacao?.querySelectorAll('input, textarea, button, [tabindex]').forEach((x) => { x.disabled = true; x.setAttribute('tabindex', '-1'); x.setAttribute('aria-disabled', 'true'); });
      acoes.hidden = true;
      comentario.textContent = item.comentario;
      setTimeout(aguardarModelo, MIN_COMENTARIO_MS);
    };

    form.addEventListener('submit', (ev) => { ev.preventDefault(); responder(); });
    if (tipo === 'bonde') {
      const botao = interacao.querySelector('button');
      botao.addEventListener('click', () => {
        interacao.classList.add('captcha__bonde--puxado');
        botao.querySelector('span').textContent = t.alavancaPuxada; // só o texto: a moldura mora dentro do botão
        setTimeout(responder, 900);
      });
    }
    // Escape fecha; o objeto aparece mesmo assim quando ficar pronto.
    dialogo.addEventListener('cancel', fechar, { once: true });
    dialogo.addEventListener('close', fechar, { once: true });

    dialogo.showModal();
    const primeiro = interacao?.querySelector('input, textarea, button, [tabindex="0"]');
    (primeiro || verificar).focus({ preventScroll: true });
  });
}
