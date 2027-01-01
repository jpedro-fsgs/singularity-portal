// Página: os textos, os projetos e os contatos do site. Nada vai ao ar antes de "Publicar": até lá, é rascunho deste navegador.
import { el } from '../app/dom.js';
import { CHAVES, chavesDe, conferir, GRUPOS, igual, LISTAS, nomeDoCampo, TEXTOS } from '../app/catalogo.js';
import { RASCUNHO } from '../app/conteudo.js';
import { IDIOMAS, textos } from '../app/i18n.js';
import { pedir } from './api.js';
import { criarAssistente } from './assistente.js';
import { criarCaptchas } from './captchas.js';
import { FORMATOS, nomearLugar, quebraLinha } from './fichas.js';
import { criarPartes } from './partes.js';
import { agrupar, anunciar, cabecalho, campoDeTexto, carregando, discreto, mudancasNoTexto, naoCarregou, NOMES, ocupar, principal, quando, secundario, subtitulo } from './pecas.js';
import { criarProjetos } from './projetos.js';
import { criarRascunho } from './rascunho.js';
import { avisoDaIA, nomeDoItem, porQueFalta, PT, semTraducao, textoDaPagina, verIdiomas } from './traducao.js';

const HISTORICO = 'historico';
const camposDe = (grupo) => grupo.secoes.flatMap((s) => s.campos);
const grupoDe = (campo) => GRUPOS.find((g) => camposDe(g).includes(campo));
const simples = (t) => t.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
/** Tudo o que está escrito num valor, seja um texto, uma lista deles ou um item com vários. */
const dizeres = (v) => (typeof v === 'string' ? [v] : Object.values(v ?? {}).flatMap(dizeres));
const listar = new Intl.ListFormat('pt-BR');

/** Os campos de várias chaves, com os idiomas quando não são todos. */
function descrever(chaves) {
  const porCampo = Map.groupBy(chaves, (chave) => CHAVES.get(chave).campo);
  return [...porCampo].map(([campo, dele]) => nomeDoCampo(campo) + (campo.traduz && dele.length < IDIOMAS.length ? ` (${dele.map((c) => NOMES[CHAVES.get(c).idioma]).join(', ')})` : ''));
}

