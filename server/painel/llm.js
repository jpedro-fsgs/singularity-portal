// O LLM que o dono escolhe pelo painel: serviço, chave, modelo e preço. Só entra em uso depois de desenhar alguma coisa.
// A chave fica no banco, fora das cópias. Para o navegador só voltam as 4 últimas letras dela.
import { randomUUID } from 'node:crypto';
import { falhaDoLlm } from '../desejos.js';
import { criarCliente } from '../llm/cliente.js';
import { lerEndereco } from '../llm/endereco.js';
import { jeitoInicial, PROTOCOLOS } from '../llm/protocolos.js';
import { criarProvedor } from '../llm/provedores.js';
import { MODELO, precoDe, SERVICOS } from '../llm/servicos.js';
import { pareceSenha } from './acesso.js';

export const OUTRO = 'outro'; // qualquer serviço que fale um dos formatos, pelo endereço dele
export const ESFORCOS = ['none', 'low', 'medium', 'high', '']; // '': o padrão do modelo
const RAIZ = { chat: '/v1', responses: '/v1', anthropic: '/v1', gemini: '/v1beta' }; // o que costuma faltar em quem digita só o endereço do servidor
const LENTO = { normalizar: 5000, gerar: 10_000 }; // acima disto, o site passa a esperar mais (ver provedores.js)

/** Com que preencher a tela de quem escolhe um serviço que o site já usou. */
const sugerir = ({ modelo, vetorModelo }) => (modelo ? { modelo, vetorModelo, precos: { ...precoDe(modelo), vetor: precoDe(vetorModelo).entrada } } : null);
/** Na rede do dono, não se paga por token, ainda que o modelo tenha preço em outro lugar. */
const comPreco = (endereco) => (modelo) => (endereco.startsWith('http:') ? { ...modelo, precos: { entrada: 0, saida: 0 } } : modelo);
const mesmaOrigem = (a, b) => new URL(a).origin === new URL(b).origin;
/** O fim da chave, para o dono reconhecer qual é. De uma curta, nada. */
const fimDa = (chave) => (chave.length >= 12 ? chave.slice(-4) : '');

/** Por que o LLM não serviu, em uma palavra; o texto para o dono está em src/admin/llm.js. */
function porque({ name, etapa, status, motivo }) {
  if (name === 'FalhaNaCriacao') return etapa === 'gerar' ? 'nao_desenhou' : 'nao_entendeu';
  if (status === 401 || status === 403) return 'chave';
  if (status === 402) return 'saldo';
  if (status === 404) return 'nao_existe';
  if (status === 429) return 'limite';
  if (status >= 500) return 'servico';
  if (status >= 400) return 'recusou';
  if (status >= 300) return 'redireciona';
  if (status >= 200) return 'nao_e_llm';
  return motivo === 'demorou' ? 'demorou' : 'sem_resposta';
}
export const falha = (e) => ({ erro: 'llm', porque: porque(e), dito: e.status ? e.motivo ?? '' : '' });

