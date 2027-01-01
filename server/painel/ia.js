// A IA do painel: traduz, sugere textos, cria CAPTCHAs e desenha o que o dono pede. Usa sempre o OpenCode Go, com uma chave só dela,
// e não a do LLM que atende os visitantes: os termos do OpenCode são de uso interno, e aqui só o dono chega.
// A chave fica no banco, fora das cópias. Para o navegador só volta o fim dela.
import { criarCliente } from '../llm/cliente.js';
import { jeitoInicial } from '../llm/protocolos.js';
import { criarAusente, criarProvedor } from '../llm/provedores.js';
import { MODELO, precoDe, SERVICOS } from '../llm/servicos.js';
import { falhaDoLlm } from '../desejos.js';
import { falha, fimDa } from './llm.js';

const SERVICO = 'opencode-go', { enderecos, limite, sessao, bearer, modelo: MODELO_PADRAO, vetorModelo } = SERVICOS[SERVICO];
const ORIGEM = new URL(enderecos.chat).origin;
const PRAZO_DO_TESTE = 40_000;
const ESQUEMA_DO_TESTE = { type: 'object', additionalProperties: false, required: ['ok'], properties: { ok: { type: 'boolean' } } };

const conectar = ({ chave, modelo, precos }) => ({
  servico: SERVICO, protocolo: 'chat', endereco: enderecos.chat, chave, modelo, vetorModelo, esforco: 'none', lento: true,
  precos: { ...precos, vetor: precoDe(vetorModelo).entrada }, jeito: jeitoInicial('chat', limite), sessao, bearer,
});

/** @param {{ llm: ReturnType<import('../llm/atual.js').criarAtual>, deps?: { fetch?: typeof fetch } }} o `llm`: o que atende os visitantes */
export function criarIa({ config, banco, limites, llm, deps, log = { info() {} } }) {
  const { chave: doEnv, modelo: modeloDoEnv } = config.painel.ia;
  /** A chave do site também serve, se já for do OpenCode Go. */
  function daChaveDoSite() {
    const { endereco, chave } = llm.provedor().conexao ?? {};
    return endereco && chave && new URL(endereco).origin === ORIGEM ? chave : '';
  }
  /** { origem, chave, modelo, precos } do que vale agora. Sem chave, a origem é 'simulado', se o site também estiver assim, ou 'nenhuma'. */
  function escolhida() {
    const { chave, modelo = modeloDoEnv ?? MODELO_PADRAO, precos = precoDe(modelo) } = banco.ia() ?? {};
    const [origem, qual] = [['painel', chave], ['env', doEnv], ['site', daChaveDoSite()]].find(([, c]) => c) ?? [llm.origem() === 'simulado' ? 'simulado' : 'nenhuma', ''];
    return { origem, chave: qual, modelo, precos };
  }

  let pronto = null; // { de, provedor }: o mesmo enquanto a conexão não mudar, para guardar o que já descobriu do serviço
  function provedor() {
    const { origem, ...conexao } = escolhida();
    if (origem === 'simulado') return llm.provedor();
    if (origem === 'nenhuma') return criarAusente();
    const de = JSON.stringify(conexao);
    if (pronto?.de !== de) pronto = { de, provedor: criarProvedor(conectar(conexao), deps) };
    return pronto.provedor;
  }
  function estado() {
    const { origem, chave, modelo } = escolhida();
    return { origem, modelo, fim: fimDa(chave), padrao: MODELO_PADRAO };
  }

  return {
    provedor,
    estado,

    /** Guarda a chave e o modelo, depois de o modelo responder uma vez. Sem chave, continua a que já vale. */
    async usar({ chave: digitada = '', modelo }) {
      const nova = digitada.trim().replace(/^Bearer\s+/i, ''), atual = escolhida();
      if (!/^[\x21-\x7e]*$/.test(nova)) return { erro: 'chave_estranha' };
      if (!MODELO.test(modelo)) return { erro: 'modelo_estranho' };
      const chave = nova || atual.chave;
      if (!chave) return { erro: 'falta_chave' };
      try {
        const daLista = (await criarCliente(conectar({ chave, modelo, precos: { entrada: 0, saida: 0 } }), deps).modelos()).find((m) => m.id === modelo);
        const precos = daLista?.precos ?? precoDe(modelo);
        if (!precos) return { erro: 'sem_preco' }; // sem preço não há teto do dia
        const candidato = criarProvedor(conectar({ chave, modelo, precos }), deps);
        const r = await limites.pagar(candidato.quanto({ entrada: 100, saida: 50 }), () => candidato.escrever({ sistema: 'Reply with the JSON object {"ok":true}.', usuario: '{}', esquema: ESQUEMA_DO_TESTE, nome: 'teste', maxTokens: 50, timeoutMs: PRAZO_DO_TESTE }));
        if (!r.json) return { erro: 'llm', porque: 'incompleto', dito: '' };
        banco.trocarIa({ modelo, precos, ...((nova || atual.origem === 'painel') && { chave }) }); // a do .env e a do site não são copiadas: trocadas lá, valem as novas
        log.info({ modelo }, 'IA do painel trocada');
        return { ...estado(), custo: r.custo };
      } catch (e) {
        if (e.name === 'TetoAtingido') return { erro: 'teto' };
        if (falhaDoLlm(e)) return falha(e);
        throw e;
      }
    },
    /** Esquece a chave e o modelo escolhidos aqui. */
    esquecer() { banco.trocarIa(null); return estado(); },
  };
}
