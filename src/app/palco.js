// O palco: singularidade carmesim com aura púrpura, anéis finos e poeira estelar, nas cores do tema.
// É o visual que a cena do site (cena.js) e a gravação da versão leve (scripts/leve) dividem.
// Regras em src/alvorada/guia/componentes/singularidade.md.
import * as THREE from 'three';
import { temaAtual } from '../alvorada/js/alvorada.js';

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim() || '#888';
const rgba = (hex, a) => { const c = new THREE.Color(hex); return `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},${a})`; };

export const CAM_ABERTA = new THREE.Vector3(0, 2.6, 14);

/** Os cinco sólidos do Alvorada, um por anel. */
export const SOLIDOS = [
  { nome: 'icosaedro', raio: 2.0, geo: () => new THREE.IcosahedronGeometry(0.42) },
  { nome: 'octaedro', raio: 2.8, geo: () => new THREE.OctahedronGeometry(0.36) },
  { nome: 'tetraedro', raio: 3.6, geo: () => new THREE.TetrahedronGeometry(0.34) },
  { nome: 'dodecaedro', raio: 4.4, geo: () => new THREE.DodecahedronGeometry(0.38) },
  { nome: 'cubo', raio: 5.2, geo: () => new THREE.BoxGeometry(0.42, 0.42, 0.42) },
].map((s, i) => ({ ...s, inclinacao: [0.32 + i * 0.07, (i % 2 ? -1 : 1) * (0.18 + i * 0.05)], papelDoAnel: i % 2 ? 'ponteEsc' : 'grade' }));

// O plano da órbita: o anel é desenhado nele, e o sólido gira nele. Os dois usam a mesma inclinação, na mesma ordem (ver orbitar).
export const noPlano = (o, [x, z]) => { o.rotation.set(x, 0, z); return o; };

