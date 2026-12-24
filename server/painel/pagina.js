// O que o dono publica na página: textos, projetos e contatos. O código tem os originais; o banco, só o que mudou.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { igual, juntar, limpar } from '../../src/app/catalogo.js';

const escapar = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// O que buscadores e redes sociais leem no HTML, sem rodar o site
const NO_HTML = {
  'pagina.titulo': /(?<=<title>)[^<]*(?=<\/title>)/,
  'descricaoPagina.pt': /(?<=<meta name="description" content=")[^"]*/,
  'pagina.previaTitulo': /(?<=<meta property="og:title" content=")[^"]*/,
  'pagina.previaDescricao': /(?<=<meta property="og:description" content=")[^"]*/,
};

/** O HTML com o que mudou: no cabeçalho, para os robôs, e num <meta>, para o site mostrar desde a primeira pintura. */
export function vestir(html, mudancas) {
  if (!Object.keys(mudancas).length) return html;
  let vestido = html;
  for (const [chave, lugar] of Object.entries(NO_HTML)) if (chave in mudancas) vestido = vestido.replace(lugar, () => escapar(mudancas[chave]));
  return vestido.replace('</head>', () => `<meta name="sp:mudancas" content="${escapar(JSON.stringify(mudancas))}">\n</head>`);
}

export function criarPagina({ banco, agora = Date.now }) {
  let lida = null, pronta = null; // a versão no ar, e o HTML vestido com ela

  /** O que está no ar: { versao, mudancas, criadaEm }. A versão 0 é a do código. */
  function noAr() {
    if (!lida) {
      const [ultima] = banco.paginas(1);
      lida = { versao: 0, criadaEm: null, ...ultima, mudancas: limpar(ultima?.mudancas ?? {}) };
    }
    return lida;
  }

  /** O que o visitante pode ver. Um projeto escondido não vai nem no código da página. */
  function publicas() {
    const { projetos, ...resto } = noAr().mudancas;
    return projetos ? { ...resto, projetos: projetos.filter((p) => p.visivel) } : resto;
  }

  return {
    noAr,
    publicas,

    /** O index.html montado, com a versão no ar. */
    html(arquivo) {
      const chave = `${statSync(arquivo).mtimeMs} ${noAr().versao}`; // montar o site de novo com o servidor no ar também vale
      if (pronta?.chave !== chave) {
        const corpo = vestir(readFileSync(arquivo, 'utf8'), publicas());
        pronta = { chave, corpo, etag: `W/"${createHash('sha1').update(corpo).digest('base64url')}"` };
      }
      return pronta;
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
