// Os CAPTCHAs: quais estão ligados, o pedido à IA por um novo e as fichas com os textos de cada um. Os do código têm campos da página dentro,
// como as seções do aviso (ver partes.js); os do dono, um dos gestos que o site sabe fazer, com os textos dele.
import { abrirCaptcha } from '../app/captcha.js';
import { CAPTCHAS, GESTOS, GESTOS_DO_PAINEL, SLUGS } from '../app/captchas.js';
import { CHAVES, chavesDe, conferir, GRUPOS, igual, LISTAS, NOMES_DOS_CAPTCHAS } from '../app/catalogo.js';
import { montarConteudo } from '../app/conteudo.js';
import { el } from '../app/dom.js';
import { IDIOMAS } from '../app/i18n.js';
import { doLlm, pedir } from './api.js';
import { criarFichas } from './fichas.js';
import { anunciar, campoDeEscolha, campoDeTexto, custo, discreto, mudancasNoTexto, ocupar, secundario } from './pecas.js';
import { textoDoItem } from './traducao.js';

const LISTA = 'captchas', PRAZO = 100_000; // o servidor responde em até 85 s
const gestoDe = (c) => c.gesto ?? CAPTCHAS.find(({ slug }) => slug === c.slug).gesto;
const slugNovo = () => Date.now().toString(36);

/** Mostra o CAPTCHA como o visitante vê, com o que está no rascunho. */
async function experimentar(rascunho, item) {
  const mudancas = Object.fromEntries([...CHAVES.keys()].filter((chave) => chave !== LISTA).map((chave) => [chave, rascunho.valor(chave)]));
  const { t, identidade, captchas } = montarConteudo({ ...mudancas, [LISTA]: [{ ...item, visivel: true }] }, 'pt');
  const dialogo = el('dialog', { class: 'captcha alv-borda' });
  document.body.append(dialogo);
  await abrirCaptcha({ dialogo, captchas, t, curto: identidade.curto, pronto: Promise.resolve(), rotuloObjeto: 'melancia' });
  dialogo.remove();
}

