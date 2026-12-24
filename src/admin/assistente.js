// A ajuda da IA com os textos: traduzir o português e sugerir o que escrever. O que ela escreve entra no rascunho, e dá para voltar atrás.
import { igual, lerCampo } from '../app/catalogo.js';
import { el } from '../app/dom.js';
import { doLlm, explicar, pedir } from './api.js';
import { anunciar, campoDeTexto, custo, discreto, ocupar, secundario } from './pecas.js';
import { achar, OUTROS, pendentes, PT, semTraducao, verIdiomas } from './traducao.js';

const PRAZO = 100_000; // o servidor responde em até 85 s
const POR_PEDIDO = { textos: 8, letras: 2000 }; // de pouco em pouco: a resposta vem logo, e o andamento aparece
const valorDe = (campo, linhas) => (campo.itens ? linhas : linhas[0]);
const letras = ({ texto }) => [texto.agora(PT)].flat().join('').length;

/**
 * `atualizar` redesenha a tela, e `mudou` também apaga o recado que estava nela; `dizer(texto, …acoes)` escreve na faixa de publicar;
 * `levarA(texto, idioma)` faz o atalho para um campo.
 */
export function criarAssistente({ rascunho, atualizar, mudou, dizer, levarA }) {
  let saiu = false;            // a pessoa foi para outra tela: o que ainda chegar não pode escrever por cima do rascunho que ela abrir de novo
  const emCurso = new Set();   // ids dos textos que a IA está traduzindo

  const paraOServidor = (texto, vizinhos) => ({ campo: texto.campo.id, projeto: texto.projeto, linhas: [texto.agora(PT)].flat(), vizinhos: texto.vizinhos().slice(0, vizinhos) });

  /**
   * Traduz e escreve no rascunho. `alvos`: [{ texto, para }]. Quem mexeu num texto enquanto a IA respondia fica com o que escreveu.
   * Devolve { escritos, usd, falha }; `escritos` é o que voltarAtras precisa.
   */
  async function traduzir(alvos, andou = () => {}) {
    const fila = [...alvos], escritos = [];
    let usd = 0, falha = null;
    alvos.forEach(({ texto }) => emCurso.add(texto.id));
    atualizar();
    while (fila.length && !falha && !saiu) {
      const lote = [fila.shift()];
      while (fila.length && lote.length < POR_PEDIDO.textos && [...lote, fila[0]].reduce((n, a) => n + letras(a), 0) <= POR_PEDIDO.letras) lote.push(fila.shift());
      const enviados = lote.map(({ texto, para }) => ({ texto: achar(rascunho, texto), para })).filter(({ texto }) => texto) // um projeto pode ter saído da lista
        .map(({ texto, para }) => ({ texto, para, pt: texto.agora(PT), antes: Object.fromEntries(para.map((i) => [i, texto.agora(i)])) }));
      try {
        const r = await pedir('POST', '/textos/traduzir', { textos: enviados.map(({ texto, para }) => ({ ...paraOServidor(texto, 2), para })) }, PRAZO);
        if (saiu) break;
        usd += r.custo; falha = r.falha;
        for (const { n, idioma, linhas } of r.textos) {
          const { texto: de, pt, antes } = enviados[n], texto = achar(rascunho, de);
          if (!texto || !igual(texto.agora(PT), pt) || !igual(texto.agora(idioma), antes[idioma])) continue;
          texto.traduzir(idioma, valorDe(texto.campo, linhas));
          escritos.push({ texto, idioma, antes: antes[idioma], feito: texto.agora(idioma) });
        }
      } catch (e) { falha = e.corpo ?? {}; falha.dita = e.message; }
      lote.forEach(({ texto }) => emCurso.delete(texto.id));
      if (!saiu) { mudou(); andou(alvos.length - fila.length); }
    }
    alvos.forEach(({ texto }) => emCurso.delete(texto.id));
    if (!saiu) atualizar();
    return { escritos, usd, falha };
  }

  /** Devolve cada texto ao que era. O que a pessoa mudou depois da IA fica. */
  function voltarAtras(escritos) {
    for (const { texto: de, idioma, antes, feito } of escritos) {
      const texto = achar(rascunho, de);
      if (texto && igual(texto.agora(idioma), feito)) texto.escrever(idioma, antes);
    }
  }
  const botaoDesfazer = (escritos) => discreto('Desfazer', { onclick() { voltarAtras(escritos); mudou(); dizer('Desfeito.'); } });
  const verLlm = () => discreto('Ver o LLM →', { href: '#/llm' });

  /** Conta o que aconteceu. `feito`: o que dizer se deu certo. Devolve os botões que pôs ao lado. */
  function relatar({ escritos, usd, falha }, feito) {
    if (saiu) return [];
    const longo = escritos.find(({ texto, idioma }) => lerCampo(texto.campo, texto.agora(idioma)).erros);
    const acoes = [...(longo ? [levarA(longo.texto, longo.idioma)] : []), ...(escritos.length ? [botaoDesfazer(escritos)] : []), ...(doLlm(falha ?? {}) ? [verLlm()] : [])];
    dizer([
      escritos.length && `${feito}${usd > 0 ? `, por ${custo(usd)}` : ''}.`, falha && (falha.dita ?? explicar(falha)),
      escritos.length ? (longo ? 'Um deles passou do tamanho:' : 'Confira antes de publicar.') : !falha && 'O texto mudou enquanto a IA traduzia, e nada foi escrito. Traduza de novo.',
    ].filter(Boolean).join(' '), ...acoes);
    return acoes;
  }
  /** Quando o botão clicado sai da tela, o foco vai para o que o substitui. */
  const passarFoco = (botao, focar) => { if ([botao, document.body].includes(document.activeElement)) focar(); };

  // ── na faixa de publicar: tudo de uma vez ──
  const quantos = el('span'), tudo = discreto('Traduzir', { onclick: traduzirTudo });
  const faixa = el('div', { class: 'publicacao__recado alv-ui-body-s', hidden: true }, quantos, tudo);
  const aFazer = () => pendentes(rascunho).filter(({ texto }) => !emCurso.has(texto.id));
  async function traduzirTudo() {
    const alvos = aFazer();
    const r = await ocupar(tudo, () => traduzir(alvos, (n) => { tudo.textContent = `Traduzindo… ${n} de ${alvos.length}`; }), 'Traduzindo…');
    if (!r) return;
    const feitos = new Set(r.escritos.map(({ texto }) => texto.id)).size, [primeira] = relatar(r, feitos === 1 ? '1 texto traduzido' : `${feitos} textos traduzidos`);
    if (faixa.hidden) passarFoco(tudo, () => primeira?.focus());
  }

  /**
   * As peças de um texto: o botão que traduz, o que abre as sugestões e o painel delas. `achar()` devolve o texto como está agora;
   * `focar(idioma)` leva ao campo.
   */
  function ajudar({ id, achar: atual, focar }) {
    const daVez = discreto('', { async onclick() {
      const texto = atual(), para = semTraducao(texto);
      if (emCurso.has(texto.id) || !para.length) return;
      const r = await traduzir([{ texto, para }]);
      if (saiu) return;
      if (daVez.hidden) passarFoco(daVez, () => focar(para[0]));
      relatar(r, `${texto.campo.rotulo}: traduzido para ${verIdiomas(r.escritos.map((e) => e.idioma))}`);
    } });

    const pedido = campoDeTexto({ id: `pedido-${id}`, rotulo: 'O que você quer?', maxlength: '300', oninput: () => pedido.errar('') });
    const enviar = secundario('Sugerir textos', { type: 'submit' }), lista = el('ul', { class: 'sugestoes__lista' }), erro = el('p', { class: 'recado recado--erro', hidden: true });
    const painel = el('form', { class: 'sugestoes', id: `sugestoes-${id}`, hidden: true, novalidate: true, async onsubmit(ev) {
      ev.preventDefault();
      const texto = atual(), linhas = [texto.agora(PT)].flat().filter((l) => l.trim());
      if (!linhas.length && !pedido.entrada.value.trim()) { pedido.errar('O texto está vazio: diga do que ele precisa falar.'); pedido.entrada.focus(); return; }
      erro.hidden = true;
      try {
        const r = await ocupar(enviar, () => pedir('POST', '/textos/sugerir', { ...paraOServidor(texto, 12), projeto: undefined, linhas, pedido: pedido.entrada.value }, PRAZO), 'Pensando…');
        if (!r) return;
        lista.replaceChildren(...r.opcoes.map((opcao, i) => criarOpcao(texto.campo, opcao, i)));
        lista.scrollIntoView({ block: 'nearest' }); // a faixa de publicar pode estar por cima
        anunciar(r.opcoes.length === 1 ? '1 sugestão.' : `${r.opcoes.length} sugestões.`);
      } catch (e) {
        erro.replaceChildren(e.message, ...(doLlm(e.corpo) ? [verLlm()] : []));
        erro.hidden = false;
        anunciar(e.message);
      }
    }, onkeydown(ev) { if (ev.key === 'Escape') { abrir(false); sugerir.focus(); } } },
    pedido.elemento, el('div', { class: 'acoes-em-linha' }, enviar, discreto('Fechar', { onclick() { abrir(false); sugerir.focus(); } })), erro, lista);
    const sugerir = discreto('Sugerir', { class: 'alv-btn alv-btn--texto campo__sugerir', 'aria-controls': painel.id, 'aria-expanded': 'false', onclick() { abrir(painel.hidden); if (!painel.hidden) pedido.entrada.focus(); } });
    function abrir(aberto) { painel.hidden = !aberto; sugerir.setAttribute('aria-expanded', String(aberto)); }

    function criarOpcao(campo, linhas, i) {
      const ditas = campo.tipo === 'etiquetas' ? [linhas.join(', ')] : linhas, texto = el('div', { class: 'sugestao__texto', id: `sugestao-${id}-${i}` }, ...ditas.map((t) => el('p', { text: t })));
      return el('li', { class: 'sugestao' }, texto, secundario(campo.traduz ? 'Usar e traduzir' : 'Usar', { 'aria-describedby': texto.id, onclick: () => usar(linhas) }));
    }
    async function usar(linhas) {
      const texto = atual(), antes = texto.agora(PT);
      texto.escrever(PT, valorDe(texto.campo, linhas));
      const escolhido = { texto, idioma: PT, antes, feito: texto.agora(PT) };
      abrir(false); lista.replaceChildren(); pedido.escrever('');
      mudou();
      focar(PT);
      const pronta = `${texto.campo.rotulo}: a sugestão está no rascunho`;
      dizer(texto.campo.traduz ? `${pronta}. Traduzindo…` : `${pronta}.`, botaoDesfazer([escolhido]));
      if (!texto.campo.traduz) return;
      const r = await traduzir([{ texto, para: OUTROS }]);
      if (!igual(achar(rascunho, texto)?.agora(PT), escolhido.feito)) return; // já desfez, ou escreveu outra coisa
      relatar({ ...r, escritos: [escolhido, ...r.escritos] }, r.escritos.length === OUTROS.length ? `${pronta}, nos 4 idiomas` : pronta);
    }

    return {
      traduzir: daVez, sugerir, painel,
      atualizar() {
        const texto = atual(), falta = semTraducao(texto), andando = emCurso.has(texto.id);
        daVez.hidden = !falta.length && !andando;
        daVez.textContent = andando ? 'Traduzindo…' : `Traduzir para ${falta.length === OUTROS.length ? 'os outros idiomas' : verIdiomas(falta)}`;
        daVez.setAttribute('aria-label', `${daVez.textContent}: ${texto.nome}`);
        daVez.setAttribute('aria-busy', String(andando));
        sugerir.setAttribute('aria-label', `Sugerir: ${texto.nome}`);
        const vazio = ![texto.agora(PT)].flat().some((t) => t.trim());
        if (pedido.entrada.getAttribute('aria-invalid') !== 'true') pedido.ajudar(vazio ? 'Diga do que o texto precisa falar.' : 'Opcional. Por exemplo: mais curto, mais técnico, sem piada.');
      },
    };
  }

  return {
    ajudar, faixa,
    atualizar() {
      const n = aFazer().length, andando = tudo.getAttribute('aria-busy') === 'true';
      quantos.textContent = n === 1 ? '1 texto sem tradução.' : `${n} textos sem tradução.`;
      quantos.hidden = andando;
      faixa.hidden = !n && !andando;
    },
    sair() { saiu = true; },
  };
}
