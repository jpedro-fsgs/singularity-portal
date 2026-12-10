// Backend simulado, usado quando VITE_API_URL não está definido.
// Imita o contrato da API (ver README): normalização, dedup por sinônimo, cache,
// limite de 3 criações por hora e geração de geometria em JSON declarativo.
// O "universo" e o cache ficam no localStorage deste navegador.

const PI = Math.PI;

// Sinônimos → conceito base (o servidor real usa embeddings; aqui é um dicionário).
const SINONIMOS = {
  melancia: ['melancia', 'watermelon', 'sandía', 'sandia', '西瓜'],
  carro: ['carro', 'automóvel', 'automovel', 'car', 'auto', 'automobile', 'coche', '汽车', '车', '轿车'],
  casa: ['casa', 'house', 'home', 'lar', 'hogar', '房子', '家', '房屋'],
  arvore: ['árvore', 'arvore', 'tree', 'árbol', 'arbol', '树', '树木'],
  foguete: ['foguete', 'rocket', 'cohete', '火箭'],
  xicara: ['xícara', 'xicara', 'caneca', 'cup', 'mug', 'taza', '杯子', '杯'],
  cadeira: ['cadeira', 'chair', 'silla', '椅子'],
  luz: ['luz', 'light', 'lâmpada', 'lampada', 'lamp', 'bulb', 'lightbulb', 'bombilla', '光', '灯', '灯泡'],
  violao: ['violão', 'violao', 'guitarra', 'guitar', '吉他'],
  livro: ['livro', 'book', 'libro', '书'],
  estrela: ['estrela', 'star', 'estrella', '星星', '星'],
  planeta: ['planeta', 'planet', '行星', '星球'],
  coracao: ['coração', 'coracao', 'heart', 'corazón', 'corazon', '心'],
};
const ROTULOS = {
  melancia: { pt: 'melancia', en: 'watermelon', es: 'sandía', 'zh-Hans': '西瓜' },
  carro: { pt: 'carro', en: 'car', es: 'coche', 'zh-Hans': '汽车' },
  casa: { pt: 'casa', en: 'house', es: 'casa', 'zh-Hans': '房子' },
  arvore: { pt: 'árvore', en: 'tree', es: 'árbol', 'zh-Hans': '树' },
  foguete: { pt: 'foguete', en: 'rocket', es: 'cohete', 'zh-Hans': '火箭' },
  xicara: { pt: 'xícara', en: 'cup', es: 'taza', 'zh-Hans': '杯子' },
  cadeira: { pt: 'cadeira', en: 'chair', es: 'silla', 'zh-Hans': '椅子' },
  luz: { pt: 'luz', en: 'light', es: 'luz', 'zh-Hans': '光' },
  violao: { pt: 'violão', en: 'guitar', es: 'guitarra', 'zh-Hans': '吉他' },
  livro: { pt: 'livro', en: 'book', es: 'libro', 'zh-Hans': '书' },
  estrela: { pt: 'estrela', en: 'star', es: 'estrella', 'zh-Hans': '星星' },
  planeta: { pt: 'planeta', en: 'planet', es: 'planeta', 'zh-Hans': '行星' },
  coracao: { pt: 'coração', en: 'heart', es: 'corazón', 'zh-Hans': '心' },
};

const estrela = (n, r1, r2) => Array.from({ length: n * 2 }, (_, i) => { const a = i / (n * 2) * PI * 2 + PI / 2, r = i % 2 ? r2 : r1; return [Math.cos(a) * r, Math.sin(a) * r]; });
const coracao = () => Array.from({ length: 24 }, (_, i) => { const t = i / 24 * PI * 2; return [16 * Math.sin(t) ** 3 / 18, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 18]; });

