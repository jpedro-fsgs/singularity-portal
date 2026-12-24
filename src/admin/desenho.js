// Um objeto em SVG: as mesmas arestas e vértices da cena, sem precisar de WebGL.
import { svg } from '../app/dom.js';
import { validarGeometria } from '../app/geometria.js';

const INCLINACAO = 0.35; // visto um pouco de cima

/** O desenho aparece quando o three.js chega. `girar` recebe graus. */
export function desenhar(geometria) {
  const arestas = svg('path', { class: 'desenho__arestas' }), vertices = svg('path', { class: 'desenho__vertices' });
  const elemento = svg('svg', { class: 'desenho', viewBox: '-50 -50 100 100', 'aria-hidden': 'true' }, arestas, vertices);
  let linhas = null, pontos = null, graus = 30;

  /** Os pares x y de cada ponto, na tela. */
  function projetar(posicoes) {
    const a = (graus * Math.PI) / 180, [ca, sa, ci, si] = [Math.cos(a), Math.sin(a), Math.cos(INCLINACAO), Math.sin(INCLINACAO)];
    const saida = [];
    for (let i = 0; i < posicoes.length; i += 3) {
      const x = posicoes[i] * ca + posicoes[i + 2] * sa, z = posicoes[i + 2] * ca - posicoes[i] * sa;
      saida.push(`${x.toFixed(1)} ${(z * si - posicoes[i + 1] * ci).toFixed(1)}`);
    }
    return saida;
  }
  function pintar() {
    arestas.setAttribute('d', projetar(linhas).map((p, i) => (i % 2 ? 'L' : 'M') + p).join(''));
    vertices.setAttribute('d', projetar(pontos).map((p) => `M${p}h0`).join(''));
  }

  const valida = validarGeometria(geometria);
  if (valida) import('./tracos.js').then(({ tracar }) => { ({ linhas, pontos } = tracar(valida, 46)); pintar(); }, () => {}); // sem ele, ficam o nome e a situação
  return { elemento, girar(valor) { graus = valor; if (linhas) pintar(); } };
}
