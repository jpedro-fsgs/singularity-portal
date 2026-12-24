// Órbitas: tudo o que já foi criado, em órbita ou não, e o que fazer com cada objeto.
// O objeto escolhido fica no endereço (#/orbitas?item=…): o botão voltar do navegador fecha o detalhe.
import { el } from '../app/dom.js';
import { IDIOMAS, textos } from '../app/i18n.js';
import { pedir } from './api.js';
import { desenhar } from './desenho.js';
import { anunciar, cabecalho, campoDeTexto, carregando, discreto, naoCarregou, NOMES, ocupar, principal, quando, secundario } from './pecas.js';

const FILTROS = [['', 'Todos'], ['orbita', 'Em órbita'], ['fixado', 'Fixados'], ['guardado', 'Guardados'], ['bloqueado', 'Bloqueados']];
const SITUACOES = { orbita: 'em órbita', guardado: 'guardado', bloqueado: 'bloqueado', apagado: 'apagado' };

// na ordem em que aparecem. `efeito` diz o que muda no site, antes do clique
const ACOES = [
  { id: 'por', nome: 'Pôr em órbita', efeito: 'Aparece no site, com o prazo de um objeto novo.', feito: 'Em órbita.', cabe: (i) => i.situacao === 'guardado' },
  { id: 'fixar', nome: 'Fixar em órbita', efeito: 'Fica no site sem prazo, até você soltar.', feito: 'Fixado em órbita.', cabe: (i) => ['orbita', 'guardado'].includes(i.situacao) && !i.fixado },
  { id: 'soltar', nome: 'Soltar', efeito: 'Volta a ter prazo, contado de agora.', feito: 'Solto: voltou a ter prazo.', cabe: (i) => i.fixado },
  { id: 'tirar', nome: 'Tirar de órbita', efeito: 'Sai do site e fica guardado. Volta se alguém pedir de novo.', feito: 'Fora de órbita.', cabe: (i) => i.situacao === 'orbita' },
  { id: 'bloquear', nome: 'Bloquear', efeito: 'Sai do site, e ninguém mais consegue criar.', feito: 'Bloqueado.', cabe: (i) => ['orbita', 'guardado'].includes(i.situacao) },
  { id: 'liberar', nome: 'Liberar', efeito: 'Os visitantes voltam a poder criar.', feito: 'Liberado.', cabe: (i) => i.situacao === 'bloqueado' },
  { id: 'apagar', nome: 'Apagar', efeito: 'O desenho se perde. Quem pedir de novo recebe outro.', feito: 'Apagado.', cabe: (i) => ['orbita', 'guardado'].includes(i.situacao) },
  { id: 'apagar', nome: 'Apagar', efeito: 'O desenho e o bloqueio se perdem. Quem pedir de novo recebe outro desenho.', feito: 'Apagado.', cabe: (i) => i.situacao === 'bloqueado' },
];

const RESPOSTAS = { // de "Que haja…"
  ok: (nome) => `${nome} entrou em órbita.`,
  cache: (nome) => `Já existia, e está em órbita: ${nome}.`,
  gibberish: () => 'O LLM não entendeu. Tente com outras palavras.',
  meta: () => 'Isso não é um objeto: não há o que desenhar.',
  obsceno: () => 'Recusado: é impróprio, ou você bloqueou este objeto.',
  teto_diario: () => 'Acabou o que o teto do dia já liberou. Tente mais tarde.',
};

const nomeDe = (item) => item.rotulos.pt ?? item.conceito; // o que foi bloqueado pelo terminal pode não ter nome
const situacaoDe = (item) => (item.fixado ? 'fixado em órbita' : SITUACOES[item.situacao]);
export function enderecoDasOrbitas(filtros = {}) {
  const p = new URLSearchParams(Object.entries(filtros).filter(([, v]) => v));
  return `#/orbitas${p.size ? `?${p}` : ''}`;
}

