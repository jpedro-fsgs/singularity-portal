// Quem chega: a frase conforme quantas vezes a pessoa já veio e, no rodapé, o aviso de que o site conta, com a saída para
// quem não quer. Os textos estão em i18n.js, e o dono os muda no painel.
import { api } from './api.js';

const MUITAS = 10; // visitas

function lista(recepcao, { visitas, topo }) {
  if (visitas === 42) return recepcao.quarentaEDois; // a resposta vem antes de tudo mais
  if (topo) return recepcao.topo;
  return visitas >= MUITAS ? recepcao.muitas : visitas > 1 ? recepcao.volta : recepcao.primeira;
}

/**
 * `visita`: { visitas, topo }. Quem volta lê a frase seguinte da lista, e recarregar a página não a troca. Quem chega pela primeira vez lê uma por sorteio.
 * `nome`: o do objeto da pessoa, se está em órbita. Sem ele, as frases que citam {objeto} ficam de fora.
 */
export function escolherFrase(recepcao, visita, nome = null, sorteio = Math.random()) {
  const frases = lista(recepcao, visita).filter((frase) => nome || !frase.includes('{objeto}'));
  const qual = visita.visitas > 1 ? visita.visitas % frases.length : Math.floor(sorteio * frases.length);
  return frases[qual].replaceAll('{n}', visita.visitas).replaceAll('{objeto}', () => nome);
}

/**
 * Conta a visita e recebe a pessoa. `simulada`: { visitas, topo }, na prévia do dono, que não conta.
 * Devolve os objetos que ela criou, como o servidor lembra, do mais novo ao mais antigo: [{ id, rotulos }], com id null nos que saíram de órbita.
 */
export async function receber({ t, idioma, simulada, aoEsquecer }) {
  if (!simulada && !navigator.cookieEnabled) return []; // sem cookie, não há como contar
  let visita;
  try { visita = simulada ?? await api.visita(); } catch { return []; } // sem resposta, a página fica sem a frase
  const pegar = (id) => document.getElementById(id), aviso = pegar('visitas-aviso'), botao = pegar('visitas-botao');
  const { objetos = [] } = visita, emOrbita = objetos.find((o) => o.id);
  pegar('recepcao').textContent = escolherFrase(t.recepcao, visita, simulada ? t.placeholder : emOrbita?.rotulos[idioma]);

  let contando;
  function contar(sim) {
    contando = sim;
    aviso.textContent = t.visitas[sim ? 'conta' : 'naoConta'];
    botao.textContent = t.visitas[sim ? 'esquecer' : 'contar'];
  }
  contar(visita.contando ?? true);
  pegar('visitas').hidden = false;
  botao.addEventListener('click', async () => {
    if (botao.getAttribute('aria-busy') === 'true') return;
    if (simulada) { contar(!contando); return; } // só para o dono ver os outros textos
    aviso.setAttribute('role', 'status'); // o que muda daqui em diante, o leitor de tela diz
    botao.setAttribute('aria-busy', 'true');
    try {
      contar((await (contando ? api.esquecer() : api.visita({ contar: true }))).contando);
      if (!contando) aoEsquecer();
    } catch { aviso.textContent = t.erroFalha; }
    botao.removeAttribute('aria-busy');
  });
  // voltou com o botão do navegador, que traz a página como estava: na de privacidade, a pessoa pode ter pedido para ser esquecida
  addEventListener('pageshow', async (ev) => {
    if (!ev.persisted || simulada) return;
    const agora = (await api.privacidade().catch(() => null))?.visita.contando ?? contando;
    if (contando && !agora) aoEsquecer();
    contar(agora);
  });
  return objetos;
}
