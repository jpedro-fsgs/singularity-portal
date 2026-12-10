// A cena do Singularity Portal, seguindo as regras de guia/componentes/singularidade.md:
// singularidade carmesim com aura púrpura, sólidos só com arestas e vértices em órbita,
// anéis finos e poeira estelar. Estende montarSingularidade() do Alvorada com o que o portal
// precisa: objetos criados pelos visitantes, câmera que viaja até um objeto e o acompanha,
// medição de desempenho e rebaixamento em degraus.
import * as THREE from 'three';
import { temaAtual } from '../alvorada/js/alvorada.js';
import { montarLinhas, verticesUnicos, validarGeometria } from './geometria.js';
import { LIMIARES, ehCelular } from './capacidade.js';

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim() || '#888';
const rgba = (hex, a) => { const c = new THREE.Color(hex); return `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},${a})`; };
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

const CAM_ABERTA = new THREE.Vector3(0, 2.6, 14);
const MAX_OBJETOS = 100;

export function criarCena(box, { rotulo, ajustes = false, aoRebaixar = () => {}, aoLeve = () => {} } = {}) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', rotulo);
  box.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const dprMax = ehCelular() ? LIMIARES.dprCelular : LIMIARES.dprPc;
  let dpr = Math.min(devicePixelRatio, ajustes ? Math.min(1.25, dprMax) : dprMax);
  renderer.setPixelRatio(dpr);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 200);
  camera.position.copy(CAM_ABERTA);
  const alvoOlhar = new THREE.Vector3();
  camera.lookAt(alvoOlhar);

  const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sujo = true;

  // Materiais por papel de cor, para trocar de tema sem reconstruir a cena.
  const papeis = { acento: [], sinal: [], grade: [], ponteEsc: [], texto3: [] };
  const mat = (papel, m) => { papeis[papel].push(m); return m; };
  const linhaMat = (papel, extra = {}) => mat(papel, new THREE.LineBasicMaterial({ transparent: true, ...extra }));
  const pontoMat = (papel, size = 0.06) => mat(papel, new THREE.PointsMaterial({ size, transparent: true }));
  // vértices dos sólidos: tamanho fixo em pixels, para não virar quadrado grande quando a câmera chega perto
  const verticeMat = (papel, px) => mat(papel, new THREE.PointsMaterial({ size: px * Math.min(devicePixelRatio, 2), sizeAttenuation: false, transparent: true }));

  // ── singularidade ────────────────────────────────────────────────────────
  const sistema = new THREE.Group();
  scene.add(sistema);
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false, transparent: true }));
  aura.scale.set(7.5, 7.5, 1);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false, transparent: true }));
  halo.scale.set(1.1, 1.1, 1);
  const nucleo = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 16), new THREE.MeshBasicMaterial());
  sistema.add(aura, halo, nucleo);

  function brilho(stops) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  const anel = (r, papel, tilt) => {
    const pts = []; for (let i = 0; i <= 128; i++) { const a = i / 128 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), linhaMat(papel, { opacity: 0.8 }));
    l.rotation.x = tilt[0]; l.rotation.z = tilt[1];
    return l;
  };

  // ── sólidos do sistema (os do Alvorada) ──────────────────────────────────
  const orbitas = [];
  const geos = [new THREE.IcosahedronGeometry(0.42), new THREE.OctahedronGeometry(0.36), new THREE.TetrahedronGeometry(0.34), new THREE.DodecahedronGeometry(0.38), new THREE.BoxGeometry(0.42, 0.42, 0.42)];
  const raios = [2.0, 2.8, 3.6, 4.4, 5.2];
  let octaPontos = null;
  geos.forEach((geo, i) => {
    const tilt = [0.32 + i * 0.07, (i % 2 ? -1 : 1) * (0.18 + i * 0.05)];
    sistema.add(anel(raios[i], i % 2 ? 'ponteEsc' : 'grade', tilt));
    const pivo = new THREE.Group(); pivo.rotation.x = tilt[0]; pivo.rotation.z = tilt[1];
    const solido = new THREE.Group();
    solido.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), linhaMat('acento')));
    const pts = new THREE.Points(geo, verticeMat(i === 1 ? 'sinal' : 'acento', 3));
    if (i === 1) octaPontos = pts;
    solido.add(pts);
    solido.position.x = raios[i]; pivo.add(solido); sistema.add(pivo);
    orbitas.push({ pivo, solido, vel: 0.22 / Math.sqrt(raios[i]) * (i % 2 ? -1 : 1), fase: i * 1.7, escala: 1 });
  });

  // ── poeira estelar: 80% neutra, o resto acento, ~4% sinal ─────────────────
  function poeira(n, papel, rMin = 14, rMax = 40) {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const r = rMin + Math.random() * (rMax - rMin), t = Math.random() * Math.PI * 2, p = Math.acos(2 * Math.random() - 1); pos.set([r * Math.sin(p) * Math.cos(t), r * Math.cos(p), r * Math.sin(p) * Math.sin(t)], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = pontoMat(papel, 0.06); m.opacity = 0.8;
    sistema.add(new THREE.Points(g, m));
  }
  poeira(600, 'texto3'); poeira(120, 'acento'); poeira(30, 'sinal');

  // ── objetos dos visitantes ───────────────────────────────────────────────
  const objetos = new Map(); // id → { orbita, linhas, pontos, anel, dados }
  let idSessao = null;

  function adicionarObjeto(dados, { sessao = false, surgir = false } = {}) {
    if (objetos.has(dados.id)) { if (sessao) marcarSessao(dados.id); return objetos.get(dados.id); }
    const valida = validarGeometria(dados.geometria);
    if (!valida) return null;
    const h = hash(dados.id);
    const r = 2.4 + (h % 1000) / 1000 * 5.6;           // 2.4 – 8.0
    const tilt = [0.2 + ((h >> 10) % 100) / 100 * 0.5, (((h >> 17) % 100) / 100 - 0.5) * 0.7];
    const sentido = (h >> 5) % 2 ? -1 : 1;
    const pivo = new THREE.Group(); pivo.rotation.x = tilt[0]; pivo.rotation.z = tilt[1];
    const solido = new THREE.Group();
    const linhasGeo = montarLinhas(THREE, valida, 0.42);
    const linhas = new THREE.LineSegments(linhasGeo, linhaMat('acento'));
    const pontos = new THREE.Points(verticesUnicos(THREE, linhasGeo), verticeMat('acento', 2.5));
    solido.add(linhas, pontos);
    solido.position.x = r; pivo.add(solido); sistema.add(pivo);
    const o = { pivo, solido, vel: 0.22 / Math.sqrt(r) * sentido, fase: (h % 628) / 100, escala: surgir ? 0 : 1, raio: r, tilt, linhas, pontos, dados, anel: null };
    objetos.set(dados.id, o);
    orbitas.push(o);
    if (sessao) marcarSessao(dados.id);
    limitar();
    sujo = true;
    return o;
  }

  function trocarPapel(m, de, para) { papeis[de] = papeis[de].filter((x) => x !== m); papeis[para].push(m); }

  function marcarSessao(id) {
    if (idSessao && objetos.has(idSessao)) {
      const ant = objetos.get(idSessao);
      trocarPapel(ant.linhas.material, 'sinal', 'acento'); trocarPapel(ant.pontos.material, 'sinal', 'acento');
      if (ant.anel) { sistema.remove(ant.anel); ant.anel.geometry.dispose(); ant.anel = null; }
    }
    idSessao = id;
    const o = id && objetos.get(id);
    if (o) {
      // só o objeto da sessão ganha cor de destaque; ele passa a ser o único sólido com vértices em sinal
      trocarPapel(o.linhas.material, 'acento', 'sinal'); trocarPapel(o.pontos.material, 'acento', 'sinal');
      o.anel = anel(o.raio, 'ponteEsc', o.tilt); sistema.add(o.anel);
      if (octaPontos) trocarPapel(octaPontos.material, 'sinal', 'acento');
    } else if (octaPontos && !papeis.sinal.includes(octaPontos.material)) {
      trocarPapel(octaPontos.material, 'acento', 'sinal');
    }
    aplicarCores();
  }

  function removerObjeto(id) {
    const o = objetos.get(id);
    if (!o) return;
    sistema.remove(o.pivo); o.anel && sistema.remove(o.anel);
    o.linhas.geometry.dispose(); o.pontos.geometry.dispose();
    for (const m of [o.linhas.material, o.pontos.material]) { m.dispose(); for (const k in papeis) papeis[k] = papeis[k].filter((x) => x !== m); }
    objetos.delete(id);
    orbitas.splice(orbitas.indexOf(o), 1);
    if (id === idSessao) { idSessao = null; marcarSessao(null); }
    if (foco === o) focar(null);
    sujo = true;
  }

  let limiteVisiveis = MAX_OBJETOS;
  function limitar() {
    // FIFO: os mais antigos saem primeiro; o da sessão fica
    const lista = [...objetos.values()].sort((a, b) => a.dados.criadoEm - b.dados.criadoEm);
    while (lista.length > MAX_OBJETOS) { const o = lista.shift(); if (o.dados.id !== idSessao) removerObjeto(o.dados.id); }
    const ocultar = Math.max(0, lista.length - limiteVisiveis);
    lista.forEach((o, i) => { o.pivo.visible = i >= ocultar || o.dados.id === idSessao; });
  }

  // ── cores e tema ─────────────────────────────────────────────────────────
  function aplicarCores() {
    const dia = temaAtual() === 'dia';
    const C = { fundo: css('fundo'), marca: css('marca'), acento: css('acento'), sinal: css('sinal'), ponte: css('ponte'), grade: css('grade'), ponteEsc: css('ponte-escura'), texto3: css('texto-3') };
    scene.background = new THREE.Color(C.fundo);
    for (const [papel, lista] of Object.entries(papeis)) for (const m of lista) m.color.set(C[papel]);
    aura.material.map?.dispose();
    aura.material.map = brilho([[0, rgba(C.ponte, dia ? 0.45 : 0.55)], [0.2, rgba(C.marca, dia ? 0.4 : 0.6)], [0.5, rgba(C.marca, dia ? 0.12 : 0.22)], [1, rgba(C.marca, 0)]]);
    aura.material.blending = dia ? THREE.NormalBlending : THREE.AdditiveBlending;
    aura.material.needsUpdate = true;
    halo.material.map?.dispose();
    halo.material.map = brilho([[0, rgba(C.sinal, 1)], [0.3, rgba(C.sinal, 0.7)], [1, rgba(C.sinal, 0)]]);
    halo.material.needsUpdate = true;
    nucleo.material.color.set(dia ? '#ffffff' : '#FFE0E8'); // núcleo quase branco, como em montarSingularidade()
    sujo = true;
  }
  aplicarCores();
  const mo = new MutationObserver(aplicarCores);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const mq = matchMedia('(prefers-color-scheme: light)');
  const mqFn = () => { if (!document.documentElement.hasAttribute('data-theme')) aplicarCores(); };
  mq.addEventListener('change', mqFn);

  // ── tamanho ──────────────────────────────────────────────────────────────
  function tamanho() {
    const w = box.clientWidth, h = box.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // em tela estreita, afasta a câmera para o sistema caber
    camera.fov = w < h ? 58 : 42;
    camera.updateProjectionMatrix();
    sujo = true;
  }
  tamanho();
  const ro = new ResizeObserver(tamanho); ro.observe(box);

  // ── câmera ───────────────────────────────────────────────────────────────
  let foco = null;       // objeto acompanhado, ou null para a visão aberta
  let nave = 0;          // 0 → 1: entrada na nave (3ª tela)
  let aproximar = 0;     // 0 → 1: 2ª tela, um pouco mais perto
  const desejoPos = new THREE.Vector3(), desejoOlhar = new THREE.Vector3(), tmp = new THREE.Vector3(), radial = new THREE.Vector3(), lateral = new THREE.Vector3();
  const CIMA = new THREE.Vector3(0, 1, 0);
  let viajando = false;

  function focar(id) {
    foco = id ? objetos.get(id) || null : null;
    viajando = true;
    sujo = true;
  }

  function atualizarCamera(dt, t) {
    if (foco) {
      foco.solido.getWorldPosition(tmp);
      radial.copy(tmp).setY(0);
      if (radial.lengthSq() < 1e-4) radial.set(0, 0, 1);
      radial.normalize();
      desejoPos.copy(tmp).addScaledVector(radial, 3.2 + nave * 1.8).add({ x: 0, y: 0.9 + nave * 0.6, z: 0 });
      // enquadra o objeto fora do centro (à direita no PC, em cima no celular), longe do texto
      lateral.crossVectors(radial, CIMA).normalize();
      if (camera.aspect >= 1) desejoOlhar.copy(tmp).addScaledVector(lateral, camera.aspect > 1.4 ? 0.9 : 0.5);
      else desejoOlhar.copy(tmp).add({ x: 0, y: -0.9, z: 0 });
    } else {
      desejoPos.copy(CAM_ABERTA);
      desejoPos.x += Math.sin(t * 0.05) * 1.2;
      desejoPos.multiplyScalar(1 - aproximar * 0.12 + nave * 0.25);
      desejoOlhar.set(0, 0, 0);
    }
    if (parado) { camera.position.copy(desejoPos); alvoOlhar.copy(desejoOlhar); }
    else {
      const k = 1 - Math.exp(-dt * (viajando ? 1.4 : 3.5));
      camera.position.lerp(desejoPos, k);
      alvoOlhar.lerp(desejoOlhar, k);
      if (viajando && camera.position.distanceTo(desejoPos) < 0.05) viajando = false;
    }
    camera.lookAt(alvoOlhar);
  }

  // ── desempenho: medição inicial e monitoramento em degraus ───────────────
  let degrau = ajustes ? 1 : 0;
  let medindo = null;             // { descartados, amostras, resolver }
  let janela = { soma: 0, n: 0, inicio: performance.now() }, ruins = 0;

  function medirInicial() {
    return new Promise((resolver) => { medindo = { descartados: 0, amostras: [], resolver }; });
  }

  function rebaixar() {
    degrau++;
    if (degrau === 1) { dpr = Math.min(dpr, 1); renderer.setPixelRatio(dpr); tamanho(); }
    if (degrau === 3) { limiteVisiveis = 40; orbitas.forEach((o) => o.pontos && (o.pontos.visible = o.dados?.id === idSessao)); limitar(); }
    aoRebaixar(degrau); // degrau 2: o app tira o blur do vidro
  }

  function monitorar(dtMs) {
    if (dtMs > 250) return; // aba em segundo plano ou travada por outro motivo
    janela.soma += dtMs; janela.n++;
    if (performance.now() - janela.inicio < 1000) return;
    const fps = 1000 / (janela.soma / janela.n);
    janela = { soma: 0, n: 0, inicio: performance.now() };
    const limite = degrau >= 3 ? LIMIARES.fpsLeve : LIMIARES.fpsDegrau;
    ruins = fps < limite ? ruins + 1 : 0;
    if (ruins >= LIMIARES.janelasSeguidas) {
      ruins = 0;
      if (degrau >= 3) aoLeve(fps); else rebaixar();
    }
  }

  // ── laço ─────────────────────────────────────────────────────────────────
  const relogio = new THREE.Clock();
  let raf = 0, tempo = 0, ultimo = performance.now(), ativo = true;

  function quadro(agora) {
    raf = requestAnimationFrame(quadro);
    const dtMs = agora - ultimo; ultimo = agora;
    const dt = Math.min(relogio.getDelta(), 0.1);
    if (!parado) tempo += dt;

    if (medindo) {
      if (medindo.descartados < LIMIARES.descartar) medindo.descartados++;
      else {
        medindo.amostras.push(dtMs);
        if (medindo.amostras.length >= LIMIARES.medir) {
          const ord = [...medindo.amostras].sort((a, b) => a - b);
          const fps = 1000 / ord[ord.length >> 1];
          const r = medindo.resolver; medindo = null; r(fps);
        }
      }
    } else if (!parado) monitorar(dtMs);

    if (parado && !sujo && !viajando) return;
    for (const o of orbitas) {
      o.pivo.rotation.y = o.fase + tempo * o.vel;
      o.solido.rotation.x = tempo * 0.3; o.solido.rotation.y = tempo * 0.2;
      if (o.escala < 1) { o.escala = parado ? 1 : Math.min(1, o.escala + dt * 0.8); const e = 1 - (1 - o.escala) ** 3; o.solido.scale.setScalar(e); }
    }
    halo.scale.setScalar(1.1 + Math.sin(tempo * 1.4) * 0.07);
    atualizarCamera(dt, tempo);
    renderer.render(scene, camera);
    sujo = false;
  }
  raf = requestAnimationFrame(quadro);

  const visibilidade = () => {
    if (document.hidden) { cancelAnimationFrame(raf); ativo = false; }
    else if (!ativo) { ativo = true; ultimo = performance.now(); relogio.getDelta(); raf = requestAnimationFrame(quadro); }
  };
  document.addEventListener('visibilitychange', visibilidade);

  return {
    adicionarObjeto,
    removerObjeto,
    marcarSessao,
    focar,
    temObjeto: (id) => objetos.has(id),
    ids: () => [...objetos.keys()],
    definirScroll(aprox, entradaNave) { aproximar = aprox; nave = entradaNave; sujo = true; },
    medirInicial,
    get degrau() { return degrau; },
    _debug: { scene, camera, renderer },
    destroy() {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', visibilidade);
      ro.disconnect(); mo.disconnect(); mq.removeEventListener('change', mqFn);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
      renderer.dispose();
      canvas.remove();
    },
  };
}
