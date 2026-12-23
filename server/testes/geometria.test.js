import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MAX_ARESTAS, MAX_PARTES, arestasDaParte, montarLinhas, validarGeometria } from '../../src/app/geometria.js';
import { geometriaDoLlm } from '../llm/expandir.js';

const matriz = (p) => new THREE.Matrix4().compose(new THREE.Vector3(...p.pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...p.rot)), new THREE.Vector3(...p.escala));
const perto = (a, b, tolerancia = 0.005) => assert.ok(a.every((v, i) => Math.abs(v - b[i]) <= tolerancia), `${a} ≠ ${b}`);

test('descarta o que não é geometria', () => {
  for (const lixo of [null, undefined, 1, 'x', [], {}, { partes: 'caixa' }, { partes: [] }, { partes: [null, 7, {}, { tipo: 'script' }, { tipo: 'constructor' }] }]) {
    assert.equal(validarGeometria(lixo), null);
    assert.equal(geometriaDoLlm(lixo), null);
  }
});

test('só deixa passar números e nomes conhecidos', () => {
  const g = validarGeometria({ partes: [{ tipo: 'esfera', raio: 'alert(1)', segmentos: '12', pos: [0, null, 'x'], cor: 'red', onload: 'x', __proto__: { a: 1 } }] });
  assert.deepEqual(g, { partes: [{ tipo: 'esfera', pos: [0, 0, 0], rot: [0, 0, 0], escala: [1, 1, 1], raio: 0.5, segmentos: 12 }] });
});

test('prende os números aos limites', () => {
  const [p] = validarGeometria({ partes: [{ tipo: 'caixa', dim: [1e9, -4, Infinity], pos: [99, -99, 0], escala: [0, 1, 1] }] }).partes;
  assert.deepEqual(p, { tipo: 'caixa', pos: [5, -5, 0], rot: [0, 0, 0], escala: [0.05, 1, 1], dim: [5, 0.01, 1] });
});

test('respeita o máximo de partes e o de arestas', () => {
  const muitas = validarGeometria({ partes: Array.from({ length: 200 }, () => ({ tipo: 'toro', raio: 1, tubo: 0.2, segmentos: 24 })) });
  assert.equal(muitas.partes.length, MAX_PARTES);
  assert.ok(muitas.partes.reduce((n, p) => n + arestasDaParte(p), 0) <= MAX_ARESTAS);
  const giradas = geometriaDoLlm({ partes: [{ tipo: 'esfera', raio: 1, segmentos: 24, pos: [1, 0, 0], espelhar: 'xz', girar: ['y', 9999] }] });
  assert.ok(giradas.partes.length <= MAX_PARTES);
});

test('a estimativa de arestas cobre o que o three.js desenha', () => {
  for (const p of [{ tipo: 'caixa' }, { tipo: 'esfera', segmentos: 14 }, { tipo: 'cilindro', segmentos: 9 }, { tipo: 'cone', segmentos: 7 }, { tipo: 'toro', segmentos: 13 },
    { tipo: 'lathe', perfil: [[0, 0], [0.5, 0], [0.2, 0.7], [0.6, 1]], segmentos: 11 }, { tipo: 'extrusao', forma: [[0, 0], [1, 0], [1, 1], [0.2, 0.6]] }]) {
    const g = validarGeometria({ partes: [p] });
    const desenhadas = montarLinhas(THREE, g).getAttribute('position').count / 2;
    assert.ok(desenhadas > 0 && desenhadas <= arestasDaParte(g.partes[0]), `${p.tipo}: ${desenhadas} > ${arestasDaParte(g.partes[0])}`);
  }
});

test('barra liga exatamente os dois pontos', () => {
  for (const [de, ate] of [[[0, 0, 0], [0, 1, 0]], [[0, 0, 0], [1, 0, 0]], [[0.3, -1, 0.2], [-0.7, 0.4, 1.1]], [[0, 1, 0], [0, -1, 0]], [[0, 0, 1], [0, 0, -1]]]) {
    const [p] = geometriaDoLlm({ partes: [{ tipo: 'barra', de, ate, raio: 0.1, raioFim: 0.02 }] }).partes;
    const m = matriz(p), ponta = (y) => new THREE.Vector3(0, y, 0).applyMatrix4(m).toArray();
    perto(ponta(-p.altura / 2), de); perto(ponta(p.altura / 2), ate);
    assert.equal(p.raioBase, 0.1); assert.equal(p.raioTopo, 0.02);
  }
  assert.equal(geometriaDoLlm({ partes: [{ tipo: 'barra', de: [1, 1, 1], ate: [1, 1, 1] }, { tipo: 'barra', de: 'x' }] }), null);
});

test('eixo aponta a primitiva para onde foi pedido', () => {
  const direcao = (tipo, eixo) => { const [p] = geometriaDoLlm({ partes: [{ tipo, eixo, segmentos: 8, perfil: [[1, 0], [1, 1]] }] }).partes; return new THREE.Vector3(...(tipo === 'toro' ? [0, 0, 1] : [0, 1, 0])).applyEuler(new THREE.Euler(...p.rot)).toArray(); };
  for (const tipo of ['cilindro', 'cone', 'lathe']) { perto(direcao(tipo, 'x'), [1, 0, 0]); perto(direcao(tipo, 'y'), [0, 1, 0]); perto(direcao(tipo, 'z'), [0, 0, 1]); }
  for (const [eixo, esperado] of [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, 1]]]) perto(direcao('toro', eixo).map(Math.abs), esperado);
  perto(direcao('cone', 'constructor'), [0, 1, 0]);
});

test('espelhar cria a cópia do outro lado, sem duplicar o que já está no plano', () => {
  const xz = geometriaDoLlm({ partes: [{ tipo: 'caixa', pos: [1, 2, 3], espelhar: 'xz' }] }).partes.map((p) => p.pos.join());
  assert.deepEqual(xz.sort(), ['-1,2,-3', '-1,2,3', '1,2,-3', '1,2,3']);
  assert.equal(geometriaDoLlm({ partes: [{ tipo: 'caixa', pos: [0, 1, 0], espelhar: 'x' }] }).partes.length, 1);
  const asa = { tipo: 'extrusao', forma: [[0, 0], [1, 0.2], [0.6, 0.9]], profundidade: 0.2, pos: [0.5, 0.3, 0.1], rot: [0.3, 0.7, -0.4] };
  const [a, b] = geometriaDoLlm({ partes: [{ ...asa, espelhar: 'x' }] }).partes;
  const pontos = (p) => p.forma.map(([x, y]) => new THREE.Vector3(x, y, 0).applyMatrix4(matriz(p)).toArray());
  pontos(a).forEach(([x, y, z], i) => perto(pontos(b)[i], [-x, y, z]));
});

test('girar distribui as cópias em volta do centro pedido', () => {
  const petalas = geometriaDoLlm({ partes: [{ tipo: 'caixa', pos: [0, 1.5, 0], girar: ['z', 4, [0, 1, 0]] }] }).partes;
  assert.equal(petalas.length, 4);
  for (const p of petalas) assert.ok(Math.abs(Math.hypot(p.pos[0], p.pos[1] - 1) - 0.5) < 0.005);
});
