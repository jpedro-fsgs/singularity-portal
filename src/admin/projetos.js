// Os cartões de projeto: mudar os textos, a ordem, o que fica escondido, incluir e remover.
import { el } from '../app/dom.js';
import { conferir, igual, PROJETO } from '../app/catalogo.js';
import { IDIOMAS, textos } from '../app/i18n.js';
import { anunciar, campoDeTexto, discreto, NOMES, secundario } from './pecas.js';

/** De cada tipo de valor para o texto do campo, e de volta. */
export const FORMATOS = {
  texto: { escrever: (v) => String(v), ler: (t) => t },
  paragrafos: { escrever: (v) => [v].flat().join('\n\n'), ler: (t) => t.split(/\n\s*\n/) },
  etiquetas: { escrever: (v) => [v].flat().join(', '), ler: (t) => t.split(/[,，、\n]/).map((e) => e.trim()) },
  resumo: { escrever: (v) => (typeof v === 'string' ? v || 'vazio' : 'outra lista') },
};
const TEXTOS = [
  { nome: 'titulo', legenda: 'Título', max: PROJETO.titulo, formato: FORMATOS.texto },
  { nome: 'descricao', legenda: 'Descrição', max: PROJETO.descricao, longo: true, formato: FORMATOS.texto },
  { nome: 'tags', legenda: 'Etiquetas', ajuda: `Separe com vírgulas. Até ${PROJETO.etiquetas}.`, formato: FORMATOS.etiquetas },
];
const OUTROS = { link: 'Link', slug: 'Pasta' };

/** "2.titulo.en" → "Hermes: Título (inglês)" */
export function nomearLugar(projetos, lugar) {
  const [i, campo, idioma] = lugar.split('.');
  return `${projetos[i].titulo.pt.trim() || `Projeto ${Number(i) + 1}`}: ${OUTROS[campo] ?? TEXTOS.find((t) => t.nome === campo).legenda}${idioma ? ` (${NOMES[idioma]})` : ''}`;
}

const emCadaIdioma = (f) => Object.fromEntries(IDIOMAS.map((idioma) => [idioma, f(idioma)]));
const novo = () => ({ slug: '', link: '', visivel: true, titulo: emCadaIdioma(() => ''), descricao: emCadaIdioma(() => ''), tags: emCadaIdioma(() => []) });
/** "IA e MLOps" → "ia-e-mlops" */
const slugDe = (titulo) => titulo.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const limpo = (lista) => conferir('projetos', lista).valor ?? lista;
let serie = 0; // cada ficha tem um número só dela, para os ids não se repetirem quando a ordem muda

