// Uma lista de fichas que abrem e fecham: os cartões de projeto e as seções do aviso. Dá para criar, remover, esconder e mudar a ordem.
import { el } from '../app/dom.js';
import { conferir, igual, LISTAS } from '../app/catalogo.js';
import { IDIOMAS, textos } from '../app/i18n.js';
import { agrupar, anunciar, campoDeTexto, discreto, NOMES, secundario } from './pecas.js';
import { avisoDaIA, nomeDoItem, porQueFalta, semTraducao, textoDoItem } from './traducao.js';

/** De cada tipo de valor para o texto do campo, e de volta. */
export const FORMATOS = {
  texto: { escrever: (v) => String(v), ler: (t) => t },
  paragrafos: { escrever: (v) => [v].flat().join('\n\n'), ler: (t) => t.split(/\n\s*\n/) },
  etiquetas: { escrever: (v) => [v].flat().join(', '), ler: (t) => t.split(/[,，、\n]/).map((e) => e.trim()) },
  frases: { escrever: (v) => [v].flat().join('\n'), ler: (t) => t.split('\n') },
  opcoes: { escrever: (v) => [v].flat().join('\n'), ler: (t) => t.split('\n') },
  resumo: { escrever: (v) => (typeof v === 'string' ? v || 'vazio' : 'outra lista') },
};
/** O que é para ler quebra linha, na letra comum. O que é curto ou técnico cabe numa linha só, na letra de código. */
export const quebraLinha = ({ tipo, itens, max }) => !!itens || (tipo === 'texto' && max > 30);
export const OUTROS = { link: 'Link', slug: 'Pasta' };

/** "2.titulo.en" → "Hermes: Título (inglês)" */
export function nomearLugar(chave, itens, lugar) {
  const [i, campo, idioma] = lugar.split('.');
  return `${nomeDoItem(chave, itens[i], i)}: ${OUTROS[campo] ?? LISTAS[chave].escritos.find((t) => t.nome === campo).rotulo}${idioma ? ` (${NOMES[idioma]})` : ''}`;
}

const emCadaIdioma = (f) => Object.fromEntries(IDIOMAS.map((idioma) => [idioma, f(idioma)]));
const vazio = (v) => ![v].flat().some((t) => t.trim());
let serie = 0; // cada ficha tem um número só dela, para os ids não se repetirem quando a ordem muda

/**
 * `chave`: qual das LISTAS. Depois, o que só ela tem:
 *   `incluir`, `remover`, `semNome` e `escondido`: como se diz.
 *   `novo()`: o que um item novo traz, além dos textos vazios.
 *   `aoSair(item, lugar)` e `maisCampos(item, ligar)`: para os campos que não são textos nos 4 idiomas.
 *   `marcas(item, i)`: o que dizer ao lado do nome.
 *   `antes(item, gravar)` e `acoes(item)`: peças acima dos textos e botões ao lado dos de mover. `usa(item, campo)`: este item tem este texto?
 *   `fixas`: um Map, slug → { corpo, nome(), chaves }. São as que vêm do código, com campos da página dentro: dá para esconder, não para remover.
 * `mudou` avisa a tela; `exigir()` diz se já é hora de mostrar todo erro; `assistente` traduz e sugere.
 */
