// Cliente da API. Com VITE_API_URL, fala com o backend real; sem ela, usa o simulado.
// Contrato (ver README):
//   GET  {base}/universo                  → Objeto[]
//   GET  {base}/objeto/:id                → Objeto | 404
//   POST {base}/normalizar {texto, idioma}→ { status, conceito?, rotulo?, objeto? }
//        status: ok | cache | gibberish | meta | obsceno | limite_ip | teto_diario
//   POST {base}/gerar {conceito, rotulo}  → Objeto
//   Objeto = { id, conceito, rotulo, geometria: { partes: [...] }, criadoEm }
import { apiSimulada } from './simulado.js';

const BASE = import.meta.env.VITE_API_URL;

async function pedir(caminho, corpo) {
  const r = await fetch(BASE.replace(/\/$/, '') + caminho, corpo
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }
    : undefined);
  if (r.status === 404) return null;
  if (r.status === 429) return { status: 'limite_ip' };
  if (!r.ok) throw new Error(`API ${caminho}: ${r.status}`);
  return r.json();
}

const apiReal = {
  universo: () => pedir('/universo'),
  objeto: (id) => pedir(`/objeto/${encodeURIComponent(id)}`),
  normalizar: (texto, idioma) => pedir('/normalizar', { texto, idioma }),
  gerar: (conceito, rotulo) => pedir('/gerar', { conceito, rotulo }),
};

export const api = BASE ? apiReal : apiSimulada;
export const apiEhSimulada = !BASE;
