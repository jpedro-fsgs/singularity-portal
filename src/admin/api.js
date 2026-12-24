// Cliente de /api/admin (contrato no README). O que não dá certo vira uma Recusa, que já traz a explicação para a tela.
const MOTIVOS = {
  sem_sessao: 'A sessão acabou. Entre de novo.',
  senha_errada: 'A senha não confere. Copie de novo do gerenciador de senhas ou crie outra no servidor.',
  nao_encontrado: 'Este objeto não existe mais.',
  bloqueado: 'Este objeto está bloqueado. Libere antes.',
  muitos_fixados: 'Metade da órbita já está fixada, e a outra metade é dos visitantes. Solte um objeto antes.',
  nome_vazio: 'Escreva os quatro nomes, com letras ou números.',
  nao_confere: 'O servidor não aceitou um dos campos. Recarregue a página, que o rascunho continua, e confira.',
  tarde_demais: 'Não dá mais para desfazer: outra mudança veio depois, ou o servidor reiniciou.',
  teto: 'Acabou o que o teto do dia já liberou. Espere um pouco, ou aumente TETO_DIARIO_USD no servidor.',
  // ao escolher o LLM
  falta_chave: 'Cole a chave deste serviço.',
  chave_estranha: 'Isto não parece uma chave: tem acento ou espaço no meio.',
  chave_e_senha: 'Isto é uma senha do painel, não a chave do serviço. O navegador pode ter preenchido sozinho.',
  endereco_invalido: 'Escreva o endereço inteiro, como https://exemplo.com/v1.',
  endereco_sem_https: 'Fora da sua rede, só com https: por http, a chave e os pedidos passariam abertos.',
  endereco_proibido: 'Este endereço é reservado, e nenhum LLM mora nele.',
  modelo_estranho: 'O nome tem algum sinal que nenhum modelo usa.',
  vetor_estranho: 'O nome tem algum sinal que nenhum modelo usa.',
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

/** `prazo`, em ms: quanto esperar pela resposta. */
export async function pedir(method, caminho, corpo, prazo = 90_000) {
  let r;
  try {
    r = await fetch(`/api/admin${caminho}`, { method, signal: AbortSignal.timeout(prazo), ...(corpo && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }) });
  } catch { throw new Recusa(0); }
  const resposta = await r.json().catch(() => null);
  if (r.ok) return resposta;
  if (resposta?.erro === 'sem_sessao') aoPerderSessao();
  throw new Recusa(r.status, resposta);
}
