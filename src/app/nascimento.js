// O ritual de um objeto novo, dentro da cena: a poeira se junta e vira vértices, as arestas se desenham uma a uma, ele se
// apresenta girando devagar e desce, em espiral, até a órbita que é dele. Aqui ficam o desenho e o lugar dele em cada instante.
// A câmera é de cena.js, e a tela com o nome, de ritual.js.
import * as THREE from 'three';

const ESPERA = 0.5;      // s até a câmera estar a caminho
const PONTOS = 1.7, LINHAS = 1.9, ONDA = 1.6;
export const NASCER = ESPERA + PONTOS + LINHAS;
const MOSTRAR = 5.5;      // s de apresentação, para quem não clicar
const VIAGEM = 5.5;
const SUMIR = 2.5;       // s até o rastro apagar, já em órbita
const PASSO = 0.08;      // entre um ponto do rastro e o seguinte
const GRAOS = 260;
const PALCO = 11.5;      // distância da singularidade: depois da última órbita, para ninguém passar na frente

const clamp = (x) => Math.min(1, Math.max(0, x));
const suave = (x) => { const t = clamp(x); return t * t * t * (t * (6 * t - 15) + 10); };
const chegando = (x) => 1 - (1 - clamp(x)) ** 3;

/**
 * `aoNascer`, `aoPartir` e `aoChegar`: está inteiro, saiu para a órbita, chegou nela.
 * @param o o objeto, como em cena.js: { plano, pivo, solido, linhas, pontos, raio, fase, vel }
 * @param de para onde fica a câmera, vista da singularidade (vetor de norma 1)
 * @param parado sem movimento: ele já aparece pronto e, quando a pessoa segue, já está em órbita
 */
