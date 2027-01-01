// O começo de cada página do site: o idioma de quem chegou, o conteúdo que está no ar e os textos nos lugares marcados do HTML.
import { BLOCOS, CABECAS } from './blocos.js';
import { montarConteudo, mudancasDoRascunho, mudancasNoAr } from './conteudo.js';
import { el } from './dom.js';
import { detectarIdioma } from './i18n.js';

const endereco = new URLSearchParams(location.search);
const { dataset } = document.documentElement; // `idioma`: o que o servidor escolheu, quando a página já veio preenchida por ele (server/html.js)
export const idioma = dataset.idioma ?? detectarIdioma();
/** O dono está conferindo o que ainda não publicou (ver src/admin/). Nada do que ele fizer aqui conta. */
export const previa = endereco.has('previa');

let noAr = mudancasNoAr();
if (import.meta.env.DEV) noAr = await fetch('/api/mudancas').then((r) => r.json()).catch(() => ({})); // o Vite não põe no HTML
const mudancas = previa ? { ...noAr, ...mudancasDoRascunho() } : noAr;
const conteudo = { ...montarConteudo(mudancas, idioma), idioma };
export const { t, identidade, captchas } = conteudo;

if (previa || !dataset.idioma) { // a prévia do dono e o Vite do npm run dev: os textos entram agora
  const pegar = (chave) => chave.split('.').reduce((o, k) => o?.[k], t), { titulo, descricao } = CABECAS[dataset.pagina](conteudo);
  document.documentElement.lang = t.htmlLang;
  document.title = titulo;
  document.querySelector('meta[name="description"]').content = descricao;
  document.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = pegar(n.dataset.i18n); });
  document.querySelectorAll('[data-i18n-rotulo]').forEach((n) => n.setAttribute('aria-label', pegar(n.dataset.i18nRotulo)));
  document.querySelectorAll('[data-janela]').forEach((a) => { const i = Number(a.dataset.janela); a.textContent = `${i}:${t.nav[i]}`; });
  document.querySelectorAll('[data-bloco]').forEach((n) => n.replaceChildren(...BLOCOS[n.dataset.bloco](el, conteudo)));
}

// de uma página à outra, o idioma do endereço e a prévia do dono continuam
const levar = new URLSearchParams([...endereco].filter(([nome]) => nome === 'lang' || nome === 'previa')).toString();
if (levar) document.querySelectorAll('a[href^="/"]').forEach((a) => { a.search = levar; });
