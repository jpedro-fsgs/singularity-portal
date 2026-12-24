// O que está traduzido e o que falta. O português manda: quando ele muda, os outros idiomas precisam acompanhar.
import { CHAVES, DO_PROJETO, GRUPOS, igual, lerCampo, nomeDoCampo, TEXTOS } from '../app/catalogo.js';
import { IDIOMAS } from '../app/i18n.js';
import { NOMES } from './pecas.js';

export const [PT, ...OUTROS] = IDIOMAS;
const listar = new Intl.ListFormat('pt-BR');
export const verIdiomas = (idiomas) => listar.format(idiomas.map((i) => NOMES[i]));
const vazio = (v) => ![v].flat().some((t) => t?.trim());

// ── cada texto, com o jeito de ler e de escrever no rascunho ─────────────
// `noAr` de um projeto novo é undefined. As notas dizem o que a IA escreveu, e a partir de que português (ver rascunho.js).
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
const verVizinhos = (campos, ler) => campos.map((c) => ({ nome: c.rotulo, texto: [ler(c)].flat().join(' | ') })).filter((v) => v.texto.trim());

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
/** `i`: o lugar do projeto na lista agora. Ele pode mudar, então quem espera uma resposta procura de novo (ver achar). */
export function textoDoProjeto(rascunho, i, campo) {
  const projeto = rascunho.valor('projetos')[i], { slug } = projeto, publicado = rascunho.publicado('projetos').find((p) => p.slug === slug);
  const limpo = (v) => lerCampo(campo, v).valor ?? v; // com um projeto pela metade, o rascunho guarda a lista toda como foi digitada
  return completar(rascunho, {
    campo, i, projeto: slug, id: `projetos.${slug || i}.${campo.nome}`, nome: `${projeto.titulo.pt.trim() || `Projeto ${i + 1}`}: ${campo.rotulo}`,
    agora: (idioma) => limpo(rascunho.valor('projetos')[i][campo.nome][idioma]),
    noAr: (idioma) => publicado?.[campo.nome][idioma],
    escrever(idioma, valor) {
      const lista = structuredClone(rascunho.valor('projetos'));
      lista[i][campo.nome][idioma] = valor;
      rascunho.escrever('projetos', lista);
    },
    vizinhos: () => verVizinhos(DO_PROJETO.filter((c) => c !== campo), (c) => projeto[c.nome].pt),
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
  return [...campos].flatMap((campo) => (campo.tipo === 'projetos' ? rascunho.valor('projetos').flatMap((_, i) => DO_PROJETO.map((c) => textoDoProjeto(rascunho, i, c)))
    : campo.traduz ? [textoDaPagina(rascunho, campo)] : []));
}
export const pendentes = (rascunho) => mexidos(rascunho).map((texto) => ({ texto, para: semTraducao(texto) })).filter(({ para }) => para.length);

/** O mesmo texto no rascunho de agora. undefined se o projeto saiu da lista. */
export function achar(rascunho, { campo, projeto, i }) {
  if (projeto === undefined) return textoDaPagina(rascunho, campo);
  const lista = rascunho.valor('projetos'), onde = lista[i]?.slug === projeto ? i : lista.findIndex((p) => p.slug === projeto); // sem nome ainda, dois podem ter a mesma pasta: vazia
  return onde < 0 ? undefined : textoDoProjeto(rascunho, onde, campo);
}