export function criarNascimento({ palco, o, de, parado, aoNascer, aoPartir, aoChegar }) {
  const { sistema } = palco, lugar = de.clone().multiplyScalar(PALCO), ondeEsta = lugar.clone();
  const alvos = o.pontos.geometry.attributes.position, prontos = alvos.array.slice(), arestas = o.linhas.geometry.attributes.position;
  let fase = 'nascer', t = 0, rastro = null, tracados = 0;
  const local = new THREE.Vector3(), ultimo = new THREE.Vector3(), p = new THREE.Vector3(), giro = new THREE.Quaternion();

  // de onde vem cada vértice, e a poeira que se junta nas arestas
  const espalhar = (longe) => new THREE.Vector3().randomDirection().multiplyScalar(longe * (0.5 + Math.random() * 0.9));
  const origens = Array.from({ length: alvos.count }, () => ({ de: espalhar(1.3), atraso: Math.random() * 0.45 }));
  const graos = Array.from({ length: GRAOS }, () => {
    const i = Math.floor(Math.random() * (arestas.count / 2)) * 2, k = Math.random();
    return { de: espalhar(1.7), para: new THREE.Vector3().fromBufferAttribute(arestas, i).lerp(p.fromBufferAttribute(arestas, i + 1), k), atraso: Math.random() * 0.5 };
  });
  const poeira = parado ? null : new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(GRAOS * 3), 3)), palco.verticeMat('acento', 1.6));
  const onda = parado ? null : palco.anel(0.5, 'ponteEsc', [0.25, 0.1]);
  if (poeira) { poeira.frustumCulled = o.pontos.frustumCulled = false; o.solido.add(poeira); onda.position.copy(lugar); onda.visible = false; }

  function largar(coisa) {
    if (!coisa) return;
    coisa.removeFromParent(); coisa.geometry.dispose(); palco.largar(coisa.material); coisa.material.dispose();
  }

  /** Cada ponto vem de longe em redemoinho. `quanto` vai de 0 a 1. */
  function juntar(destino, i, { de: d, atraso }, alvo, quanto) {
    const k = suave((quanto - atraso) / (1 - atraso)), a = (1 - k) * 2.4, c = Math.cos(a), s = Math.sin(a);
    const x = d.x * (1 - k), y = d.y * (1 - k), z = d.z * (1 - k);
    destino.setXYZ(i, alvo.x + x * c - z * s, alvo.y + y, alvo.z + x * s + z * c);
  }
  function desenharNascimento() {
    const quanto = clamp((t - ESPERA) / PONTOS), feito = suave((t - ESPERA - PONTOS * 0.75) / LINHAS), passou = (t - NASCER) / ONDA;
    origens.forEach((origem, i) => juntar(alvos, i, origem, local.fromArray(prontos, i * 3), quanto));
    graos.forEach((g, i) => juntar(poeira.geometry.attributes.position, i, g, g.para, quanto));
    alvos.needsUpdate = poeira.geometry.attributes.position.needsUpdate = true;
    o.pontos.material.opacity = clamp(t / ESPERA);
    poeira.material.opacity = 0.9 * clamp(t / ESPERA) * (1 - feito);
    o.linhas.geometry.setDrawRange(0, Math.floor(feito * arestas.count / 2) * 2);
    onda.visible = passou > 0 && passou < 1;
    if (onda.visible) { onda.scale.setScalar(1 + chegando(passou) * 2.6); onda.material.opacity = 0.8 * (1 - clamp(passou)); }
  }
  function terminarDesenho() {
    alvos.array.set(prontos); alvos.needsUpdate = true;
    o.linhas.geometry.setDrawRange(0, Infinity);
    largar(poeira); largar(onda);
  }

  // ── o caminho até a órbita, medido no plano dela: o ângulo, a distância do meio e a altura acima do plano ──
  let angulo0 = 0, volta = 0, longe0 = 0, altura0 = 0;
  const anguloEm = (tempo) => o.fase + tempo * o.vel;
  function partir(tempo) {
    if (fase === 'viagem' || fase === 'fim') return;
    terminarDesenho();
    if (parado) { acabar(); aoPartir(); aoChegar(); return; }
    const sentido = Math.sign(o.vel), cheia = 2 * Math.PI;
    local.copy(lugar).applyQuaternion(giro.copy(o.plano.quaternion).invert());
    [longe0, altura0, angulo0] = [Math.hypot(local.x, local.z), local.y, Math.atan2(-local.z, local.x)];
    volta = ((((anguloEm(tempo) - angulo0) * sentido) % cheia) + cheia) % cheia;
    if (volta < 2) volta += cheia; // sempre dá para ver a espiral
    volta *= sentido;
    rastro = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 1200), 3)), palco.linhaMat('acento', { opacity: 0.7 }));
    rastro.frustumCulled = false; rastro.geometry.setDrawRange(0, 0);
    sistema.add(rastro);
    fase = 'viagem'; t = 0;
    aoPartir();
  }
  function viajar(tempo) {
    const s = suave(t / VIAGEM), a = anguloEm(tempo) - volta * (1 - s), longe = longe0 + (o.raio - longe0) * s;
    ondeEsta.set(Math.cos(a) * longe, altura0 * (1 - s), -Math.sin(a) * longe).applyQuaternion(o.plano.quaternion);
    const pos = rastro.geometry.attributes.position;
    if (tracados < pos.count && (!tracados || ultimo.distanceTo(ondeEsta) > PASSO)) {
      ultimo.copy(ondeEsta).toArray(pos.array, tracados++ * 3);
      pos.needsUpdate = true;
      rastro.geometry.setDrawRange(0, tracados);
    }
    o.anel?.geometry.setDrawRange(0, Math.ceil(s * 129)); // a órbita se traça enquanto ele chega
  }
  function acabar() {
    if (fase === 'nascer' || fase === 'mostrar') terminarDesenho();
    fase = 'fim';
    o.pontos.frustumCulled = true;
    o.solido.position.set(o.raio, 0, 0);
    o.anel?.geometry.setDrawRange(0, Infinity);
  }

  return {
    lugar, de, parado,
    get fase() { return fase; },
    /** Ainda há o que desenhar: o rastro dura um pouco mais que a viagem. */
    get vivo() { return fase !== 'fim' || !!rastro; },
    get naTela() { return fase === 'nascer' || fase === 'mostrar'; },
    /** De 0 a 1 e de volta a 0 no meio da viagem: o quanto a câmera se afasta para mostrar o caminho. */
    get recuo() { return fase === 'viagem' ? Math.sin(Math.PI * clamp(t / VIAGEM)) : 0; },
    partir,
    /** Anda `dt` segundos e põe o sólido no lugar. O pivô já precisa estar no ângulo deste quadro. */
    quadro(dt, tempo) {
      t += dt;
      if (fase === 'nascer') {
        if (!parado) desenharNascimento();
        if (parado || t >= NASCER) { fase = 'mostrar'; aoNascer(); }
      } else if (fase === 'mostrar' && !parado) {
        desenharNascimento(); // ainda há a onda
        if (t > NASCER + MOSTRAR) partir(tempo);
      }
      if (fase === 'viagem') {
        if (t >= VIAGEM) { acabar(); t = 0; aoChegar(); } else viajar(tempo);
      } else if (fase === 'fim' && rastro) {
        rastro.material.opacity = 0.7 * (1 - clamp(t / SUMIR));
        if (t >= SUMIR) { largar(rastro); rastro = null; }
      }
      if (fase !== 'fim') { o.pivo.updateWorldMatrix(true, false); o.solido.position.copy(o.pivo.worldToLocal(p.copy(ondeEsta))); }
    },
    /** O objeto saiu de cena antes do fim. */
    largar() { if (fase !== 'fim') acabar(); largar(rastro); rastro = null; },
  };
}
