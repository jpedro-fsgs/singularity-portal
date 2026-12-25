// Versão leve: um vídeo curto em loop da órbita no lugar da cena 3D, gravado da própria cena por
// scripts/gravar-leve.js. Tema e posição da tela escolhem o arquivo; pausada, baixa só o pôster.
// H.264 porque até aparelho antigo decodifica por hardware; navegador sem ele fica com o pôster.
import { temaAtual } from '../alvorada/js/alvorada.js';

// onde a singularidade fica em cada vídeo, e o tamanho dele (os FORMATOS de scripts/gravar-leve.js)
const FORMATOS = { paisagem: { largura: 1280, altura: 720, centro: [0.7, 0.46] }, retrato: { largura: 720, altura: 1280, centro: [0.5, 0.31] } };
const LUZ = 108;          // até onde a luz dela tira contraste do texto, em px do vídeo
const PASSOS = [1, 1.04, 1.08, 1.12, 1.16, 1.2, 1.24, 1.28]; // quanto o vídeo pode passar da borda sem ela sair da tela

/** `texto`: o bloco da 1ª tela, de que a singularidade se afasta. */
export function criarLeve(caixa, { texto, pausada, aoSerBarrado }) {
  const video = document.createElement('video');
  Object.assign(video, { className: 'leve__video', muted: true, loop: true, playsInline: true, preload: 'none' });
  const emPe = matchMedia('(orientation: portrait)');
  let pausado = pausada, atual = '';

  // o navegador pode recusar (ex.: iPhone em modo de pouca energia); AbortError é só a troca de arquivo
  const tocar = () => video.play().catch((e) => { if (e.name !== 'AbortError') aoSerBarrado(); });

  function atualizar() {
    const nome = `${temaAtual()}-${emPe.matches ? 'retrato' : 'paisagem'}`;
    if (nome === atual) return;
    atual = nome;
    const instante = video.currentTime; // todos os vídeos têm a mesma coreografia: trocar de tema não pula
    video.poster = `/leve/${nome}.webp`;
    video.src = `/leve/${nome}.mp4`;
    video.currentTime = instante;
    if (!pausado) tocar();
  }
  emPe.addEventListener('change', atualizar);
  caixa.append(video);
  atualizar();

  /** O texto tem prioridade: se a luz cairia em cima de alguma linha, o vídeo cresce até ela passar para o lado livre, à direita e, se não bastar (ou em pé), no alto. */
  function enquadrar() {
    const { largura, altura, centro: [cx, cy] } = FORMATOS[emPe.matches ? 'retrato' : 'paisagem'], { clientWidth: l, clientHeight: a } = caixa;
    const topo = texto.parentElement.getBoundingClientRect().top; // a conta não depende da rolagem
    const linhas = [...texto.children].map((f) => f.getBoundingClientRect()).filter((r) => r.width && r.height);
    const livre = ([kl, ka]) => {
      const x = cx * kl * l, y = topo + a - (1 - cy) * ka * a, raio = LUZ * Math.max(kl * l / largura, ka * a / altura);
      return linhas.every((r) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)) >= raio);
    };
    const opcoes = [...(emPe.matches ? [] : PASSOS.map((k) => [k, 1])), ...PASSOS.map((k) => [emPe.matches ? 1 : PASSOS.at(-1), k])];
    const [kl, ka] = opcoes.find(livre) ?? opcoes.at(-1);
    video.style.width = `${kl * 100}%`; video.style.height = `${ka * 100}%`;
  }
  const ro = new ResizeObserver(enquadrar);
  for (const e of [caixa, ...texto.children]) ro.observe(e);

  return {
    atualizar,
    pausar(sim) { if (sim === pausado) return; pausado = sim; if (sim) video.pause(); else tocar(); },
    destroy() { emPe.removeEventListener('change', atualizar); ro.disconnect(); video.pause(); video.remove(); },
  };
}