/** `mudou` avisa a tela; `exigir()` diz se já é hora de mostrar todo erro. */
export function criarProjetos({ rascunho, mudou, exigir }) {
  let fichas = [];
  const lista = el('ol', { class: 'projetos' }), recado = el('p', { class: 'recado', hidden: true }), geral = el('p', { class: 'recado recado--erro', hidden: true });
  const incluir = secundario('Novo projeto', { onclick() { const f = criarFicha(novo()); fichas.push(f); f.elemento.open = true; mexer(); f.focar('titulo.pt'); } });
  const valores = () => fichas.map((f) => f.projeto);
  const gravar = () => { rascunho.escrever('projetos', valores()); mudou(); };
  const pendurar = () => lista.replaceChildren(...fichas.map((f) => f.item));
  const mexer = () => { recado.hidden = true; pendurar(); gravar(); };

  function criarFicha(projeto) {
    const id = `projeto-${++serie}`, campos = new Map(); // "titulo.en" → campo
    /** Liga um campo de texto a um pedaço do projeto. */
    function ligar(lugar, opcoes, ler, escrever) {
      let saiu = false;
      const c = campoDeTexto({ id: `${id}-${lugar}`, ...opcoes, oninput() { escrever(c.entrada.value); gravar(); }, onchange() { saiu = true; aoSair(lugar); gravar(); } });
      c.escrever(ler());
      campos.set(lugar, { ...c, atualizar(erro) { c.errar(saiu || exigir() ? erro : ''); if (document.activeElement !== c.entrada && c.entrada.value !== ler()) c.escrever(ler()); } });
      return c.elemento;
    }
    function aoSair(lugar) { if (lugar === 'titulo.pt' && !projeto.slug) projeto.slug = slugDe(projeto.titulo.pt); }

    const grupos = TEXTOS.map(({ nome, legenda, ajuda, max, formato, longo }) => el('fieldset', { class: 'campo' }, el('legend', { class: 'alv-ui-strong', text: legenda }), ajuda && el('p', { class: 'alv-campo__ajuda', text: ajuda }),
      el('div', { class: 'idiomas idiomas--longos' }, ...IDIOMAS.map((idioma) => ligar(`${nome}.${idioma}`, { rotulo: NOMES[idioma], lang: textos(idioma).htmlLang, max, longo },
        () => formato.escrever(projeto[nome][idioma]), (t) => { projeto[nome][idioma] = formato.ler(t); })))));
    const visivel = el('input', { type: 'checkbox', checked: projeto.visivel, onchange() { projeto.visivel = visivel.checked; gravar(); } });

    const vazio = (v) => ![v].flat().some((t) => t.trim());
    const repetir = secundario('Repetir o português nos vazios', { onclick() {
      for (const { nome } of TEXTOS) for (const idioma of IDIOMAS) if (vazio(projeto[nome][idioma])) projeto[nome][idioma] = structuredClone(projeto[nome].pt);
      gravar(); anunciar('Repetido. Falta traduzir.'); ficha.focar('titulo.en');
    } });
    const mover = (passo) => function aoClicar() {
      const de = fichas.indexOf(ficha);
      fichas.splice(de, 1); fichas.splice(de + passo, 0, ficha);
      mexer();
      (this.hidden ? (passo < 0 ? descer : subir) : this).focus(); // trocar de lugar tira o foco, e na ponta o botão some
      anunciar(`${ficha.nome()} agora é o ${de + passo + 1}º de ${fichas.length}.`);
    };
    const subir = secundario('Subir', { onclick: mover(-1) }), descer = secundario('Descer', { onclick: mover(1) });
    const remover = discreto('Remover projeto', { onclick() {
      const lugar = fichas.indexOf(ficha);
      fichas.splice(lugar, 1); mexer();
      const desfazer = discreto('Desfazer', { onclick() { fichas.splice(lugar, 0, ficha); mexer(); ficha.elemento.querySelector('summary').focus(); anunciar('Desfeito.'); } });
      recado.replaceChildren(`${ficha.nome()} saiu da lista.`, desfazer); recado.hidden = false;
      desfazer.focus(); anunciar(`${ficha.nome()} saiu da lista.`);
    } });

    const indice = el('span', { class: 'alv-card__indice' }), nome = el('span', { class: 'alv-title' }), marca = el('span', { class: 'alv-meta' });
    const elemento = el('details', {}, el('summary', {}, indice, nome, marca),
      el('div', { class: 'projeto__corpo' }, ...grupos,
        el('div', { class: 'idiomas idiomas--longos' },
          ligar('link', { rotulo: OUTROS.link, ajuda: 'Sem link, o cartão é só leitura.', inputmode: 'url' }, () => projeto.link, (t) => { projeto.link = t; }),
          ligar('slug', { rotulo: OUTROS.slug, ajuda: 'No alto do cartão: ~/projetos/pasta.', spellcheck: 'false' }, () => projeto.slug, (t) => { projeto.slug = t.trim(); })),
        el('label', { class: 'marcar' }, visivel, 'Mostrar no site'),
        el('div', { class: 'acoes-em-linha' }, subir, descer, repetir, remover)));
    const ficha = {
      projeto, elemento, item: el('li', { class: 'projeto alv-borda' }, elemento), // num <details> fechado, as camadas da Borda somem
      nome: () => projeto.titulo.pt.trim() || 'Projeto sem nome',
      focar(lugar) { elemento.open = true; (campos.get(lugar)?.entrada ?? elemento.querySelector('summary')).focus(); },
      atualizar(i, erros) {
        const meus = Object.keys(erros).filter((k) => k.startsWith(`${i}.`));
        indice.textContent = `[${i + 1}]`; nome.textContent = ficha.nome();
        marca.textContent = [!projeto.visivel && 'escondido', exigir() && meus.length && `${meus.length} para acertar`].filter(Boolean).join(' · ');
        campos.forEach((c, lugar) => c.atualizar(erros[`${i}.${lugar}`]));
        visivel.checked = projeto.visivel;
        subir.hidden = i === 0; descer.hidden = i === fichas.length - 1;
        repetir.hidden = !TEXTOS.some(({ nome: n }) => !vazio(projeto[n].pt) && IDIOMAS.some((idioma) => vazio(projeto[n][idioma])));
      },
    };
    return ficha;
  }

  return {
    elemento: el('div', { class: 'secao' }, geral, recado, lista, incluir),
    atualizar() {
      const atual = rascunho.valor('projetos');
      if (!igual(limpo(atual), limpo(valores()))) { fichas = atual.map((p) => criarFicha(structuredClone(p))); recado.hidden = true; pendurar(); } // veio de fora: desfazer, outra versão, outra aba
      const erros = conferir('projetos', valores()).erros ?? {};
      geral.textContent = erros[''] ?? ''; geral.hidden = !erros[''];
      fichas.forEach((f, i) => f.atualizar(i, erros));
      incluir.hidden = fichas.length >= PROJETO.projetos;
    },
    /** "2.titulo.en", ou vazio para o começo da lista. */
    focar(lugar = '') {
      const [i, ...resto] = lugar.split('.'), f = fichas[i || 0];
      if (f && lugar) f.focar(resto.join('.')); else (f?.elemento.querySelector('summary') ?? incluir).focus();
    },
  };
}
