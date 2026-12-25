// Cliente da API, servida na mesma origem do site. Contrato no README.
const PRAZO_MS = { '/visita': 5000, '/privacidade': 10_000, '/universo': 10_000, '/normalizar': 30_000, '/gerar': 60_000, '/visita/objeto': 10_000 };

async function pedir(caminho, corpo, method = corpo ? 'POST' : 'GET') {
  const r = await fetch(`/api${caminho}`, {
    method, signal: AbortSignal.timeout?.(PRAZO_MS[caminho]),
    ...(corpo && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }),
  });
  if (!r.ok) throw new Error(`/api${caminho}: ${r.status}`);
  return r.json();
}

export const api = {
  /** Objetos em órbita agora. */
  universo: () => pedir('/universo'),
  /** { status, pedido?, rotulos?, objeto? }. Com status "ok", a geração já começou no servidor. */
  normalizar: (texto, idioma) => pedir('/normalizar', { texto, idioma }),
  /** Espera a geração de um pedido e devolve o objeto. */
  gerar: (pedido) => pedir('/gerar', { pedido }),
  /** Alguém abriu a página: { contando, visitas, topo, objeto }. `opcoes.contar`: quem tinha pedido para ser esquecido mudou de ideia. */
  visita: (opcoes = {}) => pedir('/visita', opcoes),
  /** O objeto que a pessoa criou volta à órbita: { status, objeto? }. */
  trazerDeVolta: () => pedir('/visita/objeto', {}),
  /** O que a página de privacidade mostra: { llm: { onde, nome }, dias, desde, visita: { contando, visitas, vistoEm, objeto } }. Perguntar não conta visita. */
  privacidade: () => pedir('/privacidade'),
  /** O servidor apaga o que sabe da pessoa e para de contar: { contando: false }. */
  esquecer: () => pedir('/visita', null, 'DELETE'),
};
