// A frase que recebe cada pessoa: de que lista sai, qual delas e o que entra nas chaves.
import assert from 'node:assert/strict';
import test from 'node:test';
import { IDIOMAS, textos } from '../../src/app/i18n.js';
import { escolherFrase } from '../../src/app/recepcao.js';

const LISTAS = { primeira: ['p0', 'p1'], volta: ['v0', 'v1 {objeto}', 'v2 {n}'], muitas: ['m0', 'm1 {n}'], quarentaEDois: ['q {n}'], topo: ['t0', 't1'] };
const frase = (visitas, { topo = false, nome, sorteio } = {}) => escolherFrase(LISTAS, { visitas, topo }, nome, sorteio);

test('a lista muda com o número de visitas, e a 42ª vale mais que ser de quem mais vem', () => {
  assert.deepEqual([frase(1, { sorteio: 0 }), frase(1, { sorteio: 0.99 })], ['p0', 'p1']);
  assert.equal(frase(0, { sorteio: 0 }), 'p0', 'quem pediu para não ser contado é sempre alguém novo');
  assert.deepEqual([2, 9, 10, 41, 43].map((n) => frase(n)[0]), ['v', 'v', 'm', 'm', 'm']);
  assert.deepEqual([10, 11, 41, 43].map((visitas) => frase(visitas, { topo: true })), ['t0', 't1', 't1', 't1']);
  assert.deepEqual([frase(42), frase(42, { topo: true })], ['q 42', 'q 42']);
});

test('quem volta passa por todas as frases, uma por visita. A que cita o objeto é só de quem tem um em órbita', () => {
  assert.deepEqual([3, 4, 5, 6].map((n) => frase(n, { nome: 'melancia' })), ['v0', 'v1 melancia', 'v2 5', 'v0']);
  assert.deepEqual([3, 4, 5, 6].map((n) => frase(n)), ['v2 3', 'v0', 'v2 5', 'v0']);
  for (const sorteio of [0, 0.5, 0.99]) assert.equal(frase(4, { sorteio }), 'v0', 'recarregar a página não troca a frase');
  assert.equal(frase(4, { nome: '$& e $1' }), 'v1 $& e $1', 'o nome entra como está');
});

test('em cada idioma há o que dizer em qualquer visita, com objeto ou sem ele', () => {
  for (const idioma of IDIOMAS) for (let visitas = 0; visitas <= 60; visitas++) for (const topo of [false, true]) for (const nome of [null, 'X']) {
    const dita = escolherFrase(textos(idioma).recepcao, { visitas, topo }, nome);
    assert.ok(dita && !/[{}]|undefined|null/.test(dita), `${idioma}, visita ${visitas}: ${dita}`);
  }
});
