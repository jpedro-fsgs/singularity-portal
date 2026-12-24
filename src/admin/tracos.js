// As arestas e os vértices de um objeto, em listas de números. Num arquivo à parte porque traz o three.js, que só chega com o primeiro desenho.
import * as THREE from 'three';
import { montarLinhas, verticesUnicos } from '../app/geometria.js';

export function tracar(geometriaValida, tamanho) {
  const linhas = montarLinhas(THREE, geometriaValida, tamanho);
  return { linhas: linhas.getAttribute('position').array, pontos: verticesUnicos(THREE, linhas).getAttribute('position').array };
}
