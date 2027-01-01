// Os CAPTCHAs: o que cada gesto pede, quais vêm com o site e a conferência do desenho de um que a IA criou.
// Aqui só há dados, e quem os transforma em tela é captcha.js. Um CAPTCHA novo é um destes gestos com outros textos e, se couber,
// outro desenho: nunca código. O servidor, o painel e a página usam este módulo.

/** Cada gesto imita um CAPTCHA de verdade. `opcoes`: quantas ele usa, [mínimo, máximo]. `painel: false`: só os do código o usam. */
export const GESTOS = {
  caixa: { nome: 'caixa de marcar', opcoes: [0, 0], dica: 'A pergunta é o que está escrito ao lado da caixa.' },
  grade: { nome: 'grade de quadrados', opcoes: [4, 9], dica: 'Uma opção por quadrado: 4, 6 ou 9 ficam melhor.' },
  palavra: { nome: 'palavra distorcida', opcoes: [1, 1], dica: 'A opção é a palavra que aparece torta.' },
  encaixe: { nome: 'peça que desliza', opcoes: [0, 0], desenho: true },
  giro: { nome: 'objeto para girar', opcoes: [0, 0], desenho: true },
  segurar: { nome: 'apertar e segurar', opcoes: [1, 1], dica: 'A opção é o que está escrito no botão.', desenho: true },
  ordem: { nome: 'clicar na ordem', opcoes: [3, 6], dica: 'As opções aparecem na ordem em que você escrever.' },
  quantidade: { nome: 'quantidade', opcoes: [1, 1], dica: 'A opção é o que se conta, no plural: “grãos”.' },
  escolha: { nome: 'uma resposta só', opcoes: [2, 5] },
  audio: { nome: 'gravação de áudio', opcoes: [0, 0], dica: 'A gravação é sempre de silêncio.' },
  pontuacao: { nome: 'análise invisível', opcoes: [0, 0], dica: 'O site finge medir a pessoa e dá 0,5.' },
  relato: { nome: 'resposta escrita', opcoes: [0, 0] },
  olho: { nome: 'olho que reage', opcoes: [2, 4], dica: 'Um olho é medido enquanto a pessoa responde.' },
  repetir: { nome: 'repetir a palavra', opcoes: [3, 6], dica: 'A primeira opção é a palavra. As outras são as perguntas, e a resposta a todas é a palavra.' },
  alavanca: { nome: 'alavanca', opcoes: [0, 0], painel: false },
};
export const GESTOS_DO_PAINEL = Object.keys(GESTOS).filter((g) => GESTOS[g].painel !== false);

/** Os que vêm com o site, na ordem do painel: o gesto e se começa ligado. Os textos estão em i18n.js, pelo `slug`. */
export const CAPTCHAS = [
  { slug: 'checkbox', gesto: 'caixa', ligado: true },
  { slug: 'qualia', gesto: 'grade', ligado: true },
  { slug: 'palavra', gesto: 'palavra', ligado: true },
  { slug: 'encaixe', gesto: 'encaixe', ligado: true },
  { slug: 'prumo', gesto: 'giro', ligado: true },
  { slug: 'instante', gesto: 'segurar', ligado: true },
  { slug: 'ordem', gesto: 'ordem', ligado: true },
  { slug: 'sorites', gesto: 'quantidade', ligado: true },
  { slug: 'silencio', gesto: 'audio', ligado: true },
  { slug: 'pontuacao', gesto: 'pontuacao', ligado: true },
  { slug: 'bonde', gesto: 'alavanca', ligado: true },
  { slug: 'russell', gesto: 'grade', ligado: true },
  // os da ficção
  { slug: 'voight', gesto: 'olho', ligado: true }, // Blade Runner
  { slug: 'baseline', gesto: 'repetir', ligado: true }, // Blade Runner 2049
  { slug: 'porta', gesto: 'segurar', ligado: true }, // 2001
  { slug: 'colher', gesto: 'giro', ligado: true }, // Matrix
  { slug: 'resposta', gesto: 'quantidade', ligado: true }, // O Guia do Mochileiro das Galáxias
  { slug: 'leis', gesto: 'ordem', ligado: true }, // Asimov
  { slug: 'babel', gesto: 'grade', ligado: true }, // Borges
  { slug: 'ovelhas', gesto: 'grade', ligado: true }, // Philip K. Dick
  // os de só ler e escolher: continuam à disposição no painel
  { slug: 'teseu', gesto: 'grade', ligado: false },
  { slug: 'quarto', gesto: 'escolha', ligado: false },
  { slug: 'sonho', gesto: 'escolha', ligado: false },
  { slug: 'berkeley', gesto: 'escolha', ligado: false },
  { slug: 'morcego', gesto: 'relato', ligado: false },
];
export const SLUGS = CAPTCHAS.map((c) => c.slug);
/** A lista como o painel a guarda. */
export const captchasOriginais = () => CAPTCHAS.map(({ slug, ligado }) => ({ slug, visivel: ligado }));

// ── desenhos: linhas num quadro de 100 por 100, com o y para baixo ───────
const LINHAS = 16, PONTOS = 24;
/** Os dos gestos que usam um, para quem não trouxe o seu, e os de CAPTCHAs do código, pelo `slug`. */
export const DESENHOS = {
  encaixe: [[[50, 12], [84, 78], [16, 78], [50, 12]], [[50, 12], [50, 58], [16, 78]], [[50, 58], [84, 78]]], // um tetraedro
  prumo: [[[36, 90], [64, 90], [60, 40], [40, 40], [36, 90]], [[40, 40], [50, 12], [60, 40]], [[30, 90], [70, 90]], [[44, 62], [56, 62], [56, 74], [44, 74], [44, 62]]], // uma torre
  instante: [[[25, 10], [75, 10]], [[25, 90], [75, 90]], [[30, 10], [30, 24], [50, 50], [30, 76], [30, 90]], [[70, 10], [70, 24], [50, 50], [70, 76], [70, 90]], [[38, 84], [50, 72], [62, 84]]], // uma ampulheta
  porta: [[[32, 6], [68, 6], [94, 32], [94, 68], [68, 94], [32, 94], [6, 68], [6, 32], [32, 6]], [[36, 16], [64, 16], [84, 36], [84, 64], [64, 84], [36, 84], [16, 64], [16, 36], [36, 16]], [[50, 16], [50, 40]], [[50, 60], [50, 84]], [[43, 40], [57, 40], [60, 50], [57, 60], [43, 60], [40, 50], [43, 40]], [[16, 50], [40, 50]], [[60, 50], [84, 50]]], // uma escotilha
  colher: [[[50, 4], [60, 9], [64, 20], [60, 32], [52, 39], [48, 39], [40, 32], [36, 20], [40, 9], [50, 4]], [[50, 9], [57, 20], [50, 33], [43, 20], [50, 9]], [[48, 39], [47, 88], [50, 96], [53, 88], [52, 39]]],
};
/** O desenho limpo, ou null se não serve: só passam números, dentro do quadro. */
export function lerDesenho(bruto) {
  if (!Array.isArray(bruto)) return null;
  const numero = (n) => (Number.isFinite(n) ? Math.round(Math.min(100, Math.max(0, n)) * 10) / 10 : null);
  const linhas = bruto.slice(0, LINHAS).map((linha) => (Array.isArray(linha) ? linha : []).slice(0, PONTOS)
    .map((p) => (Array.isArray(p) ? [numero(p[0]), numero(p[1])] : [null])).filter((p) => !p.includes(null))).filter((linha) => linha.length > 1);
  return linhas.length ? linhas : null;
}