/** @param {{ llm: ReturnType<import('../llm/atual.js').criarAtual>, deps?: { fetch?: typeof fetch } }} o */
export function criarEscolha({ llm, config, banco, desejos, vigia, agora = Date.now, deps }) {
  let anterior = null; // { id, conexao } de antes da última troca

  /** A chave que o dono já deu para o mesmo servidor, para trocar só o modelo sem digitá-la de novo. Nunca vai para outro. */
  function chaveGuardada(endereco) {
    const guardada = banco.llm();
    if (guardada?.chave && mesmaOrigem(guardada.endereco, endereco)) return { chave: guardada.chave };
    const doEnv = llm.chaveDoServidor(endereco);
    return doEnv ? { chave: doEnv, chaveDoEnv: true } : null;
  }

  /** Para onde e com que chave falar: { conexao } ou { erro }. */
  function preparar({ servico, protocolo, endereco = '', chave: digitada = '' }) {
    const { enderecos = {}, local, limite, sessao, bearer } = SERVICOS[servico] ?? {}, proprio = local || servico === OUTRO;
    if (!proprio && !enderecos[protocolo]) return { erro: 'protocolo' };
    const lido = proprio ? lerEndereco(endereco.trim()) : { endereco: enderecos[protocolo] }; // o dos serviços prontos não vem do navegador
    if (lido.erro) return { erro: `endereco_${lido.erro}` };
    const chave = digitada.trim().replace(/^Bearer\s+/i, '');
    if (!/^[\x21-\x7e]*$/.test(chave)) return { erro: 'chave_estranha' };
    if (pareceSenha(chave)) return { erro: 'chave_e_senha' }; // há navegador que preenche sozinho todo campo de senha, e ela iria para o serviço
    const comQual = chave ? { chave } : chaveGuardada(lido.endereco) ?? (proprio ? { chave: '' } : null);
    if (!comQual) return { erro: 'falta_chave' };
    return { conexao: { servico, protocolo, endereco: lido.endereco, ...comQual, jeito: jeitoInicial(protocolo, limite), ...(sessao && { sessao }), ...(bearer && { bearer }) } };
  }

  const verConexao = ({ servico, protocolo, endereco, modelo, vetorModelo, esforco, precos, desde = null }) => ({ servico, protocolo, endereco, modelo, vetorModelo, esforco, precos, desde });
  function estado() {
    const { conexao } = llm.provedor(), guardada = banco.llm();
    return {
      origem: llm.origem(),
      nome: llm.provedor().nome,
      conexao: conexao ? verConexao(conexao) : null,
      reserva: config.llm ? `${config.llm.servico}/${config.llm.modelo}` : config.provedor, // o que assume se o painel não escolher
      chaves: [
        guardada?.chave && { de: new URL(guardada.endereco).origin, fim: fimDa(guardada.chave) },
        config.llm?.chave && { de: new URL(config.llm.endereco).origin, fim: fimDa(config.llm.chave), doEnv: true },
      ].filter(Boolean),
      servicos: Object.entries(SERVICOS).map(([id, s]) => ({ id, nome: s.nome, enderecos: s.enderecos, local: !!s.local, sugestao: sugerir(s) })),
      protocolos: Object.entries(PROTOCOLOS).map(([id, { nome, vetores }]) => ({ id, nome, vetores: !!vetores })),
      teto: config.limites.tetoDiarioUsd,
    };
  }

  /** `conexao` null volta ao .env. Devolve o estado novo, com como desfazer. */
  function trocar(conexao, provado) {
    anterior = { id: randomUUID(), conexao: banco.llm() };
    const falsos = llm.usar(conexao);
    if (falsos) desejos.mudaramAsOrbitas();
    vigia.trocouLlm(provado);
    return { ...estado(), falsos, desfazer: anterior.id };
  }

  return {
    estado,

    /** { endereco, modelos } ou { erro }. O endereço volta corrigido se faltava o "/v1". */
    async listar(pedido) {
      const { conexao, erro } = preparar(pedido);
      if (erro) return { erro };
      const { enderecos, lista = conexao.protocolo } = SERVICOS[conexao.servico] ?? {}, endereco = lista === conexao.protocolo ? conexao.endereco : enderecos[lista];
      const tentar = [endereco, ...(new URL(endereco).pathname === '/' ? [endereco + RAIZ[lista]] : [])];
      let primeira = null;
      for (const url of tentar) {
        let r;
        try { r = { endereco: url, modelos: (await criarCliente({ ...conexao, protocolo: lista, endereco: url }, deps).modelos()).map(comPreco(url)) }; }
        catch (e) {
          if (!falhaDoLlm(e)) throw e;
          r = falha(e);
        }
        if (r.modelos?.length) return r;
        primeira ??= r;
        if (r.erro && !['nao_existe', 'nao_e_llm'].includes(r.porque)) break; // o servidor está lá, e o problema é outro
      }
      return primeira;
    },

    /** Um pedido de verdade ao LLM, com o que o dono preencheu. Se ele desenhar, entra em uso: { …estado, prova, desfazer }. */
    async experimentar({ modelo, vetorModelo, esforco, precos, ...servico }) {
      const { conexao, erro } = preparar(servico);
      if (erro) return { erro };
      if (!MODELO.test(modelo)) return { erro: 'modelo_estranho' };
      if (vetorModelo && !MODELO.test(vetorModelo)) return { erro: 'vetor_estranho' };
      const comVetores = PROTOCOLOS[conexao.protocolo].vetores && vetorModelo;
      const provedor = criarProvedor({ ...conexao, modelo, vetorModelo: comVetores || null, esforco, precos, lento: true }, deps);
      let prova;
      try { prova = await desejos.provar(provedor); }
      catch (e) {
        if (!falhaDoLlm(e)) throw e;
        return falha(e);
      }
      if (!prova) return { erro: 'teto' };
      const lento = Object.entries(LENTO).some(([etapa, ms]) => prova.ms[etapa] > ms);
      return { ...trocar({ ...provedor.conexao, lento, desde: agora() }, true), prova };
    },

    voltarAoEnv: () => trocar(null, false),
    desfazer: (id) => (anterior?.id === id ? trocar(anterior.conexao, false) : { erro: 'tarde_demais' }),
  };
}
