// Os cartões de projeto. Além dos textos, cada um tem o link e o nome da pasta que aparece no alto dele.
import { el } from '../app/dom.js';
import { criarFichas, OUTROS } from './fichas.js';

/** "IA e MLOps" → "ia-e-mlops" */
const slugDe = (titulo) => titulo.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

export const criarProjetos = (tela) => criarFichas('projetos', {
  incluir: 'Novo projeto', remover: 'Remover projeto', semNome: 'Projeto sem nome', escondido: 'escondido',
  novo: () => ({ slug: '', link: '', visivel: true }),
  aoSair(projeto, lugar) { if (lugar === 'titulo.pt' && !projeto.slug) projeto.slug = slugDe(projeto.titulo.pt); },
  maisCampos: (projeto, ligar) => [el('div', { class: 'idiomas idiomas--longos' },
    ligar('link', { rotulo: OUTROS.link, ajuda: 'Sem link, o cartão é só leitura.', inputmode: 'url' }, () => projeto.link, (t) => { projeto.link = t; }),
    ligar('slug', { rotulo: OUTROS.slug, ajuda: 'No alto do cartão: ~/projetos/pasta.', spellcheck: 'false' }, () => projeto.slug, (t) => { projeto.slug = t.trim(); }))],
}, tela);
