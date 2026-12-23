// Versão leve: um vídeo curto em loop da órbita no lugar da cena 3D, gravado da própria cena por
// scripts/gravar-leve.js. Tema e posição da tela escolhem o arquivo; pausada, baixa só o pôster.
// H.264 porque até aparelho antigo decodifica por hardware; navegador sem ele fica com o pôster.
import { temaAtual } from '../alvorada/js/alvorada.js';

export function criarLeve(caixa, { pausada, aoSerBarrado }) {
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

  return {
    atualizar,
    pausar(sim) { if (sim === pausado) return; pausado = sim; if (sim) video.pause(); else tocar(); },
    destroy() { emPe.removeEventListener('change', atualizar); video.pause(); video.remove(); },
  };
}
