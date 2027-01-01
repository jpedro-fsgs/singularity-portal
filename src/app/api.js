// Cliente da API, servida na mesma origem do site. Contrato no README.
const PRAZO_MS = { '/visita': 5000, '/privacidade': 10_000, '/universo': 10_000, '/normalizar': 30_000, '/gerar': 60_000, '/visita/objeto': 10_000 };

async function buscar(caminho, corpo, method = corpo ? 'POST' : 'GET') {
  const r = await fetch(`/api${caminho}`, {
    method, signal: AbortSignal.timeout?.(PRAZO_MS[caminho]),
    ...(corpo && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }),
  });
  if (!r.ok) throw new Error(`/api${caminho}: ${r.status}`);
  return r;
}
const pedir = async (...a) => (await buscar(...a)).json();

export const api = {
  /** { objetos, agora }: o que está em órbita e a hora do servidor (ms), ou null se ele não disse. A posição de cada um depende dela (ver cena.js). */
  async universo() {
    const inicio = performance.now(), r = await buscar('/universo'), objetos = await r.json(), hora = Number(r.headers.get('sp-agora'));
    return { objetos, agora: hora ? hora + (performance.now() - inicio) / 2 : null }; // a resposta levou mais ou menos metade desse tempo para chegar
  },
  /** { status, pedido?, rotulos?, objeto? }. Com status "ok", a geração já começou no servidor. */
  normalizar: (texto, idioma) => pedir('/normalizar', { texto, idioma }),
  /** Espera a geração de um pedido e devolve o objeto. */
  gerar: (pedido) => pedir('/gerar', { pedido }),
  /** Alguém abriu a página: { contando, visitas, topo, objetos }. `opcoes.contar`: quem tinha pedido para ser esquecido mudou de ideia. */
  visita: (opcoes = {}) => pedir('/visita', opcoes),
  /** O último objeto da pessoa que saiu de órbita volta a ela: { status, objeto? }. */
  trazerDeVolta: () => pedir('/visita/objeto', {}),
  /** O que a página de privacidade mostra: { llm: { onde, nome }, dias, desde, visita: { contando, visitas, vistoEm, objetos } }. Perguntar não conta visita. */
  privacidade: () => pedir('/privacidade'),
  /** O servidor apaga o que sabe da pessoa e para de contar: { contando: false }. */
  esquecer: () => pedir('/visita', null, 'DELETE'),
};
