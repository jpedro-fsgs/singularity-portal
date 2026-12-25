// A cena do site: o palco do Alvorada mais o que o portal precisa. Objetos criados pelos visitantes,
// câmera que viaja até um objeto e o acompanha, onde cada um está na tela (para dar para apontar),
// enquadramento que respeita o texto, pausa, medição de desempenho e rebaixamento em degraus.
import * as THREE from 'three';
import { montarLinhas, verticesUnicos, validarGeometria } from './geometria.js';
import { LIMIARES, ehCelular } from './capacidade.js';
import { CAM_ABERTA, SOLIDOS, abertura, criarPalco, recuoPara } from './palco.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Sorteio com semente: o mesmo id dá sempre a mesma órbita, em qualquer navegador. */
function sorteio(id) {
  let h = 2166136261;
  for (const c of String(id)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  return () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const MAX_OBJETOS = 100;
const TAMANHO = 0.4;          // raio dos objetos dos visitantes
const ATRAS_DO_TEXTO = 0.05;  // opacidade do que passa atrás do texto; é pouco porque, com cem objetos, vários se somam no mesmo lugar
const FOLGA = 40, FOLGA_DO_FOCO = 8; // px entre o texto e o objeto para ele aparecer inteiro. O que a câmera acompanha não vai entrar no texto, e pode chegar mais perto
const LUZ_ATRAS_DO_TEXTO = 0.25; // o quanto fica da luz da singularidade com o texto bem em cima dela
const ALCANCE_DA_LUZ = 2;     // até onde, em volta da singularidade, a luz tira contraste do texto
const GIRO = 0.35;            // rad/s dos objetos dos visitantes
const ESPERA_3D_MS = 5000;    // quanto o navegador tem para devolver o WebGL que tomou

/**
 * Lança um erro se o navegador não abrir o WebGL: quem chamou segue com a versão leve.
 * `aoFocar(id | null)`: a câmera vai até um objeto, ou volta à visão aberta. `aoDesenhar()`: a cada quadro que muda.
 */
export function criarCena(box, { rotulo, ajustes = false, pausada = false, aoRebaixar = () => {}, aoLeve = () => {}, aoPerder = () => {}, aoFocar = () => {}, aoDesenhar = () => {} } = {}) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', rotulo);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  box.appendChild(canvas);
  const dprMax = ehCelular() ? LIMIARES.dprCelular : LIMIARES.dprPc;
  let dpr = Math.min(devicePixelRatio, ajustes ? Math.min(1.25, dprMax) : dprMax);
  renderer.setPixelRatio(dpr);

  const palco = criarPalco();
  const { scene, sistema, linhaMat, verticeMat } = palco;
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 200);
  camera.position.copy(CAM_ABERTA);
  const alvoOlhar = new THREE.Vector3();
  camera.lookAt(alvoOlhar);

  const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)'); // a câmera não segue a rolagem e salta em vez de viajar
  let pausado = pausada; // órbitas congeladas pelo visitante
  let sujo = true;

  // ── sólidos do sistema ───────────────────────────────────────────────────
  const orbitas = []; // tudo o que gira: estes cinco e os objetos dos visitantes
  const naTela = () => ({ x: 0, y: 0, raio: 0, naFrente: false }); // px do canvas, no último quadro
  const luz = { solido: sistema, tamanho: ALCANCE_DA_LUZ, visao: 1, tela: naTela() }; // a da singularidade
  let octaPontos = null; // sem objeto da sessão, o octaedro é o único sólido com vértices em sinal
  SOLIDOS.forEach((s, i) => {
    const geo = s.geo(), pontos = new THREE.Points(geo, verticeMat(i === 1 ? 'sinal' : 'acento', 3));
    if (i === 1) octaPontos = pontos;
    const { pivo, solido } = palco.orbitar(s.raio, s.inclinacao, new THREE.LineSegments(new THREE.EdgesGeometry(geo), linhaMat('acento')), pontos);
    orbitas.push({ id: s.nome, pivo, solido, vel: 0.22 / Math.sqrt(s.raio) * (i % 2 ? -1 : 1), fase: i * 1.7, escala: 1, visao: 1, tamanho: 0.42, raio: s.raio, tela: naTela() });
  });

  // ── objetos dos visitantes ───────────────────────────────────────────────
  const objetos = new Map(); // id → { pivo, solido, linhas, pontos, anel, dados… }
  let idSessao = null;
  let foco = null;     // o que a câmera acompanha, ou null para a visão aberta
  let apontado = null; // o que está debaixo do mouse

  function adicionarObjeto(dados, { sessao = false, surgir = false } = {}) {
    if (objetos.has(dados.id)) { if (sessao) marcarSessao(dados.id); return objetos.get(dados.id); }
    const valida = validarGeometria(dados.geometria);
    if (!valida) return null;
    const acaso = sorteio(dados.id);
    const r = Math.sqrt(2.4 ** 2 + acaso() * (8.6 ** 2 - 2.4 ** 2)); // 2,4 a 8,6, com a mesma densidade por área
    const tilt = [0.1 + acaso() * 0.6, (acaso() - 0.5) * 0.8];
    const sentido = acaso() < 0.5 ? -1 : 1;
    const linhasGeo = montarLinhas(THREE, valida, TAMANHO);
    const linhas = new THREE.LineSegments(linhasGeo, linhaMat('acento'));
    const pontos = new THREE.Points(verticesUnicos(THREE, linhasGeo), verticeMat('acento', 2.5));
    const { pivo, solido } = palco.orbitar(r, tilt, linhas, pontos);
    const fase = acaso() * Math.PI * 2, pose = [(acaso() - 0.5) * 0.5, (acaso() - 0.5) * 0.4];
    const o = { id: dados.id, pivo, solido, pose, fase, volta: fase, vel: 0.22 / Math.sqrt(r) * sentido, escala: surgir ? 0 : 1, visao: 1, tamanho: TAMANHO, raio: r, tilt, linhas, pontos, dados, anel: null, tela: naTela() };
    objetos.set(dados.id, o);
    orbitas.push(o);
    if (sessao) marcarSessao(dados.id);
    limitar();
    sujo = true;
    return o;
  }

  function marcarSessao(id) {
    if (idSessao && objetos.has(idSessao)) {
      const ant = objetos.get(idSessao);
      palco.trocarPapel(ant.linhas.material, 'acento'); palco.trocarPapel(ant.pontos.material, 'acento');
    }
    idSessao = id;
    const o = id && objetos.get(id);
    if (o) {
      // só o objeto da sessão ganha cor de destaque; ele passa a ser o único sólido com vértices em sinal
      palco.trocarPapel(o.linhas.material, 'sinal'); palco.trocarPapel(o.pontos.material, 'sinal');
    }
    palco.trocarPapel(octaPontos.material, o ? 'acento' : 'sinal');
    acertarAneis();
  }

  /** O caminho aparece só para o objeto da sessão, o apontado e o acompanhado: com cem anéis, não se veria nenhum. */
  function acertarAneis() {
    for (const o of objetos.values()) {
      if (o.id !== idSessao && o !== foco && o !== apontado) removerAnel(o);
      else o.anel ??= palco.anel(o.raio, 'ponteEsc', o.tilt);
    }
    sujo = true;
  }

  function removerAnel(o) {
    if (!o.anel) return;
    sistema.remove(o.anel); o.anel.geometry.dispose(); palco.largar(o.anel.material); o.anel.material.dispose();
    o.anel = null;
  }

  function removerObjeto(id) {
    const o = objetos.get(id);
    if (!o) return;
    sistema.remove(o.pivo); removerAnel(o);
    for (const parte of [o.linhas, o.pontos]) { parte.geometry.dispose(); palco.largar(parte.material); parte.material.dispose(); }
    objetos.delete(id);
    orbitas.splice(orbitas.indexOf(o), 1);
    if (id === idSessao) { idSessao = null; marcarSessao(null); }
    if (apontado === o) apontado = null;
    if (foco === o) focar(null);
    sujo = true;
  }

  let limiteVisiveis = MAX_OBJETOS;
  function limitar() {
    // FIFO: os mais antigos saem primeiro; o da sessão fica, e o acompanhado não se esconde
    const lista = [...objetos.values()].sort((a, b) => a.dados.criadoEm - b.dados.criadoEm);
    while (lista.length > MAX_OBJETOS) { const o = lista.shift(); if (o.dados.id !== idSessao) removerObjeto(o.dados.id); }
    const ocultar = Math.max(0, lista.length - limiteVisiveis);
    lista.forEach((o, i) => { o.pivo.visible = i >= ocultar || o.dados.id === idSessao || o === foco; });
  }

  // ── tema ─────────────────────────────────────────────────────────────────
  const aplicarCores = () => { palco.aplicarCores(); sujo = true; };
  const mo = new MutationObserver(aplicarCores);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const mq = matchMedia('(prefers-color-scheme: light)');
  const mqFn = () => { if (!document.documentElement.hasAttribute('data-theme')) aplicarCores(); };
  mq.addEventListener('change', mqFn);

  // ── tamanho ──────────────────────────────────────────────────────────────
  let largura = 1, altura = 1, recuo = 1, enquadrar = true;
  function tamanho() {
    if (box.clientWidth !== largura) enquadrar = true; // só a largura: a altura muda quando o celular esconde a barra de endereço
    largura = box.clientWidth || 1; altura = box.clientHeight || 1;
    renderer.setSize(largura, altura, false);
    camera.aspect = largura / altura;
    camera.fov = abertura(largura, altura);
    recuo = recuoPara(largura, altura);
    sujo = true;
  }
  tamanho();
  const ro = new ResizeObserver(tamanho); ro.observe(box);

  // ── enquadramento: o texto tem prioridade ────────────────────────────────
  // zonas = retângulos de texto na tela, em px do canvas. O alvo da câmera fica na maior área livre em volta
  // do principal (o primeiro), e o que passa atrás de qualquer um deles esmaece, a não ser que ele tenha
  // fundo próprio (opaca). O texto da nave só esmaece o que está atrás de cada linha (discreta).
  let zonas = [], linhas = []; // os blocos de texto sem fundo próprio, e cada linha deles
  let livre = { x: 0.5, y: 0.5, raio: Infinity }; // o meio da área livre, em fração da tela, e o raio do que cabe ali, em px
  const centro = new THREE.Vector2(0.5, 0.5), desejoCentro = new THREE.Vector2(0.5, 0.5); // fração da tela

  function definirZonas(lista) {
    const semFundo = lista.filter((o) => !o.opaca), noQuadro = lista.filter((o) => !o.discreta);
    linhas = semFundo.flatMap((o) => o.linhas);
    zonas = semFundo.flatMap((o) => (o.discreta ? o.linhas : o));
    sujo = true;
    if (menosMovimento.matches && !enquadrar) return;
    const z = noQuadro[0];
    enquadrar = !z;
    livre = { x: 0.5, y: 0.5, raio: Infinity };
    if (z) {
      const teto = Math.max(0, ...noQuadro.filter((o) => o.bottom <= z.top).map((o) => o.bottom)); // o que já ocupa o alto da tela
      const aoLado = largura - z.right, acima = z.top - teto, abaixo = altura - z.bottom;
      if (aoLado > Math.max(z.top, abaixo) && largura >= altura) livre = { x: (z.right + largura) / 2 / largura, y: 0.5, raio: Math.min(aoLado / 2, altura / 2 - teto) };
      else livre = { x: 0.5, y: (acima > abaixo ? teto + z.top : z.bottom + altura) / 2 / altura, raio: Math.min(Math.max(acima, abaixo), largura) / 2 };
    }
    mirar();
  }
  /** O objeto acompanhado cabe na área livre, e fica bem no meio dela. A visão aberta é maior que ela, e vai só até três quartos do caminho. */
  function mirar() {
    if (foco) desejoCentro.copy(livre);
    else desejoCentro.set(clamp(0.5 + 0.75 * (livre.x - 0.5), 0.2, 0.8), clamp(livre.y, 0.2, 0.8));
  }

  /** Onde o objeto aparece neste quadro. */
  function projetar(o) {
    o.solido.getWorldPosition(tmp);
    const distancia = tmp.distanceTo(camera.position);
    tmp.project(camera);
    o.tela.naFrente = tmp.z <= 1; // da câmera
    o.tela.x = (tmp.x + 1) / 2 * largura; o.tela.y = (1 - tmp.y) / 2 * altura;
    o.tela.raio = raioA(o, distancia);
  }
  /** De que tamanho o objeto aparece a essa distância da câmera, em px. */
  const raioA = (o, distancia) => o.tamanho * camera.projectionMatrix.elements[5] * altura / 2 / Math.max(distancia, 0.1);

  /** Distância até o texto mais perto, em px. */
  function ateOTexto({ x, y, naFrente }, textos) {
    let menor = Infinity;
    if (naFrente) for (const r of textos) menor = Math.min(menor, Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)));
    return menor;
  }

  /** Muda aos poucos o quanto se vê: `minimo` com o texto em cima (folga 0), tudo com folga de 1 em diante. */
  function esmaecer(o, dt, folga, minimo) {
    const visao = minimo + (1 - minimo) * clamp(folga);
    if (Math.abs(visao - o.visao) < 0.004) o.visao = visao;
    else { o.visao += (visao - o.visao) * (menosMovimento.matches ? 1 : 1 - Math.exp(-dt * 6)); sujo = true; }
  }

  // ── câmera ───────────────────────────────────────────────────────────────
  let nave = 0;          // 0 → 1: entrada na nave (3ª tela)
  let aproximar = 0;     // 0 → 1: 2ª tela, um pouco mais perto
  const desejoPos = new THREE.Vector3(), desejoOlhar = new THREE.Vector3(), tmp = new THREE.Vector3(), perto = new THREE.Vector3();
  const lugar = new THREE.Vector3(), antes = new THREE.Vector3(); // onde está o objeto acompanhado, neste quadro e no último
  let viajando = false, assentada = false;
  let acompanhado = null; // quem era ele no último quadro

  const achado = (id) => orbitas.find((o) => o.id === id) ?? null;

  /** Leva a câmera até um objeto, e ela segue com ele. null: volta à visão aberta. */
  function focar(id) {
    foco = achado(id);
    if (foco?.pose) { // mostra a frente, que o LLM desenha voltada para quem olha: com a cena parada, é o único lado que se vê
      foco.pivo.rotation.y = foco.fase + tempo * foco.vel;
      foco.solido.getWorldPosition(tmp); // a câmera fica na reta que vai da singularidade até ele
      foco.volta = Math.atan2(tmp.x, tmp.z) - 0.4 - tempo * GIRO; // um pouco antes: girando, passa pela frente logo depois de surgir
    }
    viajando = enquadrar = true;
    mirar();
    acertarAneis();
    aoFocar(foco?.id ?? null);
  }

  // ── o que está na tela, para apontar e escolher ──────────────────────────
  const aVista = (o) => o.pivo.visible && o.tela.naFrente && o.visao > 0.5; // nem atrás da câmera, nem apagado atrás do texto

  /** O objeto naquele ponto do canvas, com `folga` px em volta dele. O que a câmera já acompanha não conta. */
  function achar(x, y, folga) {
    let melhor = null, menor = Infinity;
    for (const o of orbitas) {
      const distancia = Math.hypot(o.tela.x - x, o.tela.y - y);
      if (o !== foco && aVista(o) && distancia <= o.tela.raio + folga && distancia < menor) [melhor, menor] = [o, distancia];
    }
    return melhor?.id ?? null;
  }

  /** Tudo o que dá para acompanhar: o objeto da sessão, os dos outros, do mais novo ao mais antigo, e os sólidos de sempre, de dentro para fora. */
  function corpos() {
    const ordem = (o) => (o.id === idSessao ? Infinity : o.dados?.criadoEm ?? -o.raio);
    return orbitas.filter((o) => o.pivo.visible).sort((a, b) => ordem(b) - ordem(a)).map((o) => ({ id: o.id, rotulos: o.dados?.rotulos ?? null, daSessao: o.id === idSessao }));
  }

  /** De onde a câmera acompanha um objeto que está em `p`: na reta que vem da singularidade, para ela aparecer sempre ao fundo, e um pouco acima. */
  function aoLadoDe(p, v, longe) {
    v.copy(p).normalize().multiplyScalar(3.2);
    v.y += 0.9;
    return v.multiplyScalar(longe).add(p);
  }

  function atualizarCamera(dt, t) {
    desejoPos.copy(CAM_ABERTA);
    desejoPos.x += Math.sin(t * 0.05) * 1.2;
    desejoPos.multiplyScalar(recuo * (1 - aproximar * 0.12 + nave * 0.25));
    desejoOlhar.set(0, 0, 0);
    if (foco) { // na nave ela se afasta do objeto e volta à visão aberta: de perto, a luz da singularidade passa pelo vidro e apaga o texto
      foco.solido.getWorldPosition(lugar);
      const longe = clamp(raioA(foco, aoLadoDe(lugar, perto, 1).distanceTo(lugar)) / Math.max(1, livre.raio - FOLGA_DO_FOCO), 1, 3); // onde há pouco espaço, ele aparece menor
      if (foco === acompanhado) { // vai junto com ele: só correndo atrás de quem não para, a câmera ficaria sempre um pouco atrás, e ele, fora do meio
        camera.position.addScaledVector(aoLadoDe(lugar, perto, longe).sub(aoLadoDe(antes, tmp, longe)), 1 - nave);
        alvoOlhar.addScaledVector(tmp.subVectors(lugar, antes), 1 - nave);
      }
      antes.copy(lugar);
      desejoPos.lerp(aoLadoDe(lugar, perto, longe), 1 - nave);
      desejoOlhar.lerp(lugar, 1 - nave);
    }
    acompanhado = foco;
    const k = menosMovimento.matches ? 1 : 1 - Math.exp(-dt * (viajando ? 1.4 : 3.5));
    camera.position.lerp(desejoPos, k);
    alvoOlhar.lerp(desejoOlhar, k);
    centro.lerp(desejoCentro, k);
    if (viajando && camera.position.distanceTo(desejoPos) < 0.05) viajando = false;
    assentada = camera.position.distanceTo(desejoPos) < 0.002 && alvoOlhar.distanceTo(desejoOlhar) < 0.002 && centro.distanceTo(desejoCentro) < 0.0005;
    camera.lookAt(alvoOlhar);
    camera.setViewOffset(largura, altura, (0.5 - centro.x) * largura, (0.5 - centro.y) * altura, largura, altura);
    camera.updateMatrixWorld();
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

  /** Conta todo quadro, por mais lento que seja. Em segundo plano o laço para, e um engasgo isolado não completa as janelas seguidas. */
  function monitorar(dtMs) {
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
  const relogio = new THREE.Clock(), giro = new THREE.Quaternion(), angulos = new THREE.Euler();
  let raf = 0, tempo = 0, ultimo = performance.now(), ativo = true;

  function quadro(agora) {
    raf = requestAnimationFrame(quadro);
    const dtMs = agora - ultimo; ultimo = agora;
    const dt = Math.min(relogio.getDelta(), 0.1);
    if (!pausado) tempo += dt;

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
    } else if (!pausado) monitorar(dtMs);

    if (pausado && !medindo && !sujo && assentada) return; // nada mudou: não gasta bateria redesenhando
    sujo = false;
    for (const o of orbitas) {
      o.pivo.rotation.y = o.fase + tempo * o.vel;
      if (o.pose) { // criado por alguém: em pé e girando como num mostruário, para dar para reconhecer
        giro.setFromEuler(angulos.set(o.pose[0], o.volta + tempo * GIRO, o.pose[1]));
        o.solido.quaternion.copy(o.pivo.quaternion).invert().multiply(giro);
      } else o.solido.rotation.set(tempo * 0.3, tempo * 0.2, 0);
      if (o.escala < 1) { o.escala = menosMovimento.matches ? 1 : Math.min(1, o.escala + dt * 0.8); o.solido.scale.setScalar(1 - (1 - o.escala) ** 3); sujo = true; }
    }
    palco.pulsar(tempo * 1.4);
    atualizarCamera(dt, tempo);
    for (const o of orbitas) {
      projetar(o);
      esmaecer(o, dt, (ateOTexto(o.tela, zonas) - o.tela.raio) / (o === foco ? FOLGA_DO_FOCO : FOLGA), ATRAS_DO_TEXTO);
      for (const parte of o.solido.children) parte.material.opacity = o.visao;
    }
    projetar(luz);
    esmaecer(luz, dt, ateOTexto(luz.tela, linhas) / luz.tela.raio, LUZ_ATRAS_DO_TEXTO);
    palco.acender(luz.visao);
    renderer.render(scene, camera);
    aoDesenhar();
  }
  raf = requestAnimationFrame(quadro);

  // O navegador pode tomar o WebGL de volta (a placa reiniciou, faltou memória). O three.js se refaz quando
  // ele devolve. Se não devolver com a aba à vista, não há mais cena para mostrar.
  let perdido = false, esperando = 0;
  const vida = new AbortController(); // destroy() solta os ouvintes: o canvas pode durar mais que a cena
  const contarPerda = () => { clearTimeout(esperando); if (perdido && !document.hidden) esperando = setTimeout(aoPerder, ESPERA_3D_MS); };
  canvas.addEventListener('webglcontextlost', () => { perdido = true; contarPerda(); }, { signal: vida.signal });
  canvas.addEventListener('webglcontextrestored', () => { perdido = false; contarPerda(); sujo = true; }, { signal: vida.signal });

  const visibilidade = () => {
    contarPerda();
    if (document.hidden) { cancelAnimationFrame(raf); ativo = false; }
    else if (!ativo) { ativo = true; ultimo = performance.now(); relogio.getDelta(); raf = requestAnimationFrame(quadro); }
  };
  document.addEventListener('visibilitychange', visibilidade, { signal: vida.signal });
  visibilidade(); // aberta já em segundo plano: só desenha e mede quando a pessoa olhar

  return {
    adicionarObjeto,
    removerObjeto,
    marcarSessao,
    focar,
    get foco() { return foco?.id ?? null; },
    achar,
    corpos,
    /** Onde ele está na tela, em px, ou null se não dá para vê-lo. */
    lugarDe(id) { const o = achado(id); return o && aVista(o) ? o.tela : null; },
    /** Mostra o caminho do objeto que está debaixo do mouse. */
    apontar(id) { apontado = achado(id); acertarAneis(); },
    temObjeto: (id) => objetos.has(id),
    ids: () => [...objetos.keys()],
    definirScroll(aprox, entradaNave) { [aproximar, nave] = menosMovimento.matches ? [0, 0] : [aprox, entradaNave]; sujo = true; },
    definirZonas,
    pausar(sim) { pausado = sim; sujo = true; },
    medirInicial,
    get degrau() { return degrau; },
    _debug: { scene, camera, renderer },
    destroy() {
      cancelAnimationFrame(raf); clearTimeout(esperando); vida.abort();
      ro.disconnect(); mo.disconnect(); mq.removeEventListener('change', mqFn);
      palco.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
