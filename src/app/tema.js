// O botão que troca entre os temas Noite e Dia, no site e no painel. Quem aplica o tema salvo antes da pintura é public/tema.js. O padrão é o Noite, que já vem no HTML: o do sistema não conta.
import { definirTema, temaAtual } from '../alvorada/js/alvorada.js';

/** @param {{ noite: string, dia: string }} nomes o que o botão diz em cada tema */
export function ligarTema(botao, nomes, aoMudar = () => {}) {
  const rotular = () => { botao.textContent = nomes[temaAtual()]; aoMudar(); };
  botao.addEventListener('click', () => {
    const novo = temaAtual() === 'noite' ? 'dia' : 'noite';
    definirTema(novo);
    try { localStorage.setItem('sp:tema', novo); } catch { /* segue sem lembrar */ }
    rotular();
  });
  rotular();
}
