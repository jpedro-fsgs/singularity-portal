// De onde cada pessoa vê o sistema. As órbitas são as mesmas para todos (ver cena.js); o lugar de quem olha é sorteado a cada
// visita, e duas pessoas olhando ao mesmo tempo veem o mesmo instante de lados diferentes.
const GRAU = Math.PI / 180;
const ABAIXO = Math.sin(-35 * GRAU), ACIMA = Math.sin(50 * GRAU); // mais que isto, e só se veria o alto dos objetos, que são desenhados de frente

/** `a` e `b`, de 0 a 1, viram um lugar na esfera em volta da singularidade: { azimute, elevacao }, em radianos. Por igual em toda a faixa. */
export const pontoDeVista = (a, b) => ({ azimute: a * 2 * Math.PI, elevacao: Math.asin(ABAIXO + b * (ACIMA - ABAIXO)) });
/** O `b` que dá essa elevação: a dos testes, que precisam olhar sempre do mesmo lugar. */
export const paraElevacao = (elevacao) => (Math.sin(elevacao) - ABAIXO) / (ACIMA - ABAIXO);

export function sortearPonto() {
  const [a, b] = Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n / 2 ** 32);
  return pontoDeVista(a, b);
}