const RECEITAS = {
  melancia: [
    { tipo: 'esfera', raio: 1, segmentos: 14, escala: [1.25, 1, 1] },
    { tipo: 'cilindro', raioTopo: 0.04, raioBase: 0.06, altura: 0.25, segmentos: 5, pos: [1.25, 0.1, 0], rot: [0, 0, -1.2] },
  ],
  carro: [
    { tipo: 'caixa', dim: [2.4, 0.5, 1.1], pos: [0, 0.35, 0] },
    { tipo: 'caixa', dim: [1.3, 0.45, 1], pos: [-0.1, 0.82, 0] },
    ...[[-0.8, 0.55], [0.8, 0.55], [-0.8, -0.55], [0.8, -0.55]].map(([x, z]) => ({ tipo: 'cilindro', raioTopo: 0.28, raioBase: 0.28, altura: 0.2, segmentos: 10, pos: [x, 0.1, z], rot: [PI / 2, 0, 0] })),
  ],
  casa: [
    { tipo: 'caixa', dim: [1.6, 1.1, 1.3], pos: [0, 0.55, 0] },
    { tipo: 'cone', raio: 1.25, altura: 0.8, segmentos: 4, pos: [0, 1.5, 0], rot: [0, PI / 4, 0] },
    { tipo: 'caixa', dim: [0.35, 0.6, 0.05], pos: [0, 0.3, 0.66] },
  ],
  arvore: [
    { tipo: 'cilindro', raioTopo: 0.12, raioBase: 0.18, altura: 1, segmentos: 6, pos: [0, 0.5, 0] },
    { tipo: 'cone', raio: 0.8, altura: 1.1, segmentos: 7, pos: [0, 1.4, 0] },
    { tipo: 'cone', raio: 0.6, altura: 0.9, segmentos: 7, pos: [0, 1.95, 0] },
  ],
  foguete: [
    { tipo: 'cilindro', raioTopo: 0.35, raioBase: 0.35, altura: 1.8, segmentos: 10 },
    { tipo: 'cone', raio: 0.35, altura: 0.7, segmentos: 10, pos: [0, 1.25, 0] },
    ...[0, 1, 2].map((i) => ({ tipo: 'extrusao', forma: [[0.3, -0.9], [0.75, -1.1], [0.3, -0.3]], profundidade: 0.04, rot: [0, i * 2 * PI / 3, 0] })),
  ],
  xicara: [
    { tipo: 'lathe', perfil: [[0, 0], [0.5, 0], [0.6, 0.2], [0.65, 0.9], [0.6, 0.9]], segmentos: 14 },
    { tipo: 'toro', raio: 0.28, tubo: 0.06, segmentos: 12, pos: [0.75, 0.45, 0], escala: [1, 1.2, 1] },
  ],
  cadeira: [
    { tipo: 'caixa', dim: [1, 0.1, 1], pos: [0, 0.8, 0] },
    { tipo: 'caixa', dim: [1, 1, 0.1], pos: [0, 1.35, -0.45] },
    ...[[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]].map(([x, z]) => ({ tipo: 'caixa', dim: [0.08, 0.8, 0.08], pos: [x, 0.4, z] })),
  ],
  luz: [
    { tipo: 'esfera', raio: 0.6, segmentos: 12, pos: [0, 0.9, 0] },
    { tipo: 'lathe', perfil: [[0.22, 0], [0.26, 0.1], [0.22, 0.2], [0.26, 0.3], [0.3, 0.42]], segmentos: 10 },
  ],
  violao: [
    { tipo: 'cilindro', raioTopo: 0.55, raioBase: 0.55, altura: 0.25, segmentos: 16, rot: [PI / 2, 0, 0], pos: [0, -0.5, 0] },
    { tipo: 'cilindro', raioTopo: 0.42, raioBase: 0.42, altura: 0.25, segmentos: 16, rot: [PI / 2, 0, 0], pos: [0, 0.25, 0] },
    { tipo: 'caixa', dim: [0.16, 1.4, 0.08], pos: [0, 1.1, 0] },
    { tipo: 'caixa', dim: [0.24, 0.3, 0.08], pos: [0, 1.95, 0] },
  ],
  livro: [
    { tipo: 'caixa', dim: [1.2, 1.6, 0.12], pos: [-0.62, 0, 0.1], rot: [0, 0.35, 0] },
    { tipo: 'caixa', dim: [1.2, 1.6, 0.12], pos: [0.62, 0, 0.1], rot: [0, -0.35, 0] },
  ],
  estrela: [{ tipo: 'extrusao', forma: estrela(5, 1, 0.42), profundidade: 0.3 }],
  planeta: [
    { tipo: 'esfera', raio: 0.8, segmentos: 14 },
    { tipo: 'toro', raio: 1.3, tubo: 0.02, segmentos: 24, rot: [PI / 2.4, 0, 0.2] },
    { tipo: 'toro', raio: 1.5, tubo: 0.02, segmentos: 24, rot: [PI / 2.4, 0, 0.2] },
  ],
  coracao: [{ tipo: 'extrusao', forma: coracao(), profundidade: 0.35 }],
};

function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Conceito desconhecido: composição determinística de primitivas (o LLM real faria melhor). */
function receitaProcedural(conceito) {
  const r = rng(hash(conceito));
  const tipos = ['caixa', 'esfera', 'cilindro', 'cone', 'toro'];
  const n = 2 + Math.floor(r() * 4);
  return Array.from({ length: n }, (_, i) => {
    const tipo = tipos[Math.floor(r() * tipos.length)];
    const pos = i === 0 ? [0, 0, 0] : [(r() - 0.5) * 1.6, (r() - 0.5) * 1.6, (r() - 0.5) * 1.6];
    const rot = [r() * PI, r() * PI, 0];
    const k = 0.3 + r() * 0.7;
    return { tipo, pos, rot, dim: [k, k * (0.5 + r()), k], raio: k * 0.7, raioTopo: k * 0.3, raioBase: k * 0.6, altura: k * 1.4, tubo: k * 0.15, segmentos: 5 + Math.floor(r() * 7) };
  });
}

