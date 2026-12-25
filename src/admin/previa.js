// Aviso no alto do site quando o dono abre a prévia (/?previa ou /privacidade?previa): mostra o rascunho deste navegador, que ninguém mais vê.
import { mudancasDoRascunho } from '../app/conteudo.js';
import { el } from '../app/dom.js';
import { IDIOMAS } from '../app/i18n.js';
import './previa.css';

/** `simulada`: { visitas, topo }, só no portfólio. A frase que recebe a pessoa muda a cada visita (ver src/app/recepcao.js), e daqui dá para passar por todas. */
export function avisar(idioma, simulada = null) {
  const ha = Object.keys(mudancasDoRascunho()).length;
  function link(texto, mudanca, attrs = {}) {
    const { lang, visitas, topo } = { lang: idioma, ...simulada, ...mudanca };
    return el('a', { class: 'alv-barra__janela', href: `${location.pathname}?previa&lang=${lang}${simulada ? `&visita=${visitas}` : ''}${topo ? '&topo' : ''}`, text: texto, ...attrs });
  }
  const atual = (sim) => ({ 'aria-current': sim ? 'page' : null });
  function passarPelasVisitas({ visitas, topo }) {
    return [
      visitas > 1 && link('←', { visitas: visitas - 1 }, { 'aria-label': 'Visita anterior' }),
      el('span', { class: 'previa__aviso', text: `${visitas}ª visita` }),
      link('→', { visitas: visitas + 1 }, { 'aria-label': 'Próxima visita' }),
      link('42ª', { visitas: 42 }),
      link('quem mais vem', { topo: !topo, visitas: Math.max(visitas, 10) }, atual(topo)),
    ];
  }
  document.body.prepend(el('nav', { class: 'alv-barra previa', lang: 'pt-BR', 'aria-label': 'Prévia' },
    el('a', { class: 'alv-barra__janela', href: '/admin#/pagina', text: '← painel' }),
    el('span', { class: 'previa__aviso', text: ha ? 'prévia: só você vê' : 'prévia sem mudanças: já foram publicadas ou descartadas' }),
    ...IDIOMAS.map((lang) => link(lang, { lang }, atual(lang === idioma))),
    ...(simulada ? passarPelasVisitas(simulada) : [])));
}
