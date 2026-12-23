// JSON declarativo da geometria → uma única geometria de linhas mesclada.
// Nada vindo do LLM é executado: só números e nomes de primitivas, validados e limitados aqui.
// O servidor usa este mesmo validador antes de gravar; no navegador ele é a segunda barreira.
// Por isso o módulo não importa o three.js: quem monta as linhas recebe THREE por parâmetro.
//
// Esquema:
// { "partes": [ { "tipo": "caixa"|"esfera"|"cilindro"|"cone"|"toro"|"lathe"|"extrusao",
//                 "pos": [x,y,z], "rot": [x,y,z] (radianos), "escala": [x,y,z], ...parâmetros } ] }
//   caixa:    dim [l,a,p]
//   esfera:   raio, segmentos
//   cilindro: raioTopo, raioBase, altura, segmentos
//   cone:     raio, altura, segmentos
//   toro:     raio, tubo, segmentos
//   lathe:    perfil [[r,y], …] (2–32 pontos), segmentos
//   extrusao: forma [[x,y], …] (3–32 pontos), profundidade

export const MAX_PARTES = 30;
export const MAX_ARESTAS = 1800; // por objeto: 100 objetos em órbita ainda cabem num quadro
const TIPOS = new Set(['caixa', 'esfera', 'cilindro', 'cone', 'toro', 'lathe', 'extrusao']);

const num = (v, min, max, padrao) => {
  // null, "", [] e true virariam 0 ou 1 em Number(): aqui contam como ausentes
  const n = typeof v === 'number' || (typeof v === 'string' && v.trim()) ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
};
const vec = (v, min, max, padrao) => (Array.isArray(v) && v.length === 3 ? v.map((x, i) => num(x, min, max, padrao[i])) : padrao);
const pontos = (v, minN, maxN) => {
  if (!Array.isArray(v)) return null;
  const p = v.slice(0, maxN).filter((q) => Array.isArray(q) && q.length === 2).map(([a, b]) => [num(a, -5, 5, 0), num(b, -5, 5, 0)]);
  return p.length >= minN ? p : null;
};

const fatiasEsfera = (s) => Math.max(3, Math.round(s * 0.7));
const fatiasToro = (s) => Math.max(3, Math.round(s / 2));

/** Teto de arestas que a parte desenha (a EdgesGeometry pode esconder algumas). */
export function arestasDaParte(p) {
  const s = p.segmentos;
  switch (p.tipo) {
    case 'caixa': return 12;
    case 'esfera': return s * (2 * fatiasEsfera(s) - 1);
    case 'cilindro': return 3 * s;
    case 'cone': return 2 * s;
    case 'toro': return 2 * s * fatiasToro(s);
    case 'lathe': return s * (2 * p.perfil.length - 1);
    case 'extrusao': return 3 * p.forma.length;
  }
  return 0;
}

/** Acima do teto, reduz os segmentos de todas as partes redondas por igual. */
function caberNoOrcamento(partes) {
  const total = () => partes.reduce((n, p) => n + arestasDaParte(p), 0);
  for (let i = 0; i < 6 && total() > MAX_ARESTAS; i++) {
    const k = Math.min(0.95, Math.sqrt(MAX_ARESTAS / total()));
    for (const p of partes) if (p.segmentos) p.segmentos = Math.max(p.tipo === 'esfera' ? 4 : 3, Math.floor(p.segmentos * k));
  }
  return partes;
}

