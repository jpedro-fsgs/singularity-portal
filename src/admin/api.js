// Cliente de /api/admin (contrato no README). O que não dá certo vira uma Recusa, que já traz a explicação para a tela.
const MOTIVOS = {
  sem_sessao: 'A sessão acabou. Entre de novo.',
  senha_errada: 'A senha não confere. Copie de novo do gerenciador de senhas ou crie outra no servidor.',
  nao_encontrado: 'Este objeto não existe mais.',
  bloqueado: 'Este objeto está bloqueado. Libere antes.',
  muitos_fixados: 'Metade da órbita já está fixada, e a outra metade é dos visitantes. Solte um objeto antes.',
  nome_vazio: 'Escreva os quatro nomes, com letras ou números.',
  nao_confere: 'O servidor não aceitou um dos campos. Recarregue a página, que o rascunho continua, e confira.',
  tarde_demais: 'Não dá mais para desfazer: o objeto mudou de novo, ou o servidor reiniciou.',
  sem_resposta: 'O LLM não respondeu. Tente de novo em instantes.',
};

export class Recusa extends Error {
  constructor(status, corpo) {
    super(MOTIVOS[corpo?.erro] ?? (status ? 'O servidor encontrou um defeito, e nada mudou. O motivo está no log dele.' : 'O servidor não respondeu. Confira a conexão e tente de novo.'));
    this.status = status; // 0 quando nem resposta houve
    this.corpo = corpo ?? {};
  }
}

let aoPerderSessao = () => {};
export const quandoPerderSessao = (f) => { aoPerderSessao = f; };

export async function pedir(method, caminho, corpo) {
  let r;
  try {
    r = await fetch(`/api/admin${caminho}`, { method, signal: AbortSignal.timeout(90_000), ...(corpo && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }) });
  } catch { throw new Recusa(0); }
  const resposta = await r.json().catch(() => null);
  if (r.ok) return resposta;
  if (resposta?.erro === 'sem_sessao') aoPerderSessao();
  throw new Recusa(r.status, resposta);
}
