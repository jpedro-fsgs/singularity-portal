// Textos do site: nada pode faltar num dos 4 idiomas.
import assert from 'node:assert/strict';
import test from 'node:test';
import { IDIOMAS, textos } from '../../src/app/i18n.js';

/** Só a forma: nomes, tipos e quantos itens tem cada lista. */
const forma = (v) => Array.isArray(v) ? v.map(forma) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, forma(v[k])])) : typeof v;

test('os 4 idiomas têm os mesmos textos', () => {
  for (const i of IDIOMAS) assert.deepEqual(forma(textos(i)), forma(textos('pt')), i);
});

test('quem economiza dados lê o nome certo do botão', () => {
  for (const i of IDIOMAS) assert.ok(textos(i).propaganda.leveDados.includes(`"${textos(i).carregarMesmoAssim}"`), i);
});
