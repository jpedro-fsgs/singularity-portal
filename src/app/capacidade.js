// Teste de capacidade invisível, em 3 camadas (ver nota "Dispositivos lentos").
// 1. porteiro: economia de dados e WebGL2 (<5 ms) · 2. tier da GPU (detect-gpu) · 3. medição real durante a intro (em cena.js).
// O resultado vai para o localStorage: o teste completo roda só na primeira visita.

const CHAVE = 'sp:capacidade';
const VERSAO = 1;

export function resultadoSalvo() {
  try {
    const r = JSON.parse(localStorage.getItem(CHAVE));
    return r && r.versao === VERSAO ? r : null;
  } catch { return null; }
}

export function salvarResultado(modo, motivo) {
  try { localStorage.setItem(CHAVE, JSON.stringify({ versao: VERSAO, modo, motivo, em: Date.now() })); } catch { /* sem storage: testa de novo na próxima */ }
}

/** Camada 1: tem WebGL2 de verdade, sem emulação por software? */
function temWebGL2() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch { return false; }
}

/** Camada 2: tier 0–3 por benchmark. É só uma pista (Safari diz "Apple GPU", base parou em dez/2025). */
export async function tierDaGpu(limiteMs = 1500) {
  try {
    const { getGPUTier } = await import('detect-gpu');
    const tempo = new Promise((r) => setTimeout(() => r(null), limiteMs));
    const r = await Promise.race([getGPUTier({ benchmarksURL: '/benchmarks' }), tempo]);
    return r; // { tier, type, gpu, isMobile } | null
  } catch { return null; }
}

/** Decide o modo inicial. 'completa' | 'leve', com um ajuste para tier 2. */
export async function decidirModo() {
  const salvo = resultadoSalvo();
  // economia de dados vale na hora e nunca fica salva, porque o visitante pode desligar; "carregar mesmo assim" vence
  if (navigator.connection?.saveData && salvo?.motivo !== 'forcado') return { modo: 'leve', motivo: 'save-data', medir: false };
  if (salvo) return { modo: salvo.modo, motivo: salvo.motivo, medir: false, ajustes: salvo.modo === 'completa' && salvo.motivo === 'tier-2' };
  if (!temWebGL2()) { salvarResultado('leve', 'sem-webgl2'); return { modo: 'leve', motivo: 'sem-webgl2', medir: false }; }
  const gpu = await tierDaGpu();
  const tipo = gpu?.type;
  // FALLBACK/WEBGL_UNSUPPORTED → sem pista confiável: deixa a medição real decidir
  if (tipo === 'BENCHMARK' || tipo === 'BLOCKLISTED') {
    if (gpu.tier <= 1) { salvarResultado('leve', `tier-${gpu.tier}`); return { modo: 'leve', motivo: `tier-${gpu.tier}`, medir: false }; }
    return { modo: 'completa', motivo: `tier-${gpu.tier}`, medir: true, ajustes: gpu.tier === 2, mobile: gpu.isMobile };
  }
  return { modo: 'completa', motivo: 'sem-pista', medir: true, mobile: !!gpu?.isMobile };
}

export const LIMIARES = {
  descartar: 15,        // frames de compilação de shader
  medir: 60,            // frames medidos
  fpsMinimo: 30,        // mediana abaixo disso → leve
  fpsDegrau: 45,        // média abaixo disso em 3 janelas → desce um degrau
  janelasSeguidas: 3,
  fpsLeve: 24,          // no último degrau, abaixo disso → leve
  dprCelular: 1.5,
  dprPc: 2,
};

export const ehCelular = () => /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Qual propaganda a versão leve mostra: quem já está num PC não pode ler "abra num PC". */
export function propagandaDaLeve(motivo) {
  if (motivo === 'save-data') return 'leveDados';
  if (motivo === 'sem-webgl2' || motivo === 'sem-3d') return 'leveSem3d';
  return ehCelular() ? 'leve' : 'levePc';
}
