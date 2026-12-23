// Glitch multilíngue da saudação: passa por vários idiomas e se fixa no do visitante.
// O nome ao lado fica fixo: o espaço é sempre o da saudação final, que fica ali, invisível. As outras
// são desenhadas por cima, e as mais largas são apertadas até caber.
import { GLITCH } from './i18n.js';

export function glitch(alvo, final, { duracao = 1700, passo = 65, parado = false } = {}) {
  alvo.textContent = final;
  if (parado) return Promise.resolve();
  const letras = [...final], porCima = document.createElement('span'), resto = document.createElement('span');
  porCima.className = 'saudacao__outra';
  alvo.classList.add('glitchando');
  alvo.append(porCima);

  function sortear(p) {
    const fonte = GLITCH[Math.floor(Math.random() * GLITCH.length)];
    // na reta final, o texto certo vai se firmando da esquerda para a direita
    const n = Math.floor(letras.length * Math.max(0, (p - 0.55) / 0.45));
    resto.textContent = [...fonte].slice(n).join('');
    porCima.replaceChildren(letras.slice(0, n).join(''), resto);
    const sobra = alvo.offsetWidth - resto.offsetLeft;
    resto.style.transform = resto.offsetWidth > sobra ? `scaleX(${sobra / resto.offsetWidth})` : '';
  }

  const t0 = performance.now();
  sortear(0);
  return new Promise((resolver) => {
    const id = setInterval(() => {
      const p = (performance.now() - t0) / duracao;
      if (p < 1) { sortear(p); return; }
      clearInterval(id);
      porCima.remove();
      alvo.classList.remove('glitchando');
      resolver();
    }, passo);
  });
}
