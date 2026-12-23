// A conta da avaliação: pergunta tudo, confere o que mudou e separa mudança de acaso. Não sabe de rede nem de arquivos.

export const VEZES = 5; // quantas vezes cada pedido é feito ao gravar a referência

/** Como cada pedido aparece na referência. O idioma entra porque "manga" muda de sentido com ele. */
export const nome = ({ texto, idioma }) => `${texto} (${idioma})`;

/**
 * @param {object} o
 * @param {Record<string, [string, string, { espera: string, acertou: (r: object) => boolean }][]>} o.pedidos
 * @param {Record<string, Record<string, number>> | null} o.acertavam quantas de VEZES cada um acertava, por grupo;
 *   quem não aparece acertava sempre. null: pergunta tudo VEZES vezes, para gravar
 * @param {(texto: string, idioma: string) => Promise<object>} o.perguntar
 */
export async function avaliar({ pedidos, acertavam, perguntar, simultaneos = 8 }) {
  const itens = Object.entries(pedidos).flatMap(([grupo, lista]) => lista.map(([texto, idioma, { espera, acertou }]) => (
    { grupo, texto, idioma, espera, acertou, respostas: [], acertos: 0, antes: acertavam?.[grupo]?.[nome({ texto, idioma })] ?? VEZES })));

  async function rodada(lista) {
    const fila = [...lista];
    await Promise.all(Array.from({ length: simultaneos }, async () => {
      try {
        for (let item; (item = fila.shift());) {
          const r = await perguntar(item.texto, item.idioma);
          item.respostas.push(r);
          if (item.acertou(r)) item.acertos++;
        }
      } catch (e) { fila.length = 0; throw e; } // parou: ninguém pega mais um pedido pago
    }));
  }

  if (!acertavam) {
    for (let i = 0; i < VEZES; i++) await rodada(itens);
    return { itens, piorou: [], oscilou: [], melhorou: [] };
  }
  // O LLM varia de uma chamada para outra: só é mudança o que se repete três vezes seguidas.
  await rodada(itens);
  const erraram = itens.filter((i) => i.antes === VEZES && !i.acertos), acertaram = itens.filter((i) => i.antes === 0 && i.acertos);
  for (let i = 0; i < 2; i++) await rodada([...erraram, ...acertaram]);
  return { itens, piorou: erraram.filter((i) => !i.acertos), oscilou: erraram.filter((i) => i.acertos), melhorou: acertaram.filter((i) => i.acertos === 3) };
}

/** Repete a chamada que falhou por lotação, queda ou rede. Erro de chave, modelo ou endereço não melhora repetindo. */
export async function insistir(chamar, pausas = [4000, 8000, 12_000]) {
  for (const pausa of [...pausas, null]) {
    try { return await chamar(); } catch (e) {
      const passageiro = e.name === 'ErroLLM' && (e.status === 429 || e.status < 400 || e.status >= 500);
      if (!passageiro || pausa === null) throw e;
      await new Promise((f) => setTimeout(f, pausa));
    }
  }
}
