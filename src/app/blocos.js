// Os pedaços da página feitos a partir do conteúdo: cartões, parágrafos, etiquetas, contatos e as seções do aviso.
// O servidor escreve com eles o HTML que os buscadores leem (server/html.js), e o navegador, a prévia do dono e o `npm run dev`.
// Por isso nada daqui toca em `document`: `el` é a de dom.js ou a do servidor, que devolve HTML.
import { assinaturaDe, contatos } from './conteudo.js';
import { GUARDADOS } from './guardados.js';

// ── datas e prazos, como se escrevem em cada idioma ──────────────────────
/** Nos textos em chinês, algarismos e letras têm um espaço entre si, que o Intl não põe. */
const espacar = (texto) => texto.replace(/(\p{Script=Han})(\d)/gu, '$1 $2').replace(/(\d)(\p{Script=Han})/gu, '$1 $2');
const prazo = (t, quanto, unidade) => espacar(new Intl.NumberFormat(t.htmlLang, { style: 'unit', unit: unidade, unitDisplay: 'long' }).format(quanto));
export const data = (t, ms, comHora = {}) => espacar(new Intl.DateTimeFormat(t.htmlLang, { dateStyle: 'long', ...comHora }).format(ms));

// ── o aviso de privacidade ───────────────────────────────────────────────
const paragrafos = (el, textos) => textos.map((texto) => el('p', { text: texto }));
const SEM_FATOS = { llm: { onde: 'outro' }, dias: 7 }; // vale para qualquer LLM, enquanto a API não responde

/** `llm`: quem lê o que a pessoa escreve (ver quemLe, em server/llm/servicos.js). `dias`: quanto o objeto fica em órbita. */
export function escrita(el, { t, idioma, fatos }) {
  const { llm, dias } = fatos ?? SEM_FATOS, p = t.privacidade;
  const deFora = llm.onde === 'servico' || llm.onde === 'outro', emenda = idioma === 'zh-Hans' ? '' : ' ';
  return paragrafos(el, p.escrita.texto.map((texto) => (texto.includes('{servico}') && deFora ? `${texto}${emenda}${p.escrita.deFora}` : texto)
    .replaceAll('{servico}', () => llm.nome ?? p.servico[llm.onde]).replaceAll('{dias}', () => prazo(t, dias, 'day'))));
}
const lista = (el, { t }) => el('dl', { class: 'guardados' }, ...GUARDADOS.map(({ nome, onde, prazo: quanto, texto }) => el('div', { class: 'guardados__item' },
  el('dt', {}, el('code', { class: 'alv-code', text: nome }), el('span', { class: 'alv-meta', text: `${onde} · ${quanto ? prazo(t, ...quanto) : t.privacidade.navegador.semPrazo}` })),
  el('dd', { text: t.privacidade.navegador.itens[texto] }))));
/** O que o site lembra de quem está olhando. Só o navegador sabe: src/privacidade.js escreve dentro. */
const quadro = (el, { t }) => el('section', { class: 'quadro alv-card alv-borda', 'aria-labelledby': 'quadro' },
  el('div', { class: 'alv-card__cabecalho', 'aria-hidden': 'true' }, el('span', { text: 'sp_visita' }), el('span', { text: 'cookie' })),
  el('div', { class: 'alv-card__corpo' }, el('h3', { class: 'alv-ui-strong', id: 'quadro', text: t.privacidade.visitas.quadro }), el('div', { class: 'quadro__memoria', id: 'memoria' }),
    el('button', { class: 'alv-btn alv-btn--secundario alv-borda alv-borda--p', 'data-borda': 'acao', type: 'button', id: 'memoria-botao', hidden: true }, el('span', {}))));
const falar = (el, { contato }) => el('div', { class: 'parte__contatos' }, ...contatos(contato).map(({ rotulo, ...attrs }) =>
  el('a', { class: 'alv-btn alv-btn--secundario alv-borda alv-borda--p', 'data-borda': 'acao', ...attrs, text: rotulo })));
const EMBAIXO = { visitas: quadro, navegador: lista, direitos: falar }; // o que algumas seções têm depois do texto

