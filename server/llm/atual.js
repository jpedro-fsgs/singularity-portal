// O LLM em uso: o que o dono escolheu no painel ou, sem isso, o do .env. Troca com o servidor no ar.
import { criarAusente, criarProvedor } from './provedores.js';
import { criarSimulado } from './simulado.js';

/** @param {{ config: object, banco: object, simulado?: object, deps?: { fetch?: typeof fetch }, log?: object }} o */
export function criarAtual({ config, banco, simulado = criarSimulado({ atrasoMs: config.atrasoSimulado }), deps, log = { info() {}, warn() {} } }) {
  /** A chave do .env para um endereço: ela só vale para o serviço a que pertence. */
  const chaveDoServidor = (endereco) => (config.llm && new URL(config.llm.endereco).origin === new URL(endereco).origin ? config.llm.chave : null);

  /** A conexão do painel não guarda uma cópia da chave do .env: trocada lá, vale a nova. */
  function doPainel() {
    const { chaveDoEnv, ...conexao } = banco.llm() ?? {};
    if (!conexao.modelo) return null;
    if (!chaveDoEnv) return conexao;
    const chave = chaveDoServidor(conexao.endereco);
    if (chave === null) log.warn({ servico: conexao.servico }, 'o LLM do painel usava a chave do .env, que não é mais desse serviço: vale o do .env');
    return chave === null ? null : { ...conexao, chave };
  }

  function escolher() {
    const conexao = doPainel() ?? config.llm;
    if (conexao) {
      // a geometria pronta do simulado não pode passar pela de um LLM
      const falsos = banco.apagarDeOrigem('simulado');
      if (falsos) log.info({ falsos }, 'objetos do modo simulado apagados');
      return { origem: conexao === config.llm ? 'env' : 'painel', provedor: criarProvedor(conexao, deps), falsos };
    }
    if (config.provedor === 'simulado') return { origem: 'simulado', provedor: simulado };
    return { origem: 'nenhum', provedor: criarAusente() };
  }
  let emUso = escolher();

  return {
    provedor: () => emUso.provedor,
    /** 'painel', 'env', 'simulado' ou 'nenhum'. */
    origem: () => emUso.origem,
    chaveDoServidor,
    /** Passa a usar a conexão, ou volta ao .env com null. Devolve quantos objetos do modo simulado saíram. */
    usar(conexao) {
      banco.trocarLlm(conexao?.chaveDoEnv ? { ...conexao, chave: undefined } : conexao);
      emUso = escolher();
      log.info({ origem: emUso.origem, llm: emUso.provedor.nome }, 'LLM trocado');
      return emUso.falsos ?? 0;
    },
  };
}
