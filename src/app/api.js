// Cliente da API, servida na mesma origem do site. Contrato no README.
const PRAZO_MS = { '/universo': 10_000, '/normalizar': 30_000, '/gerar': 60_000 };

async function pedir(caminho, corpo) {
  const r = await fetch(`/api${caminho}`, {
    signal: AbortSignal.timeout?.(PRAZO_MS[caminho]),
    ...(corpo && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }),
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
};
