// As mudanças que o dono ainda não publicou, por cima do que está no ar. Ficam no navegador: fechar a aba
// não perde nada, e a prévia (/?previa) lê do mesmo lugar.
import { CHAVES, conferir, igual, original } from '../app/catalogo.js';
import { RASCUNHO } from '../app/conteudo.js';

const em = (mudancas, chave) => mudancas[chave] ?? original(chave);

/** @param {Storage} guarda o localStorage */
export function criarRascunho(guarda) {
  let noAr = { versao: 0, mudancas: {} };
  let mudancas = {};          // chave → valor. null é voltar ao original
  let disputadas = new Set(); // mudaram aqui e também numa versão que outra aba publicou. Também ficam guardadas, até resolver
  let notas = {};             // o que a IA traduziu: "tagline.en" → { de: o português, feito: a tradução } (ver traducao.js)

  const publicado = (chave) => em(noAr.mudancas, chave);
  const valor = (chave) => (chave in mudancas ? em(mudancas, chave) : publicado(chave));

  function guardar() {
    if (Object.keys(mudancas).length) guarda.setItem(RASCUNHO, JSON.stringify({ base: noAr.versao, mudancas, disputadas: [...disputadas], notas }));
    else guarda.removeItem(RASCUNHO); // as notas ficam na memória: descartar tem volta
  }
  function ler() {
    try { return JSON.parse(guarda.getItem(RASCUNHO)) ?? {}; } catch { return {}; }
  }
  /** O que já dá para publicar entra limpo; o que ainda tem erro, como foi digitado. */
  function por(chave, bruto) {
    const limpo = conferir(chave, bruto).valor ?? bruto;
    if (igual(limpo, publicado(chave))) { delete mudancas[chave]; disputadas.delete(chave); }
    else mudancas[chave] = igual(limpo, original(chave)) ? null : limpo;
  }
  function refazer(novas) {
    mudancas = {}; disputadas = new Set();
    for (const [chave, v] of Object.entries(novas)) if (CHAVES.has(chave)) por(chave, v ?? original(chave)); // uma versão nova do código pode ter tirado o campo
  }
  /** Troca o rascunho inteiro e devolve o que havia nele, para dar para voltar atrás. */
  function trocar(novas) { const antes = mudancas; refazer(novas); guardar(); return antes; }

  return {
    valor, publicado, trocar,
    mudou: (chave) => chave in mudancas,
    disputada: (chave) => disputadas.has(chave),
    mudadas: () => Object.keys(mudancas),
    /** chave → { lugar: mensagem } do que não pode ser publicado assim. */
    erros: () => Object.fromEntries(Object.keys(mudancas).map((chave) => [chave, conferir(chave, valor(chave)).erros]).filter(([, erros]) => erros)),
    paraEnviar: () => ({ base: noAr.versao, mudancas }),

    escrever(chave, bruto) { por(chave, bruto); guardar(); },
    nota: (id) => notas[id],
    anotar(id, nota) { notas[id] = nota; guardar(); },
    desfazer(chaves) { chaves.forEach((chave) => por(chave, publicado(chave))); guardar(); },
    voltarAoOriginal(chaves) { chaves.forEach((chave) => por(chave, original(chave))); guardar(); },
    /** Uma versão antiga inteira, como rascunho. Devolve o que havia nele. */
    trazer(versao) {
      const chaves = new Set([...Object.keys(noAr.mudancas), ...Object.keys(versao)]);
      return trocar(Object.fromEntries([...chaves].map((chave) => [chave, em(versao, chave)])));
    },

    /**
     * Chegou do servidor o que está no ar; o rascunho deste navegador fica por cima. Se outra aba publicou depois que ele
     * começou, o que mudou nos dois lugares fica marcado. `minha`: a versão nova saiu deste rascunho, não há o que disputar.
     */
    acertar({ versao, mudancas: novas, versoes }, { minha = false } = {}) {
      const guardado = ler(), base = minha ? versao : guardado.base ?? versao, jaDisputadas = minha ? [] : guardado.disputadas ?? [];
      const antes = base === versao ? novas : base === 0 ? {} : versoes.find((v) => v.versao === base)?.mudancas;
      noAr = { versao, mudancas: novas };
      notas = minha ? {} : guardado.notas ?? {}; // publicado, foi conferido
      refazer(guardado.mudancas ?? {});
      disputadas = new Set(Object.keys(mudancas).filter((chave) => jaDisputadas.includes(chave) || !antes || !igual(em(antes, chave), publicado(chave))));
      guardar(); // uma vez só, no fim: gravar um meio-termo acordaria a outra aba, que acordaria esta, sem parar
    },
  };
}
