// O que o dono publica na página: textos, projetos e contatos. O código tem os originais; o banco, só o que mudou.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import { igual, juntar, limpar } from '../../src/app/catalogo.js';

const escapar = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// O que buscadores e redes sociais leem no HTML de cada página, sem rodar o site
const DESCRICAO = /(?<=<meta name="description" content=")[^"]*/;
const NO_HTML = {
  'index.html': {
    'pagina.titulo': /(?<=<title>)[^<]*(?=<\/title>)/,
    'descricaoPagina.pt': DESCRICAO,
    'pagina.previaTitulo': /(?<=<meta property="og:title" content=")[^"]*/,
    'pagina.previaDescricao': /(?<=<meta property="og:description" content=")[^"]*/,
  },
  'privacidade.html': {
    'privacidade.titulo.pt': /(?<=<title>)[^<]*(?= · [^·<]*<\/title>)/, // antes da assinatura
    'privacidade.abertura.pt': DESCRICAO,
  },
};

/** O HTML com o que mudou: no cabeçalho, para os robôs, e num <meta>, para o site mostrar desde a primeira pintura. */
function vestir(html, mudancas, lugares) {
  if (!Object.keys(mudancas).length) return html;
  let vestido = html;
  for (const [chave, lugar] of Object.entries(lugares)) if (chave in mudancas) vestido = vestido.replace(lugar, () => escapar(mudancas[chave]));
  return vestido.replace('</head>', () => `<meta name="sp:mudancas" content="${escapar(JSON.stringify(mudancas))}">\n</head>`);
}

export function criarPagina({ banco, agora = Date.now }) {
  let lida = null;           // a versão no ar
  const prontas = new Map(); // arquivo → o HTML vestido com ela

  /** O que está no ar: { versao, mudancas, criadaEm }. A versão 0 é a do código. */
  function noAr() {
    if (!lida) {
      const [ultima] = banco.paginas(1);
      lida = { versao: 0, criadaEm: null, ...ultima, mudancas: limpar(ultima?.mudancas ?? {}) };
    }
    return lida;
  }

  /** O que o visitante pode ver. Um projeto ou uma seção que o dono criou e escondeu não vai nem no código da página. */
  function publicas() {
    const { projetos, 'privacidade.partes': partes, ...resto } = noAr().mudancas;
    return {
      ...resto,
      ...(projetos && { projetos: projetos.filter((p) => p.visivel) }),
      ...(partes && { 'privacidade.partes': partes.filter((p) => p.visivel || !p.titulo) }), // das que vêm do código, a página precisa saber que não é para mostrar
    };
  }

  return {
    noAr,
    publicas,

    /** Uma das páginas montadas, com a versão no ar. */
    html(arquivo) {
      const chave = `${statSync(arquivo).mtimeMs} ${noAr().versao}`; // montar o site de novo com o servidor no ar também vale
      if (prontas.get(arquivo)?.chave !== chave) {
        const corpo = vestir(readFileSync(arquivo, 'utf8'), publicas(), NO_HTML[basename(arquivo)]);
        prontas.set(arquivo, { chave, corpo, etag: `W/"${createHash('sha1').update(corpo).digest('base64url')}"` });
      }
      return prontas.get(arquivo);
    },

    versoes: () => banco.paginas().map((p) => ({ ...p, mudancas: limpar(p.mudancas) })),

    /**
     * Põe as mudanças no ar. `base` é a versão que a pessoa estava vendo: se outra aba publicou depois,
     * nada é gravado, para uma não apagar o que a outra fez sem ninguém notar.
     */
    publicar({ base, mudancas }) {
      const atual = noAr();
      if (base !== atual.versao) return { conflito: true };
      const { junto, erros } = juntar(atual.mudancas, mudancas);
      if (erros) return { erros };
      const mudou = Object.keys({ ...atual.mudancas, ...junto }).some((chave) => !igual(atual.mudancas[chave], junto[chave]));
      if (mudou) { banco.publicar(junto, agora()); lida = null; }
      return { versao: noAr().versao };
    },
  };
}