export function telaPagina(rota) {
  const rascunho = criarRascunho(localStorage);
  let estado = null;         // o que veio do servidor: { versao, criadaEm, mudancas, versoes }
  let aberto = null;         // id do grupo na tela
  let tentou = false;        // já tentou publicar: agora todo erro aparece
  const vivos = new Map();   // chave → { atualizar(), focar(lugar) } do que está na tela
  const assistente = criarAssistente({ rascunho, atualizar, mudou, dizer, levarA({ campo: { id, em, nome }, item }, idioma) {
    return levarA([em ? [em, `${ondeEsta(em, item)}.${nome}.${idioma}`] : [`${id}.${idioma}`, '']])[0];
  } });
  /** O lugar de um item numa das LISTAS agora: a pessoa pode mudar a ordem. */
  const ondeEsta = (chave, slug) => rascunho.valor(chave).findIndex((item) => item.slug === slug);

  // ── um campo, nos 4 idiomas quando se traduz ──
  function criarCampo(campo) {
    const { ler, escrever } = FORMATOS[campo.tipo] ?? FORMATOS.texto, longo = quebraLinha(campo);
    const texto = TEXTOS.has(campo.id) ? textoDaPagina(rascunho, campo) : null; // e-mail e link, a IA não escreve
    const ajuda = texto && assistente.ajudar({ id: campo.id, achar: () => texto, focar: (idioma) => vivos.get(campo.traduz ? `${campo.id}.${idioma}` : campo.id).focar() });
    if (ajuda) vivos.set(`ajuda de ${campo.id}`, ajuda);
    const estadoDoCampo = criarEstado(campo, texto, ajuda);
    const entradas = chavesDe(campo).map((chave) => {
      const { idioma } = CHAVES.get(chave);
      let saiu = false; // o erro só aparece depois que a pessoa termina de escrever
      const e = campoDeTexto({ id: `campo-${chave}`, longo, rotulo: idioma ? NOMES[idioma] : campo.rotulo, ajuda: idioma ? '' : campo.ajuda, lang: idioma && textos(idioma).htmlLang,
        max: campo.itens ? 0 : campo.max, inputmode: { email: 'email', link: 'url' }[campo.tipo], ...(!campo.traduz && { aoLado: estadoDoCampo, noFim: ajuda?.sugerir }),
        oninput() { rascunho.escrever(chave, ler(e.entrada.value)); mudou(); },
        onchange() { saiu = true; atualizar(); } });
      const limpo = (v) => conferir(chave, v).valor ?? v;
      const atualizar = () => {
        const valor = rascunho.valor(chave), deFora = !igual(limpo(ler(e.entrada.value)), limpo(valor)); // desfazer, a IA, outra aba
        if (deFora || document.activeElement !== e.entrada) e.escrever(escrever(valor));
        if (idioma) e.ajudar(avisoDaIA(texto, idioma));
        e.errar(saiu || tentou || (idioma && texto.daIA(idioma)) ? conferir(chave, valor).erros?.[''] : '');
      };
      vivos.set(chave, { atualizar, focar() { e.entrada.closest('details')?.setAttribute('open', ''); e.entrada.focus(); } }); // pode estar numa ficha fechada
      return e;
    });
    if (!campo.traduz) return ajuda ? el('div', { class: 'campo' }, entradas[0].elemento, ajuda.painel) : entradas[0].elemento;
    return agrupar({ ...campo, aoLado: [estadoDoCampo, ajuda.sugerir] }, ajuda.painel,
      el('div', { class: longo ? 'idiomas idiomas--longos' : 'idiomas' }, ...entradas.map((e) => e.elemento)));
  }

  /** Ao lado do nome do campo: o que mudou, o que falta traduzir e como voltar atrás. */
  function criarEstado(campo, doCampo = null, ajuda = null) {
    const chaves = chavesDe(campo), texto = el('span', { class: 'alv-ui-body-s' });
    const desfazer = discreto('Desfazer', { 'aria-label': `Desfazer: ${nomeDoCampo(campo)}`, onclick() { rascunho.desfazer(chaves); voltou('Desfeito.'); } });
    const original = discreto('Voltar ao original', { 'aria-label': `Voltar ao original: ${nomeDoCampo(campo)}`, onclick() { rascunho.voltarAoOriginal(chaves); voltou('De volta ao original.'); } });
    const linha = el('div', { class: 'campo__estado' }, texto, ajuda?.traduzir, desfazer, original);
    const voltou = (aviso) => { mudou(); anunciar(aviso); vivos.get(chaves[0]).focar(); };
    vivos.set(`estado de ${campo.id}`, { atualizar() {
      const mudadas = chaves.filter(rascunho.mudou), disputadas = chaves.filter(rascunho.disputada), falta = doCampo ? semTraducao(doCampo) : [];
      const soOutros = campo.traduz && mudadas.length && !rascunho.mudou(`${campo.id}.${PT}`) && mudadas.length < IDIOMAS.length - 1;
      desfazer.hidden = !mudadas.length;
      original.hidden = !chaves.some((c) => c in estado.mudancas && rascunho.paraEnviar().mudancas[c] !== null);
      texto.textContent = [
        falta.length ? porQueFalta(doCampo, falta) : soOutros ? `Mudou só em ${verIdiomas(mudadas.map((c) => CHAVES.get(c).idioma))}. Confira os outros idiomas.` : mudadas.length && 'Ainda não publicado.',
        disputadas.length && `Outra aba publicou aqui também: ${disputadas.map((c) => `“${(FORMATOS[campo.tipo] ?? FORMATOS.resumo).escrever(rascunho.publicado(c))}”`).join(' · ')}.`,
      ].filter(Boolean).join(' ');
      texto.hidden = !texto.textContent;
      linha.hidden = texto.hidden && original.hidden;
    } });
    return linha;
  }

  // ── à esquerda, as partes da página e a procura ──
  const links = [...GRUPOS, { id: HISTORICO, titulo: 'Histórico', secoes: [] }].map((grupo) => {
    const quantas = el('span', { class: 'alv-meta' });
    return { grupo, quantas, link: el('a', { class: 'partes__link', href: `#/pagina/${grupo.id}` }, el('span', { text: grupo.titulo }), quantas) };
  });
  const listaDePartes = el('ul', { class: 'partes__lista' }, ...links.map(({ link }) => el('li', {}, link)));
  const achados = el('ul', { class: 'partes__lista', hidden: true }), quantosAchados = el('p', { class: 'alv-ui-body-s', role: 'status' });
  const procura = campoDeTexto({ id: 'procura', rotulo: 'Procurar um texto', type: 'search', oninput: procurar });
  function procurar() {
    const termo = simples(procura.entrada.value.trim()), tem = (v) => dizeres(v).some((t) => simples(t).includes(termo));
    const achado = (nome, ir) => el('li', {}, discreto(nome, { onclick: ir }));
    const campos = !termo ? [] : GRUPOS.flatMap(camposDe).flatMap((campo) => {
      const itens = campo.id in LISTAS ? rascunho.valor(campo.id).flatMap((item, i) => (item.titulo && tem(item) ? [achado(`${campo.rotulo}: ${nomeDoItem(campo.id, item, i)}`, () => irPara(campo.id, String(ondeEsta(campo.id, item.slug))))] : [])) : [];
      if (itens.length) return itens;
      const chave = chavesDe(campo).find((c) => !(c in LISTAS) && tem(rascunho.valor(c))) ?? (tem(nomeDoCampo(campo)) && chavesDe(campo)[0]); // no idioma em que o texto está
      return chave ? [achado(nomeDoCampo(campo), () => irPara(chave))] : [];
    });
    achados.replaceChildren(...campos);
    achados.hidden = !termo; listaDePartes.hidden = !!termo;
    quantosAchados.textContent = !termo ? '' : ['Nenhum texto assim.', '1 campo'][campos.length] ?? `${campos.length} campos`;
  }
  const partes = el('nav', { class: 'partes', 'aria-label': 'Partes da página' }, el('form', { role: 'search', onsubmit: (ev) => ev.preventDefault() }, procura.elemento), quantosAchados, achados, listaDePartes);

  /** Em que página do site estão os textos da parte aberta. */
  const noSite = () => links.find(({ grupo: g }) => g.id === aberto).grupo.endereco ?? '/';

  // ── no meio, os campos de uma parte ou o histórico ──
  const meio = el('section', { class: 'edicao__campos', 'aria-labelledby': 'parte-titulo' }, carregando());
  function abrirParte(id, { focar = true } = {}) {
    const { grupo } = links.find(({ grupo: g }) => g.id === id) ?? links[0];
    aberto = grupo.id;
    verPrevia.href = `${noSite()}?previa`;
    vivos.clear();
    links.forEach(({ grupo: g, link }) => (g.id === aberto ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current')));
    const titulo = subtitulo(grupo.titulo, { id: 'parte-titulo' });
    meio.replaceChildren(titulo, ...(aberto === HISTORICO ? [criarHistorico()] : grupo.secoes.filter((s) => !s.parte && !s.captcha).map((s) => criarSecao(s))));
    atualizar();
    if (focar) { scrollTo(0, 0); titulo.focus({ preventScroll: true }); }
  }
  /** Uma seção do catálogo, com os campos dela. `nivel` é o do título. */
  function criarSecao({ titulo, ajuda, campos }, nivel = 'h3') {
    return el('div', { class: 'secao' }, titulo && el(nivel, { class: 'alv-title', text: titulo }), ajuda && el('p', { class: 'alv-campo__ajuda', text: ajuda }), ...campos.map((c) => (c.id in LISTAS ? criarLista(c) : criarCampo(c))));
  }
  function criarLista(campo) {
    const lista = { projetos: criarProjetos, partes: criarPartes, captchas: criarCaptchas }[campo.tipo]({ rascunho, mudou, exigir: () => tentou, assistente, criarSecao });
    vivos.set(campo.id, lista);
    return agrupar({ ...campo, titulo: true, aoLado: [criarEstado(campo)] }, lista.elemento);
  }
  /** Leva a um campo, onde quer que ele esteja. `lugar` é dentro dele: "0.titulo.en". */
  function irPara(chave, lugar = '') {
    const { id } = grupoDe(CHAVES.get(chave).campo);
    if (id !== aberto) { history.pushState(null, '', `#/pagina/${id}`); abrirParte(id, { focar: false }); }
    vivos.get(chave).focar(lugar);
  }

  function criarHistorico() {
    const versoes = [...estado.versoes, { versao: 0, mudancas: {} }];
    /** O que uma versão mudou em relação à de antes. As mais antigas saem do histórico, e aí não dá para saber. */
    function oQueMudou({ versao, mudancas }, anterior) {
      if (anterior.versao !== versao - 1) return '';
      const nomes = descrever([...CHAVES.keys()].filter((chave) => !igual(mudancas[chave], anterior.mudancas[chave])));
      return listar.format(nomes.length > 5 ? [...nomes.slice(0, 4), `mais ${nomes.length - 4} campos`] : nomes);
    }
    return el('ol', { class: 'versoes' }, ...versoes.map((v, i) => el('li', { class: 'versao alv-borda' },
      el('h3', { class: 'alv-ui-strong', text: v.versao ? `Versão ${v.versao}` : 'Original' }),
      el('p', { class: 'alv-ui-body-s', text: v.versao ? [`Publicada ${quando(v.criadaEm)}`, oQueMudou(v, versoes[i + 1])].filter(Boolean).join('. ') : 'Os textos do código, antes de qualquer mudança.' }),
      v.versao === estado.versao ? el('p', { class: 'alv-status alv-status--ok' }, el('span', { class: 'alv-status__ponto', 'aria-hidden': 'true' }), 'No ar')
        : secundario('Trazer para o rascunho', { 'aria-label': `Trazer para o rascunho: ${v.versao ? `versão ${v.versao}` : 'original'}`, onclick() {
          const antes = rascunho.trazer(v.mudancas);
          mudou();
          dizer(`${v.versao ? `A versão ${v.versao}` : 'A página original'} está no rascunho. Confira a prévia e publique.`, voltarAo(antes));
        } }))));
  }

  // ── no alto, o que está no ar; embaixo, o que falta publicar ──
  const noAr = el('p', { class: 'alv-ui-body-s' }), situacao = el('p', { class: 'alv-ui-strong' });
  const faltas = el('div', { class: 'publicacao__recado alv-ui-body-s' }), recado = el('div', { class: 'publicacao__recado alv-ui-body-s' });
  const publicar = principal('Publicar', { onclick: enviar }), verPrevia = secundario('Ver prévia', { href: '/?previa', target: 'previa' });
  const botoes = el('div', { class: 'acoes-em-linha' }, publicar, verPrevia,
    discreto('Descartar', { onclick() {
      const antes = rascunho.trocar({}), desfazer = voltarAo(antes);
      tentou = false; mudou(); dizer('Rascunho descartado.', desfazer); desfazer.focus(); // o botão clicado saiu da tela
    } }));
  const publicacao = el('section', { class: 'publicacao', 'aria-label': 'Publicação' }, el('div', {}, situacao, assistente.faixa, faltas, recado), botoes);

  /** Diz algo ao lado dos botões, com o que dá para fazer a respeito. Some na próxima edição. */
  function dizer(texto, ...acoes) { recado.replaceChildren(texto, ...acoes); atualizar(); anunciar(texto); }
  const voltarAo = (antes) => discreto('Desfazer', { onclick() {
    rascunho.trocar(antes);
    mudou(); dizer('Desfeito.');
    (botoes.hidden ? meio.querySelector('h2') : publicar.querySelector('button')).focus();
  } });
  /** O atalho para o primeiro de uma lista de [chave, lugar]. Acertado um, o próximo toma a vez. */
  const levarA = ([[chave, lugar], ...outros]) => [discreto(lugar ? nomearLugar(chave, rascunho.valor(chave), lugar) : descrever([chave])[0], { onclick: () => irPara(chave, lugar) }), outros.length ? `e mais ${outros.length}` : ''];
  const oQueFalta = () => Object.entries(rascunho.erros()).flatMap(([chave, erros]) => Object.keys(erros).map((lugar) => [chave, lugar]));
  const contarFaltas = (n) => `${n === 1 ? 'Falta acertar 1 campo' : `Faltam acertar ${n} campos`} para publicar`;

  function atualizar() {
    vivos.forEach((v) => v.atualizar());
    assistente.atualizar();
    const mudados = new Set(rascunho.mudadas().map((chave) => CHAVES.get(chave).campo));
    for (const { grupo, quantas } of links) { const n = camposDe(grupo).filter((c) => mudados.has(c)).length; quantas.textContent = n ? mudancasNoTexto(n) : ''; }
    noAr.textContent = estado.versao ? `No ar: a versão ${estado.versao}, publicada ${quando(estado.criadaEm)}.` : 'No ar: os textos originais, do código.';
    situacao.textContent = mudados.size ? `${mudancasNoTexto(mudados.size)} ainda não ${mudados.size === 1 ? 'publicada' : 'publicadas'}` : '';
    botoes.hidden = !mudados.size;
    const falta = tentou ? oQueFalta() : []; // a lista encolhe conforme a pessoa acerta
    faltas.replaceChildren(...(falta.length ? [`${contarFaltas(falta.length)}:`, ...levarA(falta)] : []));
    publicacao.hidden = !mudados.size && !recado.hasChildNodes();
  }
  function mudou() { recado.replaceChildren(); atualizar(); }

  function avisarDisputa() {
    const chaves = rascunho.mudadas().filter(rascunho.disputada);
    if (chaves.length) dizer(`Outra aba publicou a versão ${estado.versao}, e ela mexe em ${chaves.length === 1 ? 'um texto que também mudou' : `${chaves.length} textos que também mudaram`} aqui. O rascunho continua: confira e publique.`, ...levarA(chaves.map((chave) => [chave, ''])));
  }

  async function enviar() {
    tentou = true;
    mudou();
    const falta = oQueFalta();
    if (falta.length) { irPara(...falta[0]); anunciar(`${contarFaltas(falta.length)}.`); return; }
    try {
      const nova = await ocupar(publicar.querySelector('button'), () => pedir('PUT', '/pagina', rascunho.paraEnviar()), 'Publicando…');
      if (!nova) return;
      estado = nova; tentou = false;
      rascunho.acertar(estado, { minha: true });
      if (aberto === HISTORICO) abrirParte(HISTORICO, { focar: false });
      const verSite = discreto('Ver o site →', { href: noSite(), target: 'site' });
      dizer(`Versão ${estado.versao} no ar.`, verSite);
      verSite.focus();
    } catch (e) {
      if (e.corpo?.erro !== 'conflito') { dizer(`Não deu para publicar. ${e.message} O rascunho continua aqui.`); return; }
      estado = e.corpo;
      rascunho.acertar(estado);
      atualizar();
      if (rascunho.mudadas().some(rascunho.disputada)) avisarDisputa();
      else dizer(`Outra aba publicou a versão ${estado.versao}. O rascunho não mexe no que ela mudou: é só publicar de novo.`);
    }
  }

  // ── ligar ──
  async function carregar() {
    try {
      estado = await pedir('GET', '/pagina');
      rascunho.acertar(estado);
      abrirParte(aberto ?? rota.resto[0], { focar: false });
      avisarDisputa();
    } catch (e) { meio.replaceChildren(naoCarregou(e, carregar)); }
  }
  let espera = 0; // outra aba mexeu no rascunho ou publicou
  const outraAba = (ev) => { if (ev.key !== RASCUNHO) return; clearTimeout(espera); espera = setTimeout(carregar, 300); };
  addEventListener('storage', outraAba);
  publicacao.hidden = true;
  carregar();

  return {
    elemento: el('div', { class: 'tela' }, el('div', { class: 'cabecalho' }, cabecalho('vim ~/pagina', 'Página'), noAr), el('div', { class: 'edicao' }, partes, meio), publicacao),
    ir({ resto }) { if (estado) abrirParte(resto[0]); },
    sair() { removeEventListener('storage', outraAba); clearTimeout(espera); assistente.sair(); },
  };
}