const ponto = (el) => el('span', { class: 'alv-ponto', text: '.' });
/** O nome completo, em minúsculas e com o ponto. É texto, na letra da marca, e não um desenho: assim o dono muda o nome pelo painel. */
const assinatura = (el, { identidade }) => [assinaturaDe(identidade), ponto(el)];
/** A de duas linhas: o último nome vai embaixo dos outros. */
function empilhada(el, { identidade }) {
  const nomes = assinaturaDe(identidade).split(' '), ultimo = nomes.pop();
  return nomes.length ? [`${nomes.join(' ')} `, el('span', { class: 'assinatura__ultimo' }, ultimo, ponto(el))] : [ultimo, ponto(el)];
}

// ── cada `data-bloco` do HTML ────────────────────────────────────────────
/** `conteudo`: o de montarConteudo, com { idioma, fatos }. Cada bloco devolve o que vai dentro dele. */
export const BLOCOS = {
  saudacao: (el, { t, identidade }) => [`${t.saudacao} ${identidade.nome}${t.ponto}`],
  nome: (el, { t, identidade }) => [identidade.nome, el('span', { class: 'alv-ponto', text: t.ponto })],
  assinatura,
  empilhada,
  forma: (el, { identidade }) => [identidade.curto, ponto(el)],
  chip: (el, { identidade }) => [`[${identidade.curto}]`],
  noSistema: (el, { identidade }) => [`${identidade.curto}@singularidade`],
  naNave: (el, { identidade }) => [`${identidade.curto}@nave`],
  projetos: (el, { projetos }) => projetos.map((p, i) =>
    el(p.link ? 'a' : 'article', { class: 'alv-card alv-borda', href: p.link || null, target: p.link ? '_blank' : null, rel: p.link ? 'noopener' : null },
      el('div', { class: 'alv-card__cabecalho' }, el('span', { text: `~/projetos/${p.slug}` }), el('span', { text: 'zsh' })),
      el('div', { class: 'alv-card__corpo' },
        el('h3', { class: 'alv-card__titulo' }, el('span', { class: 'alv-card__indice', text: `[${i + 1}]` }), p.titulo),
        el('p', { class: 'alv-card__descricao', text: p.descricao }),
        el('div', { class: 'alv-tags' }, ...p.tags.map((tag) => el('span', { class: 'alv-tag', text: tag })))))),
  sobre: (el, { t }) => t.sobre.map((texto) => el('p', { class: 'alv-body-mono', text: texto })),
  stack: (el, { t }) => t.stack.map((nome) => el('span', { class: 'alv-tag', text: nome })),
  contato: (el, { contato }) => contatos(contato).map(({ rotulo, ...attrs }, i) => {
    const a = el('a', { class: i === 0 ? 'alv-btn alv-btn--primario' : 'alv-btn alv-btn--secundario alv-borda alv-borda--p', 'data-borda': i === 0 ? null : 'acao', ...attrs, text: rotulo });
    return i === 0 ? el('span', { class: 'alv-btn-moldura alv-borda alv-borda--p', 'data-borda': 'acao' }, a) : a;
  }),
  aviso: (el, c) => c.partes.map(({ slug, titulo, texto }) => el('section', { class: 'parte', 'aria-labelledby': slug },
    el('h2', { class: 'alv-title', id: slug, text: titulo }),
    el('div', { class: 'parte__texto alv-ui-body' }, ...(slug === 'escrita' ? escrita(el, c) : paragrafos(el, texto)), EMBAIXO[slug]?.(el, c)))),
  atualizada: (el, { t, fatos }) => (fatos ? [`${t.privacidade.atualizada} ${data(t, fatos.desde)}`] : []),
  janelaDoAviso: (el, { t }) => [`5:${t.privacidade.link}`],
};

/** O que vai no cabeçalho de cada página, pelo `data-pagina` do HTML. */
export const CABECAS = {
  portfolio: ({ t, pagina }) => ({ titulo: pagina.titulo, descricao: t.descricaoPagina }),
  privacidade: ({ t, identidade }) => ({ titulo: `${t.privacidade.titulo} · ${assinaturaDe(identidade)}.`, descricao: t.privacidade.abertura }),
};
