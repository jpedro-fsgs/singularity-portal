// O que está traduzido e o que falta. O português manda: quando ele muda, os outros idiomas precisam acompanhar.
import { CHAVES, GRUPOS, igual, lerCampo, LISTAS, nomeDoCampo, TEXTOS } from '../app/catalogo.js';
import { IDIOMAS } from '../app/i18n.js';
import { NOMES } from './pecas.js';

export const [PT, ...OUTROS] = IDIOMAS;
const listar = new Intl.ListFormat('pt-BR');
export const verIdiomas = (idiomas) => listar.format(idiomas.map((i) => NOMES[i]));
const vazio = (v) => ![v].flat().some((t) => t?.trim());

// ── cada texto, com o jeito de ler e de escrever no rascunho ─────────────
// `noAr` de um item novo é undefined. As notas dizem o que a IA escreveu, e a partir de que português (ver rascunho.js).
function completar(rascunho, texto) {
  const nota = (idioma) => rascunho.nota(`${texto.id}.${idioma}`);
  /** O que está no idioma saiu da IA, e ninguém mexeu depois. */
  const daIA = (idioma) => igual(nota(idioma)?.feito, texto.agora(idioma));
  const deAgora = (idioma) => igual(nota(idioma)?.de, texto.agora(PT));
  return {
    ...texto, daIA,
    emDia: (idioma) => daIA(idioma) && deAgora(idioma),
    velha: (idioma) => daIA(idioma) && !deAgora(idioma),
    traduzir(idioma, valor) { // o rascunho guarda limpo, e a nota precisa ser igual
      const de = texto.agora(PT);
      texto.escrever(idioma, valor);
      rascunho.anotar(`${texto.id}.${idioma}`, { de, feito: texto.agora(idioma) });
    },
  };
}
const VIZINHO = 2000; // letras: do texto ao lado basta o começo, e o servidor recusa o que passa de 4000
const cortar = (t) => (t.length > VIZINHO ? `${t.slice(0, VIZINHO)}…` : t);
const verVizinhos = (campos, ler) => campos.map((c) => ({ nome: c.rotulo, texto: cortar([ler(c)].flat().join(' | ')) })).filter((v) => v.texto.trim());

export function textoDaPagina(rascunho, campo) {
  const chave = (idioma, { id, traduz } = campo) => (traduz ? `${id}.${idioma}` : id), secao = GRUPOS.flatMap((g) => g.secoes).find((s) => s.campos.includes(campo));
  return completar(rascunho, {
    campo, id: campo.id, nome: nomeDoCampo(campo),
    agora: (idioma) => rascunho.valor(chave(idioma)),
    noAr: (idioma) => rascunho.publicado(chave(idioma)),
    escrever: (idioma, valor) => rascunho.escrever(chave(idioma), valor),
    vizinhos: () => verVizinhos(secao.campos.filter((c) => c !== campo && TEXTOS.has(c.id)), (c) => rascunho.valor(chave(PT, c))),
  });
}
/** Como chamar um item de uma das LISTAS. `i`: o lugar dele, para quem ainda não tem título. */
export const nomeDoItem = (chave, { titulo }, i) => titulo.pt.trim() || `${LISTAS[chave].um} ${Number(i) + 1}`;
/** Um texto de um item. `i`: o lugar dele na lista agora. Pode mudar, então quem espera uma resposta procura de novo (ver achar). */
export function textoDoItem(rascunho, i, campo) {
  const { em, nome } = campo, item = rascunho.valor(em)[i], { slug } = item, publicado = rascunho.publicado(em).find((p) => p.slug === slug);
  const limpo = (v) => lerCampo(campo, v).valor ?? v; // com um item pela metade, o rascunho guarda a lista toda como foi digitada
  return completar(rascunho, {
    campo, i, item: slug, id: `${em}.${slug || i}.${nome}`, nome: `${nomeDoItem(em, item, i)}: ${campo.rotulo}`,
    agora: (idioma) => limpo(rascunho.valor(em)[i][nome][idioma]),
    noAr: (idioma) => publicado?.[nome][idioma],
    escrever(idioma, valor) {
      const lista = structuredClone(rascunho.valor(em));
      lista[i][nome][idioma] = valor;
      rascunho.escrever(em, lista);
    },
    vizinhos: () => verVizinhos(LISTAS[em].escritos.filter((c) => c !== campo), (c) => item[c.nome].pt),
  });
}

// ── o que falta ──────────────────────────────────────────────────────────
/**
 * Os idiomas vazios, os que ficaram para trás quando o português mudou e os que a IA traduziu de um português que já é outro.
 * Um português que ainda não dá para publicar não se traduz.
 */
export function semTraducao(texto) {
  if (!texto.campo.traduz || lerCampo(texto.campo, texto.agora(PT)).erros) return [];
  const mudou = !igual(texto.agora(PT), texto.noAr(PT));
  return OUTROS.filter((i) => vazio(texto.agora(i)) || texto.velha(i) || (mudou && !texto.emDia(i) && igual(texto.agora(i), texto.noAr(i))));
}
export function porQueFalta(texto, falta) {
  if (falta.some(texto.velha)) return 'O português mudou depois da tradução.';
  if (falta.every((i) => vazio(texto.agora(i)))) return `Falta em ${verIdiomas(falta)}.`;
  return `Mudou só em ${verIdiomas(IDIOMAS.filter((i) => !falta.includes(i)))}.`;
}

/** Embaixo do campo, enquanto ninguém mexer no que a IA escreveu. */
export const avisoDaIA = (texto, idioma) => (!texto.daIA(idioma) ? '' : idioma === 'zh-Hans' ? 'Da IA. Peça a quem fala chinês para ler.' : 'Da IA. Confira.');

/** Os textos em que o rascunho mexe. Fora dele, nada fica sem tradução. */
function mexidos(rascunho) {
  const campos = new Set(rascunho.mudadas().map((chave) => CHAVES.get(chave).campo));
  const dosItens = ({ id }) => rascunho.valor(id).flatMap(({ titulo }, i) => (titulo ? LISTAS[id].escritos.map((c) => textoDoItem(rascunho, i, c)) : [])); // uma seção do código não tem textos na lista
  return [...campos].flatMap((campo) => (campo.id in LISTAS ? dosItens(campo) : campo.traduz ? [textoDaPagina(rascunho, campo)] : []));
}
export const pendentes = (rascunho) => mexidos(rascunho).map((texto) => ({ texto, para: semTraducao(texto) })).filter(({ para }) => para.length);

/** O mesmo texto no rascunho de agora. undefined se o item saiu da lista. */
export function achar(rascunho, { campo, item, i }) {
  if (!campo.em) return textoDaPagina(rascunho, campo);
  const lista = rascunho.valor(campo.em), onde = lista[i]?.slug === item ? i : lista.findIndex((p) => p.slug === item); // sem nome ainda, dois projetos podem ter a mesma pasta: vazia
  return onde < 0 ? undefined : textoDoItem(rascunho, onde, campo);
}
