// O HTML como quem não roda JavaScript o lê: buscadores, prévias de link e leitores de texto. Cada página sai no idioma pedido, com o
// que o dono publicou já no lugar. O navegador recebe a mesma página e não precisa preenchê-la de novo (ver src/app/abrir.js).
import { BLOCOS, CABECAS } from '../src/app/blocos.js';
import { montarConteudo } from '../src/app/conteudo.js';
import { ENDERECOS, escolherIdioma, idiomaDoCaminho, IDIOMAS } from '../src/app/i18n.js';

export const escapar = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** A `el` de src/app/dom.js, que aqui devolve HTML em vez de um elemento. Todo texto solto é escapado. */
class Pronto { constructor(html) { this.html = html; } }
const juntar = (filhos) => filhos.filter((f) => f != null && f !== false).map((f) => (f instanceof Pronto ? f.html : escapar(f))).join('');
export function el(tag, { text, ...attrs } = {}, ...filhos) {
  const dentro = Object.entries(attrs).filter(([, v]) => v != null && v !== false).map(([k, v]) => ` ${k}="${v === true ? '' : escapar(v)}"`).join('');
  return new Pronto(`<${tag}${dentro}>${text == null ? '' : escapar(text)}${juntar(filhos)}</${tag}>`);
}

// ── endereços ────────────────────────────────────────────────────────────
/** As páginas que os buscadores podem mostrar, sem o idioma, que vem na frente: "/en/privacidade". */
const PAGINAS = { portfolio: '/', privacidade: '/privacidade' };
export const enderecoDe = (pagina, idioma) => `${ENDERECOS[idioma]}${PAGINAS[pagina]}`.replace(/(.)\/$/, '$1');
/** Onde o site mora ("https://exemplo.com"), como o Vite escreveu na montagem. Vazio, se URL_DO_SITE não foi definido. */
export const lerSite = (html) => /<link rel="canonical" href="(https?:\/\/[^"]+?)\/?(?:\/privacidade)?">/.exec(html)?.[1] ?? '';
/** O mesmo endereço em cada idioma. O da raiz serve também a quem fala outro: lá, a página segue o navegador. */
const versoes = (site, pagina) => [...IDIOMAS.map((idioma) => [idioma, site + enderecoDe(pagina, idioma)]), ['x-default', site + enderecoDe(pagina, 'pt')]];

/**
 * O idioma de quem pede: o de ?lang=, o do endereço ("/en"), o do navegador. Um robô costuma não dizer nenhum, e lê em português.
 * `negociado`: a resposta depende do cabeçalho, e um cache no caminho precisa saber.
 */
export function idiomaDoPedido({ url, headers }) {
  const [caminho, busca] = url.split('?'), forcado = new URLSearchParams(busca).get('lang'), doCaminho = idiomaDoCaminho(caminho);
  if (forcado || doCaminho) return { idioma: forcado ? escolherIdioma([forcado]) : doCaminho, prefixo: ENDERECOS[doCaminho] ?? '', negociado: false };
  const aceitos = (headers['accept-language'] ?? '').split(',').map((parte) => { const [nome, q] = parte.trim().split(/\s*;\s*q=/); return { nome, q: q === undefined ? 1 : Number(q) || 0 }; })
    .filter(({ nome, q }) => nome && nome !== '*' && q > 0).sort((a, b) => b.q - a.q).map(({ nome }) => nome);
  return { idioma: aceitos.length ? escolherIdioma(aceitos) : 'pt', prefixo: '', negociado: true };
}

// ── a página ─────────────────────────────────────────────────────────────
const VAZIO = (atributo) => new RegExp(`(<[a-z0-9]+\\b[^>]*\\s${atributo}="([^"]+)"[^>]*>)(?=</)`, 'g'); // um elemento marcado, ainda sem nada dentro

/** `mudancas`: as que o visitante pode ver. `fatos`: só na de privacidade (ver server/privacidade.js). */
export function preencher(html, { mudancas, idioma, prefixo, fatos }) {
  const conteudo = { ...montarConteudo(mudancas, idioma), idioma, fatos }, { t, identidade, pagina } = conteudo;
  const qual = /<html[^>]* data-pagina="([^"]+)"/.exec(html)[1], { titulo, descricao } = CABECAS[qual](conteudo), site = lerSite(html);
  const pegar = (chave) => chave.split('.').reduce((o, k) => o?.[k], t);
  const noMeta = (nome, valor) => [new RegExp(`(<meta (?:name|property)="${nome}" content=")[^"]*`), (_, antes) => antes + escapar(valor)];
  const trocas = [
    [/<html lang="[^"]*"/, () => `<html lang="${t.htmlLang}" data-idioma="${idioma}"`],
    [/(?<=<title>)[^<]*/, () => escapar(titulo)],
    noMeta('description', descricao),
    noMeta('og:title', pagina.previaTitulo),
    noMeta('og:description', idioma === 'pt' ? pagina.previaDescricao : descricao), // a da prévia só existe em português
    ...(pagina.previaImagem ? [ // a do dono pode ter outro tamanho, e o texto da original fala dela
      noMeta('og:image', pagina.previaImagem), noMeta('og:image:alt', identidade.completo), [/<meta property="og:image:(?:width|height)"[^>]*>\n/g, () => ''],
    ] : []),
    noMeta('og:url', site + enderecoDe(qual, idioma)),
    [/<link rel="canonical"[^>]*>/, () => [`<link rel="canonical" href="${escapar(site + enderecoDe(qual, idioma))}">`,
      ...versoes(site, qual).map(([lingua, href]) => `<link rel="alternate" hreflang="${lingua}" href="${escapar(href)}">`)].join('\n')],
    [VAZIO('data-i18n'), (_, abre, chave) => abre + escapar(pegar(chave))],
    [VAZIO('data-janela'), (_, abre, i) => `${abre}${i}:${escapar(t.nav[i])}`],
    [VAZIO('data-bloco'), (_, abre, nome) => abre + juntar(BLOCOS[nome](el, conteudo))],
    [/ data-i18n-rotulo="([^"]+)"/g, (marca, chave) => `${marca} aria-label="${escapar(pegar(chave))}"`],
    [/(<a [^>]*href=")\/(?=(?:privacidade)?["#])/g, (_, antes) => `${antes}${prefixo}/`], // quem veio por /en continua em /en
    [/(?<=<a [^>]*href="\/(?:en|es|zh))\/(?=["#])/g, () => ''],
  ];
  if (Object.keys(mudancas).length) trocas.push(['</head>', () => `<meta name="sp:mudancas" content="${escapar(JSON.stringify(mudancas))}">\n</head>`]);
  return trocas.reduce((pronto, [onde, como]) => pronto.replace(onde, como), html);
}

// ── o que se diz aos buscadores ──────────────────────────────────────────
/** Só a API fica de fora: um robô que roda o site contaria visitas. O painel nem existe na porta que eles veem. */
export const robots = (site) => ['User-agent: *', 'Disallow: /api/', ...(site ? ['', `Sitemap: ${site}/sitemap.xml`] : []), ''].join('\n');

export const mapaDoSite = (site) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${Object.keys(PAGINAS).flatMap((pagina) => IDIOMAS.map((idioma) => `<url><loc>${escapar(site + enderecoDe(pagina, idioma))}</loc>
${versoes(site, pagina).map(([lingua, href]) => `  <xhtml:link rel="alternate" hreflang="${lingua}" href="${escapar(href)}"/>`).join('\n')}
</url>`)).join('\n')}
</urlset>
`;