// ── Normalização ────────────────────────────────────────────────────────────
const ARTIGOS = /^(uma?s?|o|a|os|as|the|an?|some|unas?|unos?|el|la|los|las|un|一个|一只|一辆|一棵|一本|一颗|一杯|一把|个)\s*/i;
const META = /(emprego|trabalho|vaga|sal[aá]rio|dinheiro|namorad|aumento|job|money|salary|girlfriend|boyfriend|hire me|raise|trabajo|dinero|novi[oa]|sueldo|工作|钱|女朋友|男朋友|工资)/i;
const OBSCENO = /(porn|pornô|nude|nudes|pelad|sexo|\bsex\b|xxx|nazi|su[aá]stica|swastika|esv[aá]stica|色情|裸)/i;
const TECLADO = /(asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|wert|erty|rtyu|tyui|yuio|uiop|zxcv|xcvb|cvbn|vbnm)/i;

function ehGibberish(texto) {
  const t = texto.trim();
  if (t.length < 2) return true;
  if (/\p{Script=Han}/u.test(t)) return false;
  if (TECLADO.test(t)) return true;
  if (!/\p{L}/u.test(t)) return true;
  return t.split(/\s+/).some((p) => {
    const w = p.toLowerCase().replace(/[^\p{L}]/gu, '');
    return (w.length >= 4 && !/[aeiouyáéíóúâêôãõàü]/.test(w)) || /[^aeiouyáéíóúâêôãõàü\s]{5,}/.test(w) || /(.)\1{3,}/.test(w);
  });
}

function conceitoBase(texto) {
  const limpo = texto.toLowerCase().normalize('NFC').replace(/[.!?,;:"'“”…]+/g, ' ').trim();
  // detalhado demais → conceito base: procura qualquer sinônimo conhecido no texto
  for (const [base, lista] of Object.entries(SINONIMOS)) {
    for (const s of lista) {
      const re = /\p{Script=Han}/u.test(s) ? new RegExp(s) : new RegExp(`(^|[^\\p{L}])${s}([^\\p{L}]|$)`, 'u');
      if (re.test(limpo)) return { id: base, conhecido: true };
    }
  }
  const semArtigo = limpo.replace(ARTIGOS, '');
  const palavra = /\p{Script=Han}/u.test(semArtigo) ? semArtigo.slice(0, 6) : semArtigo.split(/\s+/)[0];
  return { id: palavra || limpo, conhecido: false };
}

// ── Armazenamento local ─────────────────────────────────────────────────────
const SETE_DIAS = 7 * 24 * 3600 * 1000;
const MAX_OBJETOS = 100;
const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch { return padrao; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* cota cheia: segue sem persistir */ } };

function universoVivo() {
  const agora = Date.now();
  const lista = ler('sp:universo', []).filter((o) => agora - o.criadoEm < SETE_DIAS).slice(-MAX_OBJETOS);
  gravar('sp:universo', lista);
  return lista;
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export const apiSimulada = {
  async universo() { await espera(60); return universoVivo(); },

  async objeto(id) { await espera(30); return universoVivo().find((o) => o.id === id) || null; },

  async normalizar(texto, idioma) {
    await espera(350 + Math.random() * 400);
    if (OBSCENO.test(texto)) return { status: 'obsceno' };
    if (META.test(texto)) return { status: 'meta' };
    if (ehGibberish(texto)) return { status: 'gibberish' };
    const { id, conhecido } = conceitoBase(texto);
    const rotulo = conhecido ? ROTULOS[id][idioma] : id;
    // já existe no espaço? (cache hit não conta no limite)
    const noEspaco = universoVivo().find((o) => o.conceito === id);
    if (noEspaco) return { status: 'cache', objeto: noEspaco, rotulo };
    const cache = ler('sp:cache', {});
    if (cache[id]) {
      const objeto = { ...cache[id], id: `${id}-${Date.now().toString(36)}`, criadoEm: Date.now() };
      gravar('sp:universo', [...universoVivo(), objeto].slice(-MAX_OBJETOS));
      return { status: 'cache', objeto, rotulo };
    }
    const hora = Date.now() - 3600 * 1000;
    const criacoes = ler('sp:criacoes', []).filter((t) => t > hora);
    if (criacoes.length >= 3) return { status: 'limite_ip' };
    gravar('sp:criacoes', [...criacoes, Date.now()]);
    return { status: 'ok', conceito: id, rotulo };
  },

  async gerar(conceito, rotulo) {
    await espera(2000 + Math.random() * 3000); // ~2–5 s, como o LLM
    const partes = RECEITAS[conceito] || receitaProcedural(conceito);
    const objeto = { id: `${conceito}-${Date.now().toString(36)}`, conceito, rotulo, geometria: { partes }, criadoEm: Date.now() };
    gravar('sp:universo', [...universoVivo(), objeto].slice(-MAX_OBJETOS));
    const cache = ler('sp:cache', {}); cache[conceito] = { conceito, rotulo, geometria: objeto.geometria }; gravar('sp:cache', cache);
    return objeto;
  },
};
