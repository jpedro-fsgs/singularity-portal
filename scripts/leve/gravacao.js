// Desenha um quadro qualquer do vídeo da versão leve, que se repete sem emenda.
// Cada órbita leva COPIAS sólidos iguais, igualmente espaçados: ao fim do ciclo, cada um está
// exatamente onde o seguinte começou. O giro próprio segue a mesma fase, então o encaixe é total.
import * as THREE from 'three';
import { geometriaDoLlm } from '../../server/llm/expandir.js';
import { criarSimulado } from '../../server/llm/simulado.js';
import { montarLinhas, verticesUnicos } from '../../src/app/geometria.js';
import { CAM_ABERTA, SOLIDOS, abertura, criarPalco, recuoPara } from '../../src/app/palco.js';

const COPIAS = 3;
const DE_VISITANTES = [['planet', 3.2, [0.55, -0.3]], ['rocket', 4.7, [0.25, 0.32]], ['guitar', 6.0, [0.45, -0.12]]];

let semente = 7;
const acaso = () => { semente = (semente + 0x6D2B79F5) | 0; let t = Math.imul(semente ^ (semente >>> 15), 1 | semente); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

let cena;

/** Monta a cena. centro = onde a singularidade fica (fração da tela); texto = região em que os sólidos esmaecem. */
export async function montar({ tema, largura, altura, centro: [cx, cy], texto = null }) {
  document.documentElement.setAttribute('data-theme', tema);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(largura, altura);
  document.body.prepend(renderer.domElement);
  const palco = criarPalco({ acaso });
  const camera = new THREE.PerspectiveCamera(abertura(largura, altura), largura / altura, 0.05, 200);
  camera.position.copy(CAM_ABERTA).multiplyScalar(recuoPara(largura, altura));
  camera.lookAt(0, 0, 0);
  camera.setViewOffset(largura, altura, (0.5 - cx) * largura, (0.5 - cy) * altura, largura, altura);
  camera.updateMatrixWorld();

  const corpos = [];
  const emOrbita = (raio, inclinacao, sentido, fase, linhas, vertices, papel, px) => {
    for (let i = 0; i < COPIAS; i++) {
      const partes = [new THREE.LineSegments(linhas, palco.linhaMat('acento')), new THREE.Points(vertices, palco.verticeMat(papel, px))];
      corpos.push({ ...palco.orbitar(raio, inclinacao, ...partes), partes, sentido, fase, i, raio, tilt: inclinacao });
    }
  };
  SOLIDOS.forEach((s, i) => { const g = s.geo(); emOrbita(s.raio, s.inclinacao, i % 2 ? -1 : 1, i * 1.7, new THREE.EdgesGeometry(g), g, i === 1 ? 'sinal' : 'acento', 3); });
  const simulado = criarSimulado({ atrasoMs: 0 });
  for (const [k, [conceito, raio, inclinacao]] of DE_VISITANTES.entries()) {
    const linhas = montarLinhas(THREE, geometriaDoLlm((await simulado.gerar(conceito)).json), 0.4);
    emOrbita(raio, inclinacao, k % 2 ? 1 : -1, 0.9 + k * 2.1, linhas, verticesUnicos(THREE, linhas), 'acento', 2.5);
  }
  palco.tracarCaminhos(corpos.slice(SOLIDOS.length)); // os sólidos de sempre já têm anel
  cena = { renderer, palco, camera, corpos, texto };
}

const v = new THREE.Vector3(), suave = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** f = fração do ciclo, de 0 a 1 (0 e 1 são o mesmo quadro). */
export function desenhar(f) {
  const { renderer, palco, camera, corpos, texto } = cena;
  for (const c of corpos) {
    const volta = (c.i + f) / COPIAS * Math.PI * 2;
    c.pivo.rotation.y = c.fase + volta * c.sentido;
    c.solido.rotation.set(volta * 2, volta, 0);
    let visao = 1;
    if (texto) {
      c.solido.getWorldPosition(v).project(camera);
      const x = (v.x + 1) / 2, y = (1 - v.y) / 2;
      visao = 1 - 0.85 * suave((texto.x - x) / 0.12) * suave((y - texto.y) / 0.12); // some aos poucos atrás do texto
    }
    for (const p of c.partes) p.material.opacity = visao;
  }
  palco.pulsar(f * Math.PI * 2 * 3);
  renderer.render(palco.scene, camera);
  return renderer.domElement;
}
window.gravacao = { montar, desenhar, quadro: (f) => desenhar(f).toDataURL('image/png') };