/** @param acaso gerador de números de 0 a 1 para a poeira (a gravação usa um com semente) */
export function criarPalco({ acaso = Math.random } = {}) {
  const scene = new THREE.Scene(), sistema = new THREE.Group();
  scene.add(sistema);

  // Materiais por papel de cor, para trocar de tema sem reconstruir a cena.
  const papeis = { acento: [], sinal: [], grade: [], ponteEsc: [], texto3: [] };
  let cores = null; // papel → cor do tema atual
  const mat = (papel, m) => { papeis[papel].push(m); if (cores) m.color.set(cores[papel]); return m; };
  const largar = (m) => { for (const k in papeis) papeis[k] = papeis[k].filter((x) => x !== m); };
  const linhaMat = (papel, extra = {}) => mat(papel, new THREE.LineBasicMaterial({ transparent: true, ...extra }));
  // vértices dos sólidos: tamanho fixo em pixels de CSS, para não virar quadrado grande quando a câmera
  // chega perto (o three.js já multiplica pela densidade da tela)
  const verticeMat = (papel, px) => mat(papel, new THREE.PointsMaterial({ size: px, sizeAttenuation: false, transparent: true }));

  // ── singularidade ──
  const sprite = (tamanho) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false, transparent: true })); s.scale.set(tamanho, tamanho, 1); return s; };
  const aura = sprite(7.5), halo = sprite(1.1);
  const nucleo = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 16), new THREE.MeshBasicMaterial());
  sistema.add(aura, halo, nucleo);

  function brilho(stops) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  // ── anéis ──
  function anel(r, papel, inclinacao) {
    const pts = []; for (let i = 0; i <= 128; i++) { const a = i / 128 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), linhaMat(papel, { opacity: 0.8 }));
    sistema.add(noPlano(l, inclinacao));
    return l;
  }
  /** Os caminhos de muitos objetos num desenho só: [{ raio, tilt }]. Cem anéis soltos seriam cem chamadas à placa de vídeo por quadro. */
  const caminhos = new THREE.LineSegments(new THREE.BufferGeometry(), linhaMat('ponteEsc', { depthWrite: false }));
  caminhos.frustumCulled = false;
  sistema.add(caminhos);
  const LADOS = 64; // de longe, meio pixel de diferença para o círculo. O de quem está em destaque é outro, mais fino (ver anel)
  function tracarCaminhos(orbitas) {
    const pos = new Float32Array(orbitas.length * LADOS * 6), plano = new THREE.Object3D(), p = new THREE.Vector3();
    orbitas.forEach(({ raio, tilt }, k) => {
      noPlano(plano, tilt).updateMatrix();
      for (let i = 0; i < LADOS * 2; i++) { // cada lado vai de um ponto ao seguinte
        const a = ((i + 1) >> 1) / LADOS * Math.PI * 2;
        p.set(Math.cos(a) * raio, 0, Math.sin(a) * raio).applyMatrix4(plano.matrix).toArray(pos, (k * LADOS * 2 + i) * 3);
      }
    });
    caminhos.geometry.dispose();
    caminhos.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3));
    caminhos.material.opacity = Math.min(0.55, Math.max(0.24, 2 / Math.sqrt(orbitas.length || 1))); // quanto mais linhas, mais leve cada uma
  }
  for (const s of SOLIDOS) anel(s.raio, s.papelDoAnel, s.inclinacao);

  // ── poeira: 80% neutra, o resto acento, ~4% sinal ──
  // No celular e na nave a câmera fica no meio dela: sem um teto, em px, o grão rente à lente viraria um quadrado cinza na tela
  const GRAO = 0.06, TETO_DO_GRAO = 3;
  function graoMat(papel) {
    const m = new THREE.PointsMaterial({ size: GRAO, transparent: true, opacity: 0.8 });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', `gl_PointSize = min( gl_PointSize, size * ${(TETO_DO_GRAO / GRAO).toFixed(1)} );\n$&`); };
    return mat(papel, m);
  }
  for (const [n, papel] of [[600, 'texto3'], [120, 'acento'], [30, 'sinal']]) {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const r = 14 + acaso() * 26, t = acaso() * Math.PI * 2, p = Math.acos(2 * acaso() - 1); pos.set([r * Math.sin(p) * Math.cos(t), r * Math.cos(p), r * Math.sin(p) * Math.sin(t)], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sistema.add(new THREE.Points(g, graoMat(papel)));
  }

  /**
   * Põe um sólido em órbita: o plano é fixo, o pivô gira dentro dele (`pivo.rotation.y`) e o sólido gira em torno de si.
   * São dois grupos porque, num só, o giro entraria no meio das duas inclinações, e o sólido sairia da linha do anel.
   */
  function orbitar(raio, inclinacao, ...partes) {
    const plano = noPlano(new THREE.Group(), inclinacao), pivo = new THREE.Group(), solido = new THREE.Group();
    solido.add(...partes); solido.position.x = raio;
    pivo.add(solido); plano.add(pivo); sistema.add(plano);
    return { plano, pivo, solido };
  }

  function aplicarCores() {
    const dia = temaAtual() === 'dia';
    cores = { fundo: css('fundo'), marca: css('marca'), acento: css('acento'), sinal: css('sinal'), ponte: css('ponte'), grade: css('grade'), ponteEsc: css('ponte-escura'), texto3: css('texto-3') };
    scene.background = new THREE.Color(cores.fundo);
    for (const papel in papeis) for (const m of papeis[papel]) m.color.set(cores[papel]);
    aura.material.map?.dispose();
    aura.material.map = brilho([[0, rgba(cores.ponte, dia ? 0.45 : 0.55)], [0.2, rgba(cores.marca, dia ? 0.4 : 0.6)], [0.5, rgba(cores.marca, dia ? 0.12 : 0.22)], [1, rgba(cores.marca, 0)]]);
    aura.material.blending = dia ? THREE.NormalBlending : THREE.AdditiveBlending;
    aura.material.needsUpdate = true;
    halo.material.map?.dispose();
    halo.material.map = brilho([[0, rgba(cores.sinal, 1)], [0.3, rgba(cores.sinal, 0.7)], [1, rgba(cores.sinal, 0)]]);
    halo.material.needsUpdate = true;
    nucleo.material.color.set(dia ? '#ffffff' : '#FFE0E8'); // núcleo quase branco, como em montarSingularidade()
  }
  aplicarCores();

  return {
    scene, sistema, linhaMat, verticeMat, anel, tracarCaminhos, orbitar, aplicarCores, largar,
    trocarPapel(m, papel) { largar(m); mat(papel, m); },
    /** Respiração do halo; fase em radianos. */
    pulsar: (fase) => halo.scale.setScalar(1.1 + Math.sin(fase) * 0.07),
    /** Quanto se vê da luz em volta da singularidade, de 0 a 1. O ponto fica sempre aceso. */
    acender(quanto) { aura.material.opacity = halo.material.opacity = quanto; },
    dispose: () => scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }),
  };
}

/** Abertura da câmera: mais larga em tela em pé. */
export const abertura = (largura, altura) => (largura < altura ? 58 : 42);

/** Em tela estreita, quanto recuar para as órbitas do meio caberem na largura. */
export function recuoPara(largura, altura) {
  const pxPorUnidade = altura / 2 / (CAM_ABERTA.z * Math.tan(THREE.MathUtils.degToRad(abertura(largura, altura) / 2)));
  return Math.max(1, pxPorUnidade / (largura / 2 / 4.8));
}