export function criarFichas(chave, { fixas = new Map(), novo, aoSair = () => {}, maisCampos = () => [], antes = () => [], acoes = () => [], usa = () => true, marcas = () => [], ...dizer }, { rascunho, mudou, exigir, assistente }) {
  const { escritos, cabem } = LISTAS[chave], limpo = (lista) => conferir(chave, lista).valor ?? lista;
  let fichas = [], deFora = false; // o rascunho mudou sem ser por estes campos?
  const lista = el('ol', { class: 'fichas' }), recado = el('p', { class: 'recado', hidden: true }), geral = el('p', { class: 'recado recado--erro', hidden: true });
  const incluir = secundario(dizer.incluir, { onclick() {
    const f = criarFicha({ ...novo(), ...Object.fromEntries(escritos.map(({ nome, itens }) => [nome, emCadaIdioma(() => (itens ? [] : ''))])) });
    fichas.push(f); f.elemento.open = true; mexer(); f.focar('titulo.pt');
  } });
  const valores = () => fichas.map((f) => f.item);
  const gravar = () => { rascunho.escrever(chave, valores()); mudou(); };
  const pendurar = () => lista.replaceChildren(...fichas.map((f) => f.naLista));
  const mexer = () => { recado.hidden = true; pendurar(); gravar(); };

  function criarFicha(item) {
    const id = `ficha-${++serie}`, fixa = fixas.get(item.slug), campos = new Map(); // "titulo.en" → campo
    /** Liga um campo de texto a um pedaço do item. */
    function ligar(lugar, opcoes, ler, escrever) {
      let saiu = false;
      const c = campoDeTexto({ id: `${id}-${lugar}`, ...opcoes, oninput() { escrever(c.entrada.value); gravar(); }, onchange() { saiu = true; aoSair(item, lugar); gravar(); } });
      c.escrever(ler());
      campos.set(lugar, { ...c, atualizar(erro, daIA = null) {
        if (daIA !== null) c.ajudar(daIA);
        c.errar(saiu || daIA || exigir() ? erro : '');
        if ((deFora || document.activeElement !== c.entrada) && c.entrada.value !== ler()) c.escrever(ler());
      } });
      return c.elemento;
    }

    const daIA = (fixa ? [] : escritos).map((campo) => { // onde a IA ajuda, com o texto como está agora: a ordem das fichas muda
      const achar = () => textoDoItem(rascunho, fichas.indexOf(ficha), campo), situacao = el('span', { class: 'alv-ui-body-s' });
      const ajuda = assistente.ajudar({ id: `${id}-${campo.nome}`, achar, focar: (idioma) => ficha.focar(`${campo.nome}.${idioma}`) });
      return { campo, achar, ajuda, estado: el('div', { class: 'campo__estado' }, situacao, ajuda.traduzir), atualizar() {
        const falta = semTraducao(achar());
        situacao.textContent = falta.length ? porQueFalta(achar(), falta) : '';
        ajuda.atualizar();
      } };
    });
    const grupos = daIA.map(({ campo: { nome, tipo, rotulo, ajuda: dica, max, itens }, estado, ajuda }) => agrupar({ id: `${id}-${nome}`, rotulo, ajuda: dica, aoLado: [estado, ajuda.sugerir] }, ajuda.painel,
      el('div', { class: 'idiomas idiomas--longos' }, ...IDIOMAS.map((idioma) => ligar(`${nome}.${idioma}`, { rotulo: NOMES[idioma], lang: textos(idioma).htmlLang, max: itens ? 0 : max, longo: quebraLinha({ tipo, itens, max }) },
        () => FORMATOS[tipo].escrever(item[nome][idioma]), (t) => { item[nome][idioma] = FORMATOS[tipo].ler(t); })))));
    const visivel = el('input', { type: 'checkbox', checked: item.visivel, onchange() { item.visivel = visivel.checked; gravar(); } });

    const repetir = secundario('Repetir o português nos vazios', { onclick() {
      for (const { nome } of escritos) for (const idioma of IDIOMAS) if (vazio(item[nome][idioma])) item[nome][idioma] = structuredClone(item[nome].pt);
      gravar(); anunciar('Repetido. Falta traduzir.'); ficha.focar('titulo.en');
    } });
    const mover = (passo) => function aoClicar() {
      const de = fichas.indexOf(ficha);
      fichas.splice(de, 1); fichas.splice(de + passo, 0, ficha);
      mexer();
      (this.hidden ? (passo < 0 ? descer : subir) : this).focus(); // trocar de lugar tira o foco, e na ponta o botão some
      anunciar(`${ficha.nome()}: lugar ${de + passo + 1} de ${fichas.length}.`);
    };
    const subir = secundario('Subir', { onclick: mover(-1) }), descer = secundario('Descer', { onclick: mover(1) });
    const remover = discreto(dizer.remover, { onclick() {
      const lugar = fichas.indexOf(ficha);
      fichas.splice(lugar, 1); mexer();
      const desfazer = discreto('Desfazer', { onclick() { fichas.splice(lugar, 0, ficha); mexer(); ficha.elemento.querySelector('summary').focus(); anunciar('Desfeito.'); } });
      recado.replaceChildren(`${ficha.nome()} saiu da lista.`, desfazer); recado.hidden = false;
      desfazer.focus(); anunciar(`${ficha.nome()} saiu da lista.`);
    } });

    const indice = el('span', { class: 'alv-card__indice' }), nome = el('span', { class: 'alv-title' }), marca = el('span', { class: 'alv-meta' });
    const elemento = el('details', {}, el('summary', {}, indice, nome, marca),
      el('div', { class: 'ficha__corpo' }, el('div', { class: 'acoes-em-linha' }, el('label', { class: 'marcar' }, visivel, dizer.mostrar ?? 'Mostrar no site'), ...acoes(item), subir, descer, !fixa && remover),
        ...(fixa ? fixa.corpo : [...antes(item, gravar), ...grupos, repetir, ...maisCampos(item, ligar)])));
    const ficha = {
      item, elemento, naLista: el('li', { class: 'ficha alv-borda' }, elemento), // num <details> fechado, as camadas da Borda somem
      nome: () => (fixa ? fixa.nome() : item.titulo.pt).trim() || dizer.semNome,
      focar(lugar) { elemento.open = true; (campos.get(lugar)?.entrada ?? elemento.querySelector('summary')).focus(); },
      atualizar(i, erros) {
        const faltam = !exigir() ? 0 : (fixa ? fixa.chaves.filter((c) => conferir(c, rascunho.valor(c)).erros) : Object.keys(erros).filter((k) => k.startsWith(`${i}.`))).length;
        indice.textContent = `[${i + 1}]`; nome.textContent = ficha.nome();
        marca.textContent = [!item.visivel && dizer.escondido, ...marcas(item, i), faltam && `${faltam} para acertar`].filter(Boolean).join(' · ');
        const avisos = Object.fromEntries(daIA.flatMap(({ campo, achar }) => { const texto = achar(); return IDIOMAS.map((idioma) => [`${campo.nome}.${idioma}`, avisoDaIA(texto, idioma)]); }));
        campos.forEach((c, lugar) => c.atualizar(erros[`${i}.${lugar}`], avisos[lugar]));
        daIA.forEach((d, n) => { d.atualizar(); grupos[n].hidden = !usa(item, d.campo.nome); });
        visivel.checked = item.visivel;
        subir.hidden = i === 0; descer.hidden = i === fichas.length - 1;
        repetir.hidden = !!fixa || !escritos.some(({ nome: n }) => !vazio(item[n].pt) && IDIOMAS.some((idioma) => vazio(item[n][idioma])) && usa(item, n));
      },
    };
    return ficha;
  }
  // as fixas nascem uma vez só: os campos dentro delas são da tela, que os atualiza
  const prontas = new Map([...fixas.keys()].map((slug) => [slug, criarFicha({ slug, visivel: true })]));
  const fichaDe = (item) => { const f = prontas.get(item.slug) ?? criarFicha(item); Object.assign(f.item, item); return f; };

  return {
    elemento: el('div', { class: 'secao' }, geral, recado, lista, incluir),
    atualizar() {
      const atual = rascunho.valor(chave), mesmas = igual(...[atual, valores()].map((itens) => itens.map((p) => p.slug)));
      deFora = !mesmas || !igual(limpo(atual), limpo(valores())); // desfazer, a IA, outra versão, outra aba
      if (deFora && mesmas) fichas.forEach((f, i) => Object.assign(f.item, structuredClone(atual[i]))); // e continuam abertas
      else if (deFora) { fichas = atual.map((p) => fichaDe(structuredClone(p))); recado.hidden = true; pendurar(); }
      const erros = conferir(chave, valores()).erros ?? {};
      geral.textContent = erros[''] ?? ''; geral.hidden = !erros[''];
      fichas.forEach((f, i) => f.atualizar(i, erros));
      incluir.hidden = fichas.length >= cabem;
    },
    /** Põe na lista um item já escrito. */
    incluir(item) { fichas.push(criarFicha(item)); mexer(); },
    /** "2.titulo.en", "2" para a ficha toda, ou vazio para o começo da lista. */
    focar(lugar = '') {
      const [i, ...resto] = lugar.split('.'), f = fichas[i || 0];
      if (f && lugar) f.focar(resto.join('.')); else (f?.elemento.querySelector('summary') ?? incluir).focus();
    },
  };
}
