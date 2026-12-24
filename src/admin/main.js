// Painel do dono (/admin) — ponto de entrada. Só em português, com os textos aqui mesmo. O site não carrega nada daqui.
import '../app/base.js';
import './estilo.css';

import { observarBordas } from '../alvorada/js/alvorada.js';
import { textos } from '../app/i18n.js';
import { ligarTema } from '../app/tema.js';
import { pedir, quandoPerderSessao } from './api.js';
import { telaEntrar } from './entrar.js';
import { telaGeral } from './geral.js';
import { telaLlm } from './llm.js';
import { telaOrbitas } from './orbitas.js';
import { telaPagina } from './pagina.js';
import { naoCarregou } from './pecas.js';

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

function moldura(dentro) { barra.hidden = $('#pular').hidden = !dentro; atual?.sair?.(); atual = null; }

function pedirSenha({ temSenha }) {
  moldura(false);
  document.title = 'painel · Singularity Portal';
  conteudo.replaceChildren(telaEntrar({ temSenha, aoEntrar() { moldura(true); mostrar(); } }));
  conteudo.querySelector('#senha').focus();
}

async function comecar() {
  try {
    const sessao = await pedir('GET', '/sessao');
    if (!sessao.dentro) { pedirSenha(sessao); return; }
    moldura(true);
    mostrar({ focar: false });
  } catch (e) { conteudo.replaceChildren(naoCarregou(e, comecar)); }
}

observarBordas();
ligarTema($('#tema'), textos('pt').tema);
$('#pular').addEventListener('click', () => conteudo.querySelector('h1').focus());
$('#sair').addEventListener('click', async () => { await pedir('DELETE', '/sessao').catch(() => {}); comecar(); });
quandoPerderSessao(() => { if (!barra.hidden) pedirSenha({ temSenha: true }); });
addEventListener('hashchange', () => { if (!barra.hidden) mostrar(); });
comecar();
