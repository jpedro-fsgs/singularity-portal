// As seções do aviso de privacidade, na ordem da página. As que vêm do código têm campos da página dentro; as do dono, um título e o texto.
import { chavesDe, GRUPOS, igual, LISTAS } from '../app/catalogo.js';
import { PARTES } from '../app/conteudo.js';
import { IDIOMAS } from '../app/i18n.js';
import { criarFichas } from './fichas.js';
import { mudancasNoTexto } from './pecas.js';
import { textoDoItem } from './traducao.js';

const LISTA = 'privacidade.partes';

/** `criarSecao(secao, titulo)`: monta os campos de uma seção do catálogo (ver pagina.js). */
export function criarPartes({ criarSecao, ...tela }) {
  const { rascunho } = tela, doCatalogo = GRUPOS.find((g) => g.id === 'privacidade').secoes;
  const camposDe = (slug) => doCatalogo.filter((s) => s.parte === slug).flatMap((s) => s.campos);
  const mudou = (texto) => IDIOMAS.some((idioma) => !igual(texto.agora(idioma), texto.noAr(idioma)));
  return criarFichas(LISTA, {
    incluir: 'Nova seção', remover: 'Remover seção', semNome: 'Seção sem título', escondido: 'escondida',
    novo: () => ({ slug: Date.now().toString(36), visivel: true }), // só para achar a seção de novo: ninguém vê
    fixas: new Map(PARTES.map((slug) => [slug, {
      corpo: doCatalogo.filter((s) => s.parte === slug).map((s, i) => criarSecao(i ? s : { ...s, titulo: '' }, 'h4')), // a ficha já diz o nome da primeira
      nome: () => rascunho.valor(`privacidade.${slug}.titulo.pt`),
      chaves: camposDe(slug).flatMap(chavesDe),
    }])),
    marcas({ slug }, i) {
      if (!rascunho.publicado(LISTA).some((p) => p.slug === slug)) return ['nova'];
      const n = PARTES.includes(slug) ? camposDe(slug).filter((c) => chavesDe(c).some(rascunho.mudou)).length : LISTAS[LISTA].escritos.filter((c) => mudou(textoDoItem(rascunho, i, c))).length;
      return n ? [mudancasNoTexto(n)] : [];
    },
  }, tela);
}