/** O desenho, o nome e a situação de um objeto, com o link para o detalhe. */
export function criarCartao(item) {
  const nome = el('span', { class: 'cartao__nome' }), situacao = el('span', { class: 'alv-meta' });
  const elemento = el('a', { class: 'cartao alv-borda' }, el('span', { class: 'cartao__desenho alv-pontilhado' }, desenhar(item.geometria).elemento), nome, situacao);
  const cartao = {
    elemento,
    atualizar(novo) {
      nome.textContent = nomeDe(novo); situacao.textContent = situacaoDe(novo);
      elemento.classList.toggle('cartao--fora', novo.situacao !== 'orbita');
    },
    ligar(href, escolhido) {
      elemento.href = href;
      elemento.classList.toggle('alv-ativo', escolhido);
      if (escolhido) elemento.setAttribute('aria-current', 'true'); else elemento.removeAttribute('aria-current');
    },
  };
  cartao.atualizar(item); cartao.ligar(enderecoDasOrbitas({ item: item.conceito }), false);
  return cartao;
}

/** Tudo sobre um objeto. `ficha` guarda o que não pode se perder ao fechar: o recado, o desfazer e os nomes digitados. */
function criarDetalhe(ficha, { fechar, aoMudar }) {
  const { conceito } = ficha.item, caminho = `/orbitas/${encodeURIComponent(conceito)}`;
  const desenho = desenhar(ficha.item.geometria);
  const titulo = el('h2', { class: 'alv-title', id: 'detalhe-nome', tabindex: '-1' });
  const situacao = el('p', { class: 'alv-code' }), datas = el('p', { class: 'alv-ui-body-s' });
  const recado = el('p', { class: 'recado' }), acoes = el('ul', { class: 'detalhe__acoes' });

  const apagado = () => ({ ...ficha.item, situacao: 'apagado', fixado: false, entrouEm: null, saiEm: null });
  /** O servidor recusou: outra aba, ou o prazo, mudou o objeto. Relido, aparecem os botões que cabem agora. */
  const reler = () => pedir('GET', caminho).then((r) => r.item, (e) => (e.status === 404 ? apagado() : ficha.item));

  /** Faz, mostra o resultado aqui mesmo e deixa o foco onde a pessoa estava. */
  async function mudar(botao, tarefa, feito) {
    try {
      const r = await ocupar(botao, tarefa);
      if (!r) return;
      ficha.item = r.item ?? apagado();
      ficha.recado = { texto: feito, desfazer: r.desfazer };
    } catch (e) {
      ficha.recado = { texto: e.message, erro: true, desfazer: e.corpo?.erro === 'tarde_demais' ? null : ficha.recado?.desfazer };
      if (e.status) ficha.item = await reler();
    }
    atualizar();
    aoMudar();
    anunciar(ficha.recado.texto);
    if (!botao.isConnected) titulo.focus({ preventScroll: true });
  }

  const nomes = Object.fromEntries(IDIOMAS.map((idioma) => [idioma, campoDeTexto({ id: `nome-${idioma}`, rotulo: NOMES[idioma], max: 40, lang: textos(idioma).htmlLang })]));
  const digitados = () => Object.fromEntries(IDIOMAS.map((idioma) => [idioma, nomes[idioma].entrada.value]));
  const formulario = el('form', { class: 'detalhe__nomes', novalidate: true, oninput() { ficha.digitados = digitados(); }, async onsubmit(ev) {
    ev.preventDefault();
    const vazio = IDIOMAS.find((idioma) => !nomes[idioma].entrada.value.trim());
    if (vazio) { nomes[vazio].errar('Falta escrever.'); nomes[vazio].entrada.focus(); return; }
    await mudar(salvar, async () => { const r = await pedir('PUT', `${caminho}/nomes`, digitados()); ficha.digitados = null; return r; }, 'Nomes trocados.');
  } }, el('fieldset', { class: 'idiomas' }, el('legend', { class: 'alv-ui-strong', text: 'Nomes no site' }), ...IDIOMAS.map((idioma) => nomes[idioma].elemento)));
  const salvar = secundario('Salvar nomes', { type: 'submit' });
  formulario.append(salvar);

  function atualizar() {
    const { item } = ficha, { texto, erro, desfazer } = ficha.recado ?? {};
    titulo.textContent = nomeDe(item);
    situacao.textContent = `${conceito} · ${situacaoDe(item)}`;
    datas.textContent = [item.entrouEm && `Entrou em órbita ${quando(item.entrouEm)}.`, item.saiEm && `Sai ${quando(item.saiEm)}, ou antes, se faltar lugar.`, `Desenho feito ${quando(item.criadoEm)}.`].filter(Boolean).join(' ');
    recado.hidden = !texto;
    recado.classList.toggle('recado--erro', !!erro);
    recado.replaceChildren(texto ?? '', desfazer ? discreto('Desfazer', { onclick: (ev) => mudar(ev.currentTarget, () => pedir('POST', '/desfazer', { id: desfazer }), 'Desfeito.') }) : '');
    acoes.replaceChildren(...ACOES.filter((a) => a.cabe(item)).map(({ id, nome, efeito, feito }) => el('li', {},
      secundario(nome, { 'aria-describedby': `efeito-${id}`, onclick: (ev) => mudar(ev.currentTarget, () => pedir('POST', `${caminho}/${id}`), feito) }),
      el('span', { class: 'alv-ui-body-s', id: `efeito-${id}`, text: efeito }))));
    formulario.hidden = item.situacao === 'apagado';
    IDIOMAS.forEach((idioma) => { nomes[idioma].escrever((ficha.digitados ?? item.rotulos)[idioma] ?? ''); nomes[idioma].errar(''); });
  }
  atualizar();

  return {
    titulo,
    elemento: el('aside', { class: 'detalhe', 'aria-labelledby': 'detalhe-nome', onkeydown: (ev) => { if (ev.key === 'Escape') fechar(); } },
      discreto('← Fechar', { class: 'alv-btn alv-btn--texto detalhe__fechar', onclick: fechar }),
      el('div', { class: 'detalhe__desenho alv-borda alv-pontilhado' }, desenho.elemento),
      el('label', { class: 'detalhe__girar alv-ui-label' }, 'Girar', el('input', { type: 'range', min: '0', max: '360', step: '5', value: '30', oninput: (ev) => desenho.girar(Number(ev.currentTarget.value)) })),
      titulo, situacao, recado, datas, acoes, formulario),
  };
}

