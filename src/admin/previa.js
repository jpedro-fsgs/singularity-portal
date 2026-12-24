// Aviso no alto do site quando o dono abre a prévia (/?previa): mostra o rascunho deste navegador, que ninguém mais vê.
import { mudancasDoRascunho } from '../app/conteudo.js';
import { el } from '../app/dom.js';
import { IDIOMAS } from '../app/i18n.js';
import './previa.css';

export function avisar(idioma) {
  const ha = Object.keys(mudancasDoRascunho()).length;
  document.body.prepend(el('nav', { class: 'alv-barra previa', lang: 'pt-BR', 'aria-label': 'Prévia' },
    el('a', { class: 'alv-barra__janela', href: '/admin#/pagina', text: '← painel' }),
    el('span', { class: 'previa__aviso', text: ha ? 'prévia: só você vê' : 'prévia sem mudanças: já foram publicadas ou descartadas' }),
    ...IDIOMAS.map((i) => el('a', { class: 'alv-barra__janela', href: `/?previa&lang=${i}`, 'aria-current': i === idioma ? 'page' : null, text: i }))));
}