/** `criarSecao(secao, titulo)`: monta os campos de uma seção do catálogo (ver pagina.js). */
export function criarCaptchas({ criarSecao, ...tela }) {
  const { rascunho, mudou } = tela, doCatalogo = GRUPOS.find((g) => g.id === 'captcha').secoes;
  const secaoDe = (slug) => doCatalogo.find((s) => s.captcha === slug);
  const textoMudou = (texto) => IDIOMAS.some((idioma) => !igual(texto.agora(idioma), texto.noAr(idioma)));

  // ── quais estão ligados ──
  const chaves = el('ul', { class: 'ligados' }), quantos = el('p', { class: 'alv-campo__ajuda' });
  const nomeDe = (c) => NOMES_DOS_CAPTCHAS[c.slug] ?? (c.titulo.pt.trim() || 'CAPTCHA sem nome');
  let desenhado = '';
  function atualizarLigados() {
    const lista = rascunho.valor(LISTA), assim = JSON.stringify(lista.map((c) => [c.slug, nomeDe(c)]));
    if (assim !== desenhado) { // só quando a lista muda: refeita a cada clique, o foco se perderia
      desenhado = assim;
      chaves.replaceChildren(...lista.map((c) => el('li', {}, el('label', { class: 'marcar' }, el('input', { type: 'checkbox', value: c.slug, onchange(ev) {
        rascunho.escrever(LISTA, rascunho.valor(LISTA).map((x) => (x.slug === c.slug ? { ...x, visivel: ev.currentTarget.checked } : x)));
        mudou();
      } }), nomeDe(c)))));
    }
    lista.forEach((c, i) => { chaves.children[i].querySelector('input').checked = c.visivel; });
    const n = lista.filter((c) => c.visivel).length;
    quantos.textContent = n ? `${n} de ${lista.length} ligados.` : 'Deixe ao menos um ligado.';
  }
  const ligados = el('fieldset', {}, el('legend', { class: 'alv-ui-strong', text: 'Ligados' }), chaves, quantos);

  // ── um novo, pela IA ──
  const descricao = campoDeTexto({ id: 'descricao-captcha', rotulo: 'Descreva o CAPTCHA', longo: true, maxlength: '600', max: 600, ajuda: 'Diga a ideia e, se quiser, o gesto. Por exemplo: girar um relógio até a hora em que a pessoa deixou de ser criança.', oninput: () => descricao.errar('') });
  const enviar = secundario('Criar com IA', { type: 'submit' }), recado = el('div', { class: 'recado', hidden: true });
  const dizer = (texto, { erro = false, tambem = [] } = {}) => { recado.classList.toggle('recado--erro', erro); recado.replaceChildren(el('span', { text: texto }), ...tambem); recado.hidden = false; anunciar(texto); };
  const pedido = el('form', { class: 'sugestoes', novalidate: true, async onsubmit(ev) {
    ev.preventDefault();
    const querem = descricao.entrada.value.trim();
    if (!querem) { descricao.errar('Falta dizer como ele é.'); descricao.entrada.focus(); return; }
    if (rascunho.valor(LISTA).length >= LISTAS[LISTA].cabem) { dizer(`Cabem até ${LISTAS[LISTA].cabem}. Remova um antes.`, { erro: true }); return; }
    recado.hidden = true;
    try {
      const r = await ocupar(enviar, () => pedir('POST', '/captcha/criar', { descricao: querem }, PRAZO), 'Criando…');
      if (!r || !pedido.isConnected) return; // a pessoa foi para outra parte da página
      const item = { slug: slugNovo(), visivel: true, ...r.captcha };
      fichas.incluir(item);
      descricao.escrever('');
      dizer(`“${item.titulo.pt}” está no rascunho${r.custo > 0 ? `, por ${custo(r.custo)}` : ''}. Experimente, confira os textos e publique.`, { tambem: [
        discreto('Experimentar', { onclick: () => experimentar(rascunho, rascunho.valor(LISTA).find((c) => c.slug === item.slug) ?? item) }),
        discreto('Ver os textos', { onclick: () => fichas.focar(`${rascunho.valor(LISTA).findIndex((c) => c.slug === item.slug)}.pergunta.pt`) }),
      ] });
    } catch (e) { dizer(e.message, { erro: true, tambem: doLlm(e.corpo) ? [discreto('Ver a IA do painel →', { href: '#/llm' })] : [] }); }
  } }, descricao.elemento, enviar, recado);

  // ── as fichas ──
  const fichas = criarFichas(LISTA, {
    incluir: 'Novo CAPTCHA, à mão', remover: 'Remover CAPTCHA', semNome: 'CAPTCHA sem nome', escondido: 'desligado', mostrar: 'Ligado',
    novo: () => ({ slug: slugNovo(), visivel: true, gesto: 'escolha' }),
    fixas: new Map(SLUGS.map((slug) => [slug, {
      corpo: [criarSecao({ ...secaoDe(slug), titulo: '' }, 'h4')], // a ficha já diz o nome
      nome: () => NOMES_DOS_CAPTCHAS[slug],
      chaves: secaoDe(slug).campos.flatMap(chavesDe),
    }])),
    usa: (item, campo) => campo !== 'opcoes' || GESTOS[item.gesto].opcoes[1] > 0,
    antes(item, gravar) {
      if (!item.gesto) return [];
      const gesto = campoDeEscolha({ id: `gesto-${item.slug}`, rotulo: 'Gesto', opcoes: GESTOS_DO_PAINEL.map((g) => [g, GESTOS[g].nome]), onchange() { item.gesto = gesto.entrada.value; explicar(); gravar(); } });
      const explicar = () => gesto.ajudar(GESTOS[item.gesto].dica ?? '');
      gesto.entrada.value = item.gesto; explicar();
      return [gesto.elemento];
    },
    acoes(item) {
      return [secundario('Experimentar', { onclick() {
        if (item.gesto && conferir(LISTA, [{ ...item, visivel: true }]).erros) anunciar('Faltam textos: escreva todos antes de experimentar.');
        else experimentar(rascunho, item);
      } })];
    },
    marcas(item, i) {
      const { slug } = item, gesto = GESTOS[gestoDe(item)].nome;
      if (!rascunho.publicado(LISTA).some((p) => p.slug === slug)) return [gesto, 'novo'];
      const n = SLUGS.includes(slug) ? secaoDe(slug).campos.filter((c) => chavesDe(c).some(rascunho.mudou)).length : LISTAS[LISTA].escritos.filter((c) => textoMudou(textoDoItem(rascunho, i, c))).length;
      return [gesto, ...(n ? [mudancasNoTexto(n)] : [])];
    },
  }, tela);
  return {
    elemento: el('div', { class: 'secao' }, ligados, pedido, fichas.elemento),
    atualizar() { atualizarLigados(); fichas.atualizar(); },
    focar: fichas.focar,
  };
}