export function telaOrbitas(rota) {
  const fichas = new Map(); // conceito → { item, cartao, recado, digitados }: o que já veio do servidor
  let filtro = {}, escolhido = '', cursor = null;
  let pedido = 0; // só a resposta do último pedido vale: quem digita rápido faz vários
  const aoLado = matchMedia('(min-width: 1024px)'); // o mesmo de estilo.css

  // ── criar ──
  const desejo = campoDeTexto({ id: 'desejo', rotulo: 'Que haja…', ajuda: 'Uma ideia por vez. Não conta no limite por visitante, só no teto do dia.', placeholder: 'uma melancia', maxlength: '80' });
  const criar = principal('Criar objeto', { type: 'submit' });
  const formulario = el('form', { class: 'orbitas__criar', novalidate: true, async onsubmit(ev) {
    ev.preventDefault();
    const texto = desejo.entrada.value.trim();
    if (!texto) { desejo.errar('Escreva alguma coisa para ela existir.'); desejo.entrada.focus(); return; }
    desejo.errar('');
    try {
      const r = await ocupar(criar.querySelector('button'), () => pedir('POST', '/orbitas', { texto }), 'Desenhando…');
      if (!r) return;
      if (!r.item) { desejo.errar(RESPOSTAS[r.status]()); desejo.entrada.focus(); return; }
      desejo.escrever('');
      anunciar(RESPOSTAS[r.status](nomeDe(r.item)));
      fichas.set(r.item.conceito, { ...fichas.get(r.item.conceito), item: r.item, recado: { texto: RESPOSTAS[r.status](nomeDe(r.item)) } });
      filtro = {}; escolhido = '';
      const destino = enderecoDasOrbitas({ item: r.item.conceito });
      if (location.hash === destino) ir({ filtros: new URLSearchParams({ item: r.item.conceito }) }); else location.hash = destino;
    } catch (e) { desejo.errar(e.message); desejo.entrada.focus(); }
  } }, desejo.elemento, criar);
  desejo.entrada.addEventListener('input', () => desejo.errar(''));

  // ── lista ──
  const busca = campoDeTexto({ id: 'busca', rotulo: 'Procurar pelo nome', type: 'search', maxlength: '60', oninput() { clearTimeout(espera); espera = setTimeout(procurar, 250); } });
  let espera = 0;
  function procurar() {
    clearTimeout(espera);
    history.replaceState(null, '', enderecoDasOrbitas({ ...filtro, busca: busca.entrada.value.trim(), item: escolhido }));
    filtro = { ...filtro, busca: busca.entrada.value.trim() };
    listar();
  }
  const filtros = FILTROS.map(([situacao, nome]) => {
    const total = el('span'), link = el('a', { class: 'alv-tag alv-tag--filtro alv-borda alv-borda--pp' }, el('span', { text: nome }), ' ', total);
    return { situacao, total, link };
  });
  const cartoes = el('ul', { class: 'cartoes' }), fim = el('div', { class: 'orbitas__fim' }), meio = el('div', { class: 'orbitas__meio' }, carregando());
  const quantos = el('span', { class: 'alv-ui-body-s' }), mostrarMais = secundario('Mostrar mais', { onclick: () => ocupar(mostrarMais, () => listar({ continuar: true }), 'Carregando…') });
  fim.append(quantos, mostrarMais);

  function pintarFiltros() {
    for (const { situacao, link } of filtros) {
      const este = filtro.situacao === situacao;
      link.href = enderecoDasOrbitas({ busca: filtro.busca, situacao });
      link.classList.toggle('alv-ativo', este);
      if (este) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
    }
    for (const [conceito, f] of fichas) f.cartao?.ligar(enderecoDasOrbitas({ ...filtro, item: conceito }), conceito === escolhido);
  }
  function pintarContagem(c) {
    const totais = { '': c.orbita + c.guardado + c.bloqueado, ...c };
    filtros.forEach(({ situacao, total }) => { total.textContent = totais[situacao]; });
    const total = totais[filtro.situacao];
    // o que acabou de sair do filtro, ou de ser apagado, continua na tela para dar para desfazer, mas não conta
    const cabem = [...fichas.values()].filter(({ item, cartao }) => cartao?.elemento.isConnected && ({ '': item.situacao !== 'apagado', fixado: item.fixado }[filtro.situacao] ?? item.situacao === filtro.situacao));
    quantos.textContent = `${cabem.length} de ${total} ${total === 1 ? 'objeto' : 'objetos'}`;
  }
  const consultar = (depoisDe) => pedir('GET', `/orbitas?${new URLSearchParams({ ...filtro, ...depoisDe })}`);

  async function listar({ continuar = false } = {}) {
    const meu = ++pedido;
    cartoes.setAttribute('aria-busy', 'true');
    pintarFiltros();
    try {
      const r = await consultar(continuar ? cursor : null);
      if (meu !== pedido) return;
      const ultimo = r.itens.at(-1), novos = [];
      if (ultimo) cursor = { em: ultimo.entrouEm ?? ultimo.criadoEm, conceito: ultimo.conceito };
      for (const item of r.itens) {
        const f = fichas.get(item.conceito) ?? {};
        f.cartao ??= criarCartao(item);
        f.item = item; f.cartao.atualizar(item);
        fichas.set(item.conceito, f);
        const li = f.cartao.elemento.parentElement ?? el('li', {}, f.cartao.elemento);
        if (!continuar || !li.isConnected) novos.push(li); // o que mudou de lugar desde a primeira parte já está na tela
      }
      if (continuar) cartoes.append(...novos); else cartoes.replaceChildren(...novos);
      meio.replaceChildren(...(cartoes.childElementCount ? [] : [semNada()]));
      mostrarMais.hidden = !r.mais; fim.hidden = !cartoes.childElementCount;
      pintarContagem(r.contagem); pintarFiltros();
      if (continuar) novos[0]?.firstElementChild.focus();
    } catch (e) {
      if (meu !== pedido) return;
      meio.replaceChildren(naoCarregou(e, () => listar({ continuar })));
    } finally { if (meu === pedido) cartoes.removeAttribute('aria-busy'); }
  }
  function semNada() {
    if (filtro.busca) return el('div', { class: 'vazio' }, el('p', { text: `Nada com “${filtro.busca}” no nome.` }), secundario('Limpar a busca', { onclick() { busca.escrever(''); procurar(); busca.entrada.focus(); } }));
    if (filtro.situacao) return el('p', { class: 'vazio', text: 'Nenhum objeto assim.' });
    return el('p', { class: 'vazio', text: 'Ninguém criou nada ainda. O primeiro pode ser seu: complete a frase aí em cima.' });
  }

  // ── detalhe ──
  const lugar = el('div', { class: 'orbitas__detalhe' });
  const fechar = () => { location.hash = enderecoDasOrbitas(filtro); };
  async function abrir(conceito) {
    let ficha = fichas.get(conceito);
    if (!ficha) {
      lugar.replaceChildren(carregando());
      try { ficha = { item: (await pedir('GET', `/orbitas/${encodeURIComponent(conceito)}`)).item }; } catch (e) {
        if (escolhido === conceito) lugar.replaceChildren(el('div', { class: 'vazio', role: 'alert' }, el('p', { text: e.message }), secundario('Voltar às órbitas', { onclick: fechar })));
        return;
      }
      if (fichas.has(conceito)) ficha = fichas.get(conceito); else fichas.set(conceito, ficha); // a lista chegou antes
      if (escolhido !== conceito) return;
    }
    const detalhe = criarDetalhe(ficha, { fechar, async aoMudar() {
      ficha.cartao?.atualizar(ficha.item);
      consultar().then((r) => pintarContagem(r.contagem), () => {}); // a contagem é só informação: se falhar, fica a de antes
    } });
    lugar.replaceChildren(detalhe.elemento);
    if (!aoLado.matches) scrollTo(0, 0); // sozinho na tela, no lugar da lista
    detalhe.titulo.focus({ preventScroll: true });
  }

  const elemento = el('div', { class: 'tela orbitas' }, cabecalho('ls ~/orbitas', 'Órbitas'),
    el('div', { class: 'orbitas__colunas' },
      el('div', { class: 'orbitas__lista' }, formulario,
        el('form', { class: 'orbitas__busca', role: 'search', onsubmit(ev) { ev.preventDefault(); procurar(); } }, busca.elemento),
        el('nav', { class: 'alv-tags', 'aria-label': 'Filtrar por situação' }, ...filtros.map((f) => f.link)),
        cartoes, meio, fim),
      lugar));

  function ir({ filtros: p }) {
    const novo = { busca: p.get('busca') ?? '', situacao: p.get('situacao') ?? '' }, item = p.get('item') ?? '', antes = escolhido;
    const mudouAlista = novo.busca !== filtro.busca || novo.situacao !== filtro.situacao;
    filtro = novo; escolhido = item;
    if (mudouAlista) { busca.escrever(novo.busca); listar(); } else pintarFiltros();
    elemento.classList.toggle('orbitas--com-detalhe', !!item);
    if (item && item !== antes) abrir(item);
    if (!item && antes) { lugar.replaceChildren(); fichas.get(antes)?.cartao?.elemento.focus(); }
  }
  ir(rota);
  return { elemento, ir };
}
