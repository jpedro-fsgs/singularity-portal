// O que o dono publica na página: textos, projetos e contatos. O código tem os originais; o banco, só o que mudou.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { igual, juntar, limpar } from '../../src/app/catalogo.js';
import { preencher } from '../html.js';

export function criarPagina({ banco, agora = Date.now }) {
  let lida = null;           // a versão no ar
  const prontas = new Map(); // página, em cada idioma → o HTML preenchido com ela

  /** O que está no ar: { versao, mudancas, criadaEm }. A versão 0 é a do código. */
  function noAr() {
    if (!lida) {
      const [ultima] = banco.paginas(1);
      lida = { versao: 0, criadaEm: null, ...ultima, mudancas: limpar(ultima?.mudancas ?? {}) };
    }
    return lida;
  }

  /** O que o visitante pode ver. Um projeto, uma seção ou um CAPTCHA que o dono criou e escondeu não vai nem no código da página. */
  function publicas() {
    const { projetos, 'privacidade.partes': partes, captchas, ...resto } = noAr().mudancas;
    return {
      ...resto,
      ...(projetos && { projetos: projetos.filter((p) => p.visivel) }),
      ...(partes && { 'privacidade.partes': partes.filter((p) => p.visivel || !p.titulo) }), // das que vêm do código, a página precisa saber que não é para mostrar
      ...(captchas && { captchas: captchas.filter((c) => c.visivel || !c.titulo) }),
    };
  }

  return {
    noAr,
    publicas,

    /** Uma das páginas montadas, com a versão no ar. `como`: { idioma, prefixo, fatos } (ver server/html.js). */
    html(arquivo, como) {
      const qual = `${arquivo} ${como.idioma} ${como.prefixo}`; // poucas: duas páginas, quatro idiomas, na raiz ou no endereço deles
      const chave = `${statSync(arquivo).mtimeMs} ${noAr().versao} ${JSON.stringify(como.fatos)}`; // montar o site de novo com o servidor no ar também vale
      if (prontas.get(qual)?.chave !== chave) {
        const corpo = preencher(readFileSync(arquivo, 'utf8'), { ...como, mudancas: publicas() });
        prontas.set(qual, { chave, corpo, etag: `W/"${createHash('sha1').update(corpo).digest('base64url')}"` });
      }
      return prontas.get(qual);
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
