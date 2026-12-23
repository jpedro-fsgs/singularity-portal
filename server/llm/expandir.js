// Atalhos declarativos do formato do LLM → partes simples do esquema de src/app/geometria.js.
//   {"tipo":"barra","de":[x,y,z],"ate":[x,y,z],"raio":r}   cilindro entre dois pontos ("raioFim" afina)
//   "eixo": "x" | "y" | "z"        para onde aponta o eixo de toro, cilindro, cone e lathe (no lugar de "rot")
//   "espelhar": "x" | "z" | "xz"   cópia espelhada em relação a x=0 e/ou z=0
//   "girar": ["y"|"z", n, centro?] n cópias igualmente giradas em torno do eixo que passa por centro
// Poupa tokens (= tempo de resposta), garante simetria e livra o modelo de calcular rotações,
// que é onde os modelos pequenos mais erram. Só aritmética: nada é executado.
import { MAX_PARTES, validarGeometria } from '../../src/app/geometria.js';

const { sin, cos, asin, atan2, abs, PI } = Math;
const arred = (x) => Math.round(x * 1000) / 1000 + 0; // + 0 troca -0 por 0
const numeros = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

// Euler XYZ ↔ matriz 3×3 (mesma convenção do three.js: R = Rx·Ry·Rz)
function paraMatriz([x, y, z]) {
  const a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z);
  return [
    [c * e, -c * f, d],
    [a * f + b * e * d, a * e - b * f * d, -b * c],
    [b * f - a * e * d, b * e + a * f * d, a * c],
  ];
}
function paraEuler(m) {
  const y = asin(Math.min(1, Math.max(-1, m[0][2])));
  return abs(m[0][2]) < 0.9999999 ? [atan2(-m[1][2], m[2][2]), y, atan2(-m[0][1], m[0][0])] : [atan2(m[2][1], m[1][1]), y, 0];
}
const vezes = (a, b) => a.map((l) => b[0].map((_, j) => l.reduce((s, v, k) => s + v * b[k][j], 0)));
const aplicar = (m, v) => m.map((l) => l.reduce((s, x, k) => s + x * v[k], 0));

// rotação que leva o eixo próprio da primitiva (z no toro, y nas outras) até o eixo pedido
const EIXOS = {
  toro: { x: [0, PI / 2, 0], y: [PI / 2, 0, 0], z: [0, 0, 0] },
  deRevolucao: { x: [0, 0, -PI / 2], y: [0, 0, 0], z: [PI / 2, 0, 0] },
};
function rotacaoDoEixo({ tipo, eixo }) {
  const tabela = tipo === 'toro' ? EIXOS.toro : ['cilindro', 'cone', 'lathe'].includes(tipo) ? EIXOS.deRevolucao : null;
  return tabela && Object.hasOwn(tabela, eixo) ? tabela[eixo] : null;
}

/** Barra entre dois pontos → cilindro. R = Rx(a)·Rz(c) leva o eixo y até a direção de→ate. */
function barraParaCilindro({ de, ate, raio, raioFim, segmentos }) {
  if (!numeros(de) || !numeros(ate)) return null;
  const d = ate.map((v, i) => v - de[i]), altura = Math.hypot(...d);
  if (altura < 0.01) return null;
  return {
    tipo: 'cilindro', raioBase: raio ?? 0.05, raioTopo: raioFim ?? raio ?? 0.05, altura, segmentos: segmentos ?? 5,
    pos: de.map((v, i) => (v + ate[i]) / 2),
    rot: [atan2(d[2], d[1]), 0, -asin(Math.min(1, Math.max(-1, d[0] / altura)))],
  };
}

/** Cópia espelhada. As primitivas são simétricas; só o contorno da extrusão precisa virar em x. */
function espelhada(p, eixo) {
  const [px, py, pz] = p.pos, [rx, ry, rz] = p.rot;
  if (eixo === 'x') {
    const copia = { ...p, pos: [-px, py, pz], rot: [rx, -ry, -rz] };
    if (p.tipo === 'extrusao' && Array.isArray(p.forma)) copia.forma = p.forma.map((q) => (Array.isArray(q) ? [-q[0], q[1]] : q));
    return copia;
  }
  return { ...p, pos: [px, py, -pz], rot: [-rx, -ry, rz] };
}

function girada(p, eixo, angulo, centro) {
  const g = paraMatriz(eixo === 'y' ? [0, angulo, 0] : [0, 0, angulo]);
  const pos = aplicar(g, p.pos.map((v, i) => v - centro[i])).map((v, i) => v + centro[i]);
  return { ...p, pos, rot: paraEuler(vezes(g, paraMatriz(p.rot))) };
}

const igual = (a, b) => JSON.stringify([a.pos.map(arred), a.rot.map(arred), a.forma]) === JSON.stringify([b.pos.map(arred), b.rot.map(arred), b.forma]);

/** Expande os atalhos, respeitando MAX_PARTES (reduz as cópias giradas em vez de cortar o conjunto no meio). */
export function expandirPartes(json) {
  if (!json || !Array.isArray(json.partes)) return null;
  const saida = [];
  for (const bruta of json.partes) {
    if (!bruta || typeof bruta !== 'object') continue;
    const { espelhar, girar, ...campos } = bruta;
    const resto = campos.tipo === 'barra' ? barraParaCilindro(campos) : campos;
    if (!resto) continue;
    let grupo = [{ ...resto, pos: numeros(resto.pos) ? resto.pos : [0, 0, 0], rot: rotacaoDoEixo(resto) ?? (numeros(resto.rot) ? resto.rot : [0, 0, 0]) }];
    for (const eixo of ['x', 'z']) {
      if (typeof espelhar !== 'string' || !espelhar.includes(eixo)) continue;
      grupo = grupo.flatMap((p) => { const c = espelhada(p, eixo); return igual(p, c) ? [p] : [p, c]; });
    }
    const vagas = MAX_PARTES - saida.length;
    if (grupo.length > vagas) continue;
    if (Array.isArray(girar) && (girar[0] === 'y' || girar[0] === 'z')) {
      const n = Math.min(Math.round(Number(girar[1])) || 1, Math.floor(vagas / grupo.length));
      const centro = numeros(girar[2]) ? girar[2] : [0, 0, 0];
      if (n > 1) grupo = Array.from({ length: n }, (_, i) => grupo.map((p) => girada(p, girar[0], (i / n) * 2 * PI, centro))).flat();
    }
    for (const p of grupo) saida.push({ ...p, pos: p.pos.map(arred), rot: p.rot.map(arred) });
  }
  return { partes: saida };
}

/** JSON do LLM → geometria limpa, ou null se não sobrar nada utilizável. */
export const geometriaDoLlm = (json) => validarGeometria(expandirPartes(json));
