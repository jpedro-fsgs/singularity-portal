// A IA do painel, na tela LLM: a chave do OpenCode Go que traduz, sugere textos e cria CAPTCHAs e objetos. Não é a que atende os visitantes.
import { el } from '../app/dom.js';
import { pedir } from './api.js';
import { campoDeTexto, custo, naoCarregou, ocupar, secundario, subtitulo } from './pecas.js';

const PRAZO = 60_000;
const ORIGENS = {
  painel: (fim) => `Usa a chave guardada aqui (…\u2060${fim}).`,
  env: (fim) => `Usa a chave do .env do servidor (…\u2060${fim}).`,
  site: (fim) => `Usa a mesma chave do LLM do site, que já é do OpenCode Go (…\u2060${fim}).`,
  simulado: () => 'Sem chave: as respostas são inventadas, de graça, porque o site também está no modo simulado.',
  nenhuma: () => 'Sem chave: o painel não traduz, não sugere e não cria nada.',
};

/** `criarRecado` e `porques` são os da tela (ver llm.js). */
export function criarIaDoPainel({ criarRecado, porques }) {
  const situacao = el('p', { class: 'alv-ui-body-s' }), recado = criarRecado();
  const chave = campoDeTexto({ id: 'ia-chave', rotulo: 'Chave do OpenCode Go', type: 'password', maxlength: '4000', spellcheck: 'false', autocapitalize: 'none', 'data-1p-ignore': true, 'data-bwignore': true, 'data-lpignore': 'true', oninput: () => chave.errar('') });
  const modelo = campoDeTexto({ id: 'ia-modelo', rotulo: 'Modelo do painel', maxlength: '200', spellcheck: 'false', autocapitalize: 'none', oninput: () => modelo.errar('') });
  const salvar = secundario('Testar e guardar', { type: 'submit' });
  const esquecer = secundario('Esquecer a chave daqui', { async onclick() {
    try { ver(await ocupar(esquecer, () => pedir('DELETE', '/ia'))); recado.dizer('A chave saiu do servidor.'); chave.entrada.focus(); } catch (e) { recado.dizer(e.message, { erro: true }); }
  } });
  function ver(estado) {
    if (!estado) return;
    const temChave = ['painel', 'env', 'site'].includes(estado.origem);
    situacao.textContent = ORIGENS[estado.origem](estado.fim);
    chave.escrever(''); modelo.escrever(estado.modelo);
    chave.ajudar(temChave ? 'Deixe vazio para continuar com a que já vale.' : 'Crie uma no site do OpenCode e cole aqui. Ela fica no servidor, fora das cópias do banco.');
    modelo.ajudar(`O padrão é ${estado.padrao}.`);
    esquecer.hidden = estado.origem !== 'painel';
  }
  const form = el('form', { class: 'llm__parte', novalidate: true, async onsubmit(ev) {
    ev.preventDefault();
    if (!modelo.entrada.value.trim()) { modelo.errar('Escreva o nome do modelo.'); modelo.entrada.focus(); return; }
    recado.calar();
    try {
      const r = await ocupar(salvar, () => pedir('PUT', '/ia', { chave: chave.entrada.value, modelo: modelo.entrada.value.trim() }, PRAZO), 'Testando…');
      if (!r) return;
      ver(r);
      recado.dizer(`Deu certo${r.custo > 0 ? `, por ${custo(r.custo)}` : ''}. A IA do painel usa ${r.modelo}.`);
    } catch (e) {
      const { erro, porque } = e.corpo, campo = porque === 'chave' || ['falta_chave', 'chave_estranha'].includes(erro) ? chave : porque === 'nao_existe' || ['modelo_estranho', 'sem_preco'].includes(erro) ? modelo : null;
      const texto = porques[porque] ?? e.message;
      if (!campo) { recado.dizer(texto, { erro: true }); return; }
      campo.errar(texto); campo.entrada.focus();
    }
  } }, situacao, el('div', { class: 'idiomas idiomas--longos' }, chave.elemento, modelo.elemento), el('div', { class: 'acoes-em-linha' }, salvar, esquecer), recado.elemento);
  const elemento = el('section', { class: 'secao', 'aria-labelledby': 'ia-titulo' }, subtitulo('IA do painel', { id: 'ia-titulo' }),
    el('p', { class: 'alv-ui-body-s', text: 'Traduz e sugere textos, cria CAPTCHAs e desenha os objetos que você pede em Órbitas. Usa o OpenCode Go, à parte do LLM que atende os visitantes, e conta no mesmo teto do dia.' }), form);
  const carregar = async () => { try { ver(await pedir('GET', '/ia')); } catch (e) { form.replaceWith(naoCarregou(e, () => location.reload())); } };
  carregar();
  return elemento;
}
