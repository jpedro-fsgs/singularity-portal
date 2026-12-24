// A entrada do painel. A senha é uma só e nasce no terminal do servidor (server/senha.js).
import { el } from '../app/dom.js';
import { pedir } from './api.js';
import { cabecalho, campoDeTexto, discreto, ocupar, principal } from './pecas.js';

const comando = (texto) => el('code', { class: 'alv-comando alv-borda alv-borda--p', tabindex: '0' }, el('span', { class: 'alv-comando__cifrao', text: '$ ' }), texto);
const comoCriar = () => el('div', { class: 'entrar__comandos' }, comando('npm run senha'), el('p', { class: 'alv-ui-body-s', text: 'Com Docker:' }), comando('docker compose exec portal node server/senha.js'));

/** @param {{ temSenha: boolean, aoEntrar: () => void }} opcoes */
export function telaEntrar({ temSenha, aoEntrar }) {
  const senha = campoDeTexto({ id: 'senha', rotulo: 'Senha', type: 'password', autocomplete: 'current-password', spellcheck: 'false', autocapitalize: 'none', maxlength: '100' });
  const mostrar = discreto('Mostrar senha', { 'aria-pressed': 'false', onclick() {
    const aVista = senha.entrada.type === 'password';
    senha.entrada.type = aVista ? 'text' : 'password';
    mostrar.setAttribute('aria-pressed', String(aVista));
  } });
  const entrar = principal('Entrar no painel', { type: 'submit' });

  const formulario = el('form', { class: 'entrar__campos', novalidate: true, async onsubmit(ev) {
    ev.preventDefault();
    try {
      if (!senha.entrada.value.trim()) throw new Error('Cole ou digite a senha.');
      await ocupar(entrar.querySelector('button'), () => pedir('POST', '/sessao', { senha: senha.entrada.value }), 'Entrando…');
      aoEntrar();
    } catch (e) { senha.errar(e.message); senha.entrada.focus(); }
  } },
  el('input', { type: 'text', name: 'username', autocomplete: 'username', value: 'painel', hidden: true }), // o gerenciador de senhas quer um nome
  senha.elemento, el('div', { class: 'acoes-em-linha' }, entrar, mostrar));
  senha.entrada.addEventListener('input', () => senha.errar(''));

  return el('div', { class: 'entrar' }, cabecalho('sudo -i', 'Painel'),
    temSenha ? null : el('div', {}, el('p', { text: 'Falta criar a senha. Rode este comando no servidor e cole aqui a senha que aparecer:' }), comoCriar()),
    formulario,
    temSenha ? el('details', {}, el('summary', { text: 'Perdeu a senha?' }), el('p', { text: 'Rode este comando no servidor. Sai uma senha nova, e a antiga deixa de valer:' }), comoCriar()) : null);
}
