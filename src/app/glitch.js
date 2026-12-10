// Glitch multilíngue da saudação: passa por vários idiomas e se fixa no do visitante.
import { GLITCH } from './i18n.js';

export function glitch(alvo, final, { duracao = 1700, passo = 65 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { alvo.textContent = final; return Promise.resolve(); }
  alvo.classList.add('glitchando');
  const t0 = performance.now();
  return new Promise((resolver) => {
    const id = setInterval(() => {
      const p = (performance.now() - t0) / duracao;
      if (p >= 1) {
        clearInterval(id);
        alvo.textContent = final;
        alvo.classList.remove('glitchando');
        resolver();
        return;
      }
      const fonte = GLITCH[Math.floor(Math.random() * GLITCH.length)];
      // na reta final, o texto certo vai se firmando da esquerda para a direita
      const n = Math.floor([...final].length * Math.max(0, (p - 0.55) / 0.45));
      alvo.textContent = [...final].slice(0, n).join('') + [...fonte].slice(n).join('');
    }, passo);
  });
}
