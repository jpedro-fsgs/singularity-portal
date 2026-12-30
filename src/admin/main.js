// Painel do dono (/admin, na porta que só ele alcança) — ponto de entrada. Só em português, com os textos aqui mesmo. O site não carrega nada daqui.
import '../app/base.js';
import './estilo.css';

import { observarBordas } from '../alvorada/js/alvorada.js';
import { textos } from '../app/i18n.js';
import { ligarTema } from '../app/tema.js';
import { telaGeral } from './geral.js';
import { telaLlm } from './llm.js';
import { telaOrbitas } from './orbitas.js';
import { telaPagina } from './pagina.js';

const $ = (s) => document.querySelector(s);
const conteudo = $('#conteudo'), barra = $('#barra');

// endereço → tela. Cada uma devolve { elemento, ir(rota), sair? }; ir() é chamado quando o endereço muda sem sair da tela
const TELAS = { '': { nome: 'visão geral', criar: telaGeral }, orbitas: { nome: 'órbitas', criar: telaOrbitas }, pagina: { nome: 'página', criar: telaPagina }, llm: { nome: 'LLM', criar: telaLlm } };
let atual = null;

/** "#/orbitas?busca=mel" → { tela: 'orbitas', resto: [], filtros } */
function lerEndereco() {
  const [caminho, consulta] = location.hash.replace(/^#\/?/, '').split('?');
  const [tela, ...resto] = caminho.split('/');
  return { tela: Object.hasOwn(TELAS, tela) ? tela : '', resto, filtros: new URLSearchParams(consulta) };
}

function mostrar({ focar = true } = {}) {
  const rota = lerEndereco();
  if (atual?.tela === rota.tela) { atual.ir(rota); return; }
  const { nome, criar } = TELAS[rota.tela];
  document.title = `${nome} · painel`;
  for (const a of barra.querySelectorAll('.alv-barra__janela[href]')) {
    const esta = a.getAttribute('href') === `#/${rota.tela}`;
    if (esta) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    if (esta) barra.scrollLeft = a.offsetLeft - (barra.clientWidth - a.offsetWidth) / 2; // no celular, a barra rola para o lado
  }
  atual?.sair?.();
  atual = { tela: rota.tela, ...criar(rota) };
  conteudo.replaceChildren(atual.elemento);
  scrollTo(0, 0);
  if (focar) conteudo.querySelector('h1').focus({ preventScroll: true });
}

observarBordas();
ligarTema($('#tema'), textos('pt').tema);
$('#pular').addEventListener('click', () => conteudo.querySelector('h1').focus());
addEventListener('hashchange', () => mostrar());
mostrar({ focar: false });