/** Devolve uma cópia limpa e limitada, ou null se não sobrar nada utilizável. */
export function validarGeometria(json) {
  if (!json || !Array.isArray(json.partes)) return null;
  const partes = [];
  for (const bruto of json.partes.slice(0, MAX_PARTES)) {
    if (!bruto || !TIPOS.has(bruto.tipo)) continue;
    const p = {
      tipo: bruto.tipo,
      pos: vec(bruto.pos, -5, 5, [0, 0, 0]),
      rot: vec(bruto.rot, -7, 7, [0, 0, 0]),
      escala: vec(bruto.escala, 0.05, 5, [1, 1, 1]),
    };
    switch (p.tipo) {
      case 'caixa': p.dim = vec(bruto.dim, 0.01, 5, [1, 1, 1]); break;
      case 'esfera': p.raio = num(bruto.raio, 0.01, 5, 0.5); p.segmentos = Math.round(num(bruto.segmentos, 4, 24, 10)); break;
      case 'cilindro': p.raioTopo = num(bruto.raioTopo, 0, 5, 0.5); p.raioBase = num(bruto.raioBase, 0, 5, 0.5); p.altura = num(bruto.altura, 0.01, 5, 1); p.segmentos = Math.round(num(bruto.segmentos, 3, 24, 10)); break;
      case 'cone': p.raio = num(bruto.raio, 0.01, 5, 0.5); p.altura = num(bruto.altura, 0.01, 5, 1); p.segmentos = Math.round(num(bruto.segmentos, 3, 24, 10)); break;
      case 'toro': p.raio = num(bruto.raio, 0.01, 5, 0.5); p.tubo = num(bruto.tubo, 0.005, 2, 0.15); p.segmentos = Math.round(num(bruto.segmentos, 3, 24, 12)); break;
      case 'lathe': p.perfil = pontos(bruto.perfil, 2, 32); p.segmentos = Math.round(num(bruto.segmentos, 3, 24, 12)); if (!p.perfil) continue; p.perfil = p.perfil.map(([r, y]) => [Math.abs(r), y]); break;
      case 'extrusao': p.forma = pontos(bruto.forma, 3, 32); p.profundidade = num(bruto.profundidade, 0.01, 3, 0.2); if (!p.forma) continue; break;
    }
    partes.push(p);
  }
  return partes.length ? { partes: caberNoOrcamento(partes) } : null;
}

function geometriaDaParte(THREE, p) {
  switch (p.tipo) {
    case 'caixa': return new THREE.BoxGeometry(...p.dim);
    case 'esfera': return new THREE.SphereGeometry(p.raio, p.segmentos, fatiasEsfera(p.segmentos));
    case 'cilindro': return new THREE.CylinderGeometry(p.raioTopo, p.raioBase, p.altura, p.segmentos, 1);
    case 'cone': return new THREE.ConeGeometry(p.raio, p.altura, p.segmentos, 1);
    case 'toro': return new THREE.TorusGeometry(p.raio, p.tubo, fatiasToro(p.segmentos), p.segmentos);
    case 'lathe': return new THREE.LatheGeometry(p.perfil.map(([r, y]) => new THREE.Vector2(r, y)), p.segmentos);
    case 'extrusao': {
      const forma = new THREE.Shape(p.forma.map(([x, y]) => new THREE.Vector2(x, y)));
      const g = new THREE.ExtrudeGeometry(forma, { depth: p.profundidade, bevelEnabled: false });
      g.translate(0, 0, -p.profundidade / 2);
      return g;
    }
  }
  return null;
}

/**
 * Monta o objeto validado em UMA geometria de linhas (arestas mescladas),
 * centralizada e normalizada para caber numa esfera de raio `tamanho`.
 */
export function montarLinhas(THREE, geometriaValida, tamanho = 0.45) {
  const segmentos = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), t = new THREE.Vector3();
  for (const p of geometriaValida.partes) {
    const g = geometriaDaParte(THREE, p);
    if (!g) continue;
    const arestas = new THREE.EdgesGeometry(g, 8); // 8°: some a diagonal dos quads, ficam as arestas que contam
    q.setFromEuler(e.set(...p.rot)); t.set(...p.pos); s.set(...p.escala);
    arestas.applyMatrix4(m.compose(t, q, s));
    segmentos.push(arestas.getAttribute('position').array);
    g.dispose(); arestas.dispose();
  }
  const total = segmentos.reduce((n, a) => n + a.length, 0);
  const pos = new Float32Array(total);
  let o = 0; for (const a of segmentos) { pos.set(a, o); o += a.length; }
  const linhas = new THREE.BufferGeometry();
  linhas.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  linhas.computeBoundingSphere();
  const bs = linhas.boundingSphere;
  if (bs && bs.radius > 0) {
    linhas.translate(-bs.center.x, -bs.center.y, -bs.center.z);
    linhas.scale(tamanho / bs.radius, tamanho / bs.radius, tamanho / bs.radius);
    linhas.computeBoundingSphere();
  }
  return linhas;
}

/** Vértices únicos das linhas (para os Points), com teto para não pesar. */
export function verticesUnicos(THREE, linhas, maximo = 400) {
  const a = linhas.getAttribute('position').array;
  const vistos = new Set(), saida = [];
  for (let i = 0; i < a.length && saida.length < maximo * 3; i += 3) {
    const k = `${a[i].toFixed(3)},${a[i + 1].toFixed(3)},${a[i + 2].toFixed(3)}`;
    if (vistos.has(k)) continue;
    vistos.add(k); saida.push(a[i], a[i + 1], a[i + 2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(saida), 3));
  return g;
}
