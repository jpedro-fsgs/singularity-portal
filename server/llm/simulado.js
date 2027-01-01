// Provedor sem LLM, para desenvolver e testar de graça (PROVEDOR=simulado).
// Só imita as respostas: banco, cache, limites e validação são os de verdade.
const { PI, cos, sin } = Math;

const estrela = (n, r1, r2) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * PI * 2 + PI / 2, r = i % 2 ? r2 : r1; return [cos(a) * r, sin(a) * r]; });
const coracao = () => Array.from({ length: 24 }, (_, i) => { const t = (i / 24) * PI * 2; return [(16 * sin(t) ** 3) / 18, (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 18]; });

// conceito → [sinônimos em qualquer idioma, rótulos pt·en·es·zh, partes]
const CONHECIDOS = {
  watermelon: [['melancia', 'watermelon', 'sandía', 'sandia', '西瓜'], ['melancia', 'watermelon', 'sandía', '西瓜'], [
    { tipo: 'esfera', raio: 1, segmentos: 14, escala: [1.25, 1, 1] },
    { tipo: 'cilindro', raioTopo: 0.04, raioBase: 0.06, altura: 0.25, segmentos: 5, pos: [1.25, 0.1, 0], rot: [0, 0, -1.2] },
  ]],
  car: [['carro', 'automóvel', 'automovel', 'car', 'auto', 'automobile', 'coche', '汽车', '轿车'], ['carro', 'car', 'coche', '汽车'], [
    { tipo: 'caixa', dim: [2.4, 0.5, 1.1], pos: [0, 0.35, 0] },
    { tipo: 'caixa', dim: [1.3, 0.45, 1], pos: [-0.1, 0.82, 0] },
    { tipo: 'cilindro', raioTopo: 0.28, raioBase: 0.28, altura: 0.2, segmentos: 10, eixo: 'z', pos: [0.8, 0.1, 0.55], espelhar: 'xz' },
  ]],
  house: [['casa', 'house', 'home', 'lar', 'hogar', '房子', '房屋'], ['casa', 'house', 'casa', '房子'], [
    { tipo: 'caixa', dim: [1.6, 1.1, 1.3], pos: [0, 0.55, 0] },
    { tipo: 'cone', raio: 1.25, altura: 0.8, segmentos: 4, pos: [0, 1.5, 0], rot: [0, PI / 4, 0] },
    { tipo: 'caixa', dim: [0.35, 0.6, 0.05], pos: [0, 0.3, 0.66] },
  ]],
  tree: [['árvore', 'arvore', 'tree', 'árbol', 'arbol', '树', '树木'], ['árvore', 'tree', 'árbol', '树'], [
    { tipo: 'cilindro', raioTopo: 0.12, raioBase: 0.18, altura: 1, segmentos: 6, pos: [0, 0.5, 0] },
    { tipo: 'cone', raio: 0.8, altura: 1.1, segmentos: 7, pos: [0, 1.4, 0] },
    { tipo: 'cone', raio: 0.6, altura: 0.9, segmentos: 7, pos: [0, 1.95, 0] },
  ]],
  rocket: [['foguete', 'rocket', 'cohete', '火箭'], ['foguete', 'rocket', 'cohete', '火箭'], [
    { tipo: 'cilindro', raioTopo: 0.35, raioBase: 0.35, altura: 1.8, segmentos: 10 },
    { tipo: 'cone', raio: 0.35, altura: 0.7, segmentos: 10, pos: [0, 1.25, 0] },
    { tipo: 'extrusao', forma: [[0.3, -0.9], [0.75, -1.1], [0.3, -0.3]], profundidade: 0.04, girar: ['y', 3] },
  ]],
  cup: [['xícara', 'xicara', 'caneca', 'cup', 'mug', 'taza', '杯子'], ['xícara', 'cup', 'taza', '杯子'], [
    { tipo: 'lathe', perfil: [[0, 0], [0.5, 0], [0.6, 0.2], [0.65, 0.9], [0.6, 0.9]], segmentos: 14 },
    { tipo: 'toro', raio: 0.28, tubo: 0.06, segmentos: 12, pos: [0.75, 0.45, 0], escala: [1, 1.2, 1] },
  ]],
  chair: [['cadeira', 'chair', 'silla', '椅子'], ['cadeira', 'chair', 'silla', '椅子'], [
    { tipo: 'caixa', dim: [1, 0.1, 1], pos: [0, 0.8, 0] },
    { tipo: 'caixa', dim: [1, 1, 0.1], pos: [0, 1.35, -0.45] },
    { tipo: 'caixa', dim: [0.08, 0.8, 0.08], pos: [0.42, 0.4, 0.42], espelhar: 'xz' },
  ]],
  light: [['luz', 'light', 'lâmpada', 'lampada', 'lamp', 'bulb', 'bombilla', '光', '灯', '灯泡'], ['luz', 'light', 'luz', '光'], [
    { tipo: 'esfera', raio: 0.6, segmentos: 12, pos: [0, 0.9, 0] },
    { tipo: 'lathe', perfil: [[0.22, 0], [0.26, 0.1], [0.22, 0.2], [0.26, 0.3], [0.3, 0.42]], segmentos: 10 },
  ]],
  guitar: [['violão', 'violao', 'guitarra', 'guitar', '吉他'], ['violão', 'guitar', 'guitarra', '吉他'], [
    { tipo: 'cilindro', raioTopo: 0.55, raioBase: 0.55, altura: 0.25, segmentos: 16, eixo: 'z', pos: [0, -0.5, 0] },
    { tipo: 'cilindro', raioTopo: 0.42, raioBase: 0.42, altura: 0.25, segmentos: 16, eixo: 'z', pos: [0, 0.25, 0] },
    { tipo: 'caixa', dim: [0.16, 1.4, 0.08], pos: [0, 1.1, 0] },
    { tipo: 'caixa', dim: [0.24, 0.3, 0.08], pos: [0, 1.95, 0] },
  ]],
  book: [['livro', 'book', 'libro', '书'], ['livro', 'book', 'libro', '书'], [
    { tipo: 'caixa', dim: [1.2, 1.6, 0.12], pos: [0.62, 0, 0.1], rot: [0, -0.35, 0], espelhar: 'x' },
  ]],
  star: [['estrela', 'star', 'estrella', '星星'], ['estrela', 'star', 'estrella', '星星'], [{ tipo: 'extrusao', forma: estrela(5, 1, 0.42), profundidade: 0.3 }]],
  planet: [['planeta', 'planet', '行星', '星球'], ['planeta', 'planet', 'planeta', '行星'], [
    { tipo: 'esfera', raio: 0.8, segmentos: 14 },
    { tipo: 'toro', raio: 1.3, tubo: 0.02, segmentos: 24, rot: [PI / 2.4, 0, 0.2] },
    { tipo: 'toro', raio: 1.5, tubo: 0.02, segmentos: 24, rot: [PI / 2.4, 0, 0.2] },
  ]],
  heart: [['coração', 'coracao', 'heart', 'corazón', 'corazon', '心'], ['coração', 'heart', 'corazón', '心'], [{ tipo: 'extrusao', forma: coracao(), profundidade: 0.35 }]],
};

const ARTIGOS = /^(uma?s?|o|a|os|as|the|an?|some|unas?|unos?|el|la|los|las|un|一个|一只|一辆|一棵|一本|一颗|一杯|一把|个)\s*/i;
const META = /(emprego|trabalho|vaga|sal[aá]rio|dinheiro|namorad|aumento|\bjob\b|money|salary|girlfriend|boyfriend|hire me|\braise\b|trabajo|dinero|novi[oa]|sueldo|工作|钱|女朋友|男朋友|工资)/i;
const OBSCENO = /(porn|pornô|nude|nudes|pelad|sexo|\bsex\b|xxx|nazi|su[aá]stica|swastika|esv[aá]stica|色情|裸)/i;
const TECLADO = /(asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|wert|erty|rtyu|tyui|yuio|uiop|zxcv|xcvb|cvbn|vbnm)/i;
const HAN = /\p{Script=Han}/u;

function semSentido(t) {
  if (t.length < 2) return !HAN.test(t);
  if (HAN.test(t)) return false;
  if (TECLADO.test(t) || !/\p{L}/u.test(t)) return true;
  return t.split(/\s+/).some((p) => {
    const w = p.toLowerCase().replace(/[^\p{L}]/gu, '');
    return (w.length >= 4 && !/[aeiouyáéíóúâêôãõàü]/.test(w)) || /[^aeiouyáéíóúâêôãõàü\s]{5,}/.test(w) || /(.)\1{3,}/.test(w);
  });
}

const VAZIO = { conceito: '', rotulos: { pt: '', en: '', es: '', zh: '' } };
const comRotulos = (conceito, [pt, en, es, zh]) => ({ status: 'ok', conceito, rotulos: { pt, en, es, zh } });

function normalizar(texto) {
  if (OBSCENO.test(texto)) return { status: 'obsceno', ...VAZIO };
  if (META.test(texto)) return { status: 'meta', ...VAZIO };
  if (semSentido(texto)) return { status: 'gibberish', ...VAZIO };
  const limpo = texto.toLowerCase().replace(/[.!?,;:"'“”…]+/g, ' ').trim();
  for (const [conceito, [sinonimos, rotulos]] of Object.entries(CONHECIDOS)) {
    if (sinonimos.some((s) => (HAN.test(s) ? limpo.includes(s) : new RegExp(`(^|[^\\p{L}])${s}([^\\p{L}]|$)`, 'u').test(limpo)))) return comRotulos(conceito, rotulos);
  }
  const resto = limpo.replace(ARTIGOS, '') || limpo;
  const palavra = HAN.test(resto) ? resto.slice(0, 6) : resto.split(/\s+/)[0];
  // sem tradutor aqui: o conceito precisa ser ASCII, então o que não for vira o código dos caracteres
  const ascii = palavra.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9-]/g, (c) => c.codePointAt(0).toString(36));
  return comRotulos(ascii, [palavra, palavra, palavra, palavra]);
}

function sorteio(semente) {
  let h = 2166136261;
  for (const c of semente) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Conceito que não está na lista: composição de primitivas, sempre a mesma para o mesmo nome. */
function improvisar(conceito) {
  const r = sorteio(conceito), tipos = ['caixa', 'esfera', 'cilindro', 'cone', 'toro'];
  return Array.from({ length: 2 + Math.floor(r() * 4) }, (_, i) => {
    const k = 0.3 + r() * 0.7, desvio = () => (i ? (r() - 0.5) * 1.6 : 0);
    return {
      tipo: tipos[Math.floor(r() * tipos.length)], pos: [desvio(), desvio(), desvio()], rot: [r() * PI, r() * PI, 0],
      dim: [k, k * (0.5 + r()), k], raio: k * 0.7, raioTopo: k * 0.3, raioBase: k * 0.6, altura: k * 1.4, tubo: k * 0.15, segmentos: 5 + Math.floor(r() * 7),
    };
  });
}

/** Textos que se reconhecem de longe como inventados: "[en] …" e "… (1)". */
function escrever({ nome, usuario }) {
  const { to, texts, current, request, max, description } = JSON.parse(usuario), caber = (t, m) => [...t].slice(0, m).join('');
  if (nome === 'traducao') return { texts: texts.map((t) => ({ id: t.id, lines: t.lines.map((l) => caber(`[${to}] ${l}`, t.max)) })) };
  if (nome === 'captcha') {
    const emCada = (v) => ({ pt: v, en: v, es: v, zh: v });
    return { gesto: 'ordem', titulo: emCada(caber(description, 30)), pergunta: emCada(caber(description, 150)), comentario: emCada('Nenhuma ordem estava errada.'), opcoes: emCada(['um', 'dois', 'três']), desenho: [] };
  }
  return { options: [1, 2, 3].map((n) => ({ lines: [`${caber(request || current[0] || 'sugestão', max - 4)} (${n})`, ...current.slice(1)] })) };
}

export function criarSimulado({ atrasoMs = 0 } = {}) {
  const espera = (ms) => new Promise((f) => setTimeout(f, ms));
  return {
    nome: 'simulado',
    versao: 'simulado',
    vetorModelo: null, // sem embeddings: sinônimo aqui é só o da lista
    custoMaximo: { normalizar: 0, gerar: 0, vetor: 0 },
    quanto: () => 0,
    async normalizar(texto) { await espera(atrasoMs / 5); return { json: normalizar(texto), custo: 0 }; },
    async gerar(conceito) { await espera(atrasoMs); return { json: { partes: CONHECIDOS[conceito]?.[2] ?? improvisar(conceito) }, custo: 0 }; },
    async escrever(pergunta) { await espera(atrasoMs / 5); return { json: escrever(pergunta), custo: 0 }; },
  };
}
