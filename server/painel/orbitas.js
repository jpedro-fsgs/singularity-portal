// O que o dono faz com os objetos: ver, criar, fixar, tirar de órbita, bloquear, mudar os nomes e apagar.
// Nada pede confirmação, porque tudo se desfaz: a última mudança de cada conceito fica guardada na memória do servidor.
import { randomUUID } from 'node:crypto';
import { IDIOMAS, limparRotulo } from '../desejos.js';

const POR_VEZ = 24;
const DESFAZERES = 100;

export function criarOrbitas({ banco, desejos, ia, limites: { vidaMs, maxObjetos }, agora = Date.now, log = { info() {} } }) {
  const maxFixados = Math.floor(maxObjetos / 2); // a outra metade da órbita é sempre dos visitantes
  const prazo = () => ({ agora: agora(), vidaMs, maxObjetos });
  const feitos = new Map(); // conceito → { id, retrato } de antes da última mudança

  const comPrazo = (item) => item && { ...item, saiEm: item.entrouEm && !item.fixado ? item.entrouEm + vidaMs : null };
  const ver = (conceito) => comPrazo(banco.item(conceito, prazo()));
  const contar = (busca = '') => banco.contagem({ busca, agora: agora(), vidaMs });

  function impedimento(acao, conceito) {
    if (acao !== 'por' && acao !== 'fixar') return null;
    const item = banco.item(conceito, prazo());
    if (item.situacao === 'bloqueado') return 'bloqueado';
    return acao === 'fixar' && !item.fixado && contar().fixado >= maxFixados ? 'muitos_fixados' : null;
  }

  function mudar(conceito, acao, fazer) {
    const retrato = banco.retrato(conceito);
    const erro = retrato ? impedimento(acao, conceito) : 'nao_encontrado';
    if (erro) return { erro };
    fazer(retrato.modelo);
    desejos.mudaramAsOrbitas();
    log.info({ acao, conceito }, 'painel');
    const id = randomUUID();
    feitos.delete(conceito);
    feitos.set(conceito, { id, retrato });
    if (feitos.size > DESFAZERES) feitos.delete(feitos.keys().next().value);
    return { item: ver(conceito), desfazer: id };
  }

  const acoes = {
    por: (modelo) => banco.trazerModelo(modelo, prazo()),
    tirar: ({ conceito }) => banco.tirar(conceito),
    fixar: (modelo) => banco.fixar(modelo, prazo()),
    soltar: (modelo) => banco.soltar(modelo, agora()),
    bloquear: ({ conceito }) => banco.bloquear(conceito, agora()),
    liberar: ({ conceito }) => banco.liberar(conceito),
    apagar: ({ conceito }) => banco.apagar(conceito),
  };

  return {
    acoes: Object.keys(acoes),
    contar: () => ({ ...contar(), maximo: maxObjetos, maxFixados }),

    /** Do mais novo ao mais antigo, de 24 em 24. `antes`: { em, conceito } do último que a pessoa já tem. */
    listar({ busca = '', situacao = '', antes = null }) {
      const contagem = contar(busca); // antes dos itens: também tira de órbita o que venceu
      const itens = banco.itens({ busca, situacao, antes, limite: POR_VEZ + 1 });
      return { itens: itens.slice(0, POR_VEZ).map(comPrazo), mais: itens.length > POR_VEZ, contagem };
    },

    /** { item } ou { erro }. */
    abrir(conceito) {
      const item = ver(conceito);
      return item ? { item } : { erro: 'nao_encontrado' };
    },

    /** { item, desfazer } ou { erro }. O item vem null quando deixou de existir. */
    agir: (conceito, acao) => mudar(conceito, acao, acoes[acao]),

    renomear(conceito, nomes) {
      const rotulos = Object.fromEntries(IDIOMAS.map((idioma) => [idioma, limparRotulo(nomes[idioma])]));
      if (Object.values(rotulos).includes('')) return { erro: 'nome_vazio' };
      return mudar(conceito, 'renomear', () => banco.renomear(conceito, rotulos));
    },

    /** O conceito volta a ser como era. Só vale para a última mudança dele. */
    desfazer(id) {
      const [conceito, feito] = [...feitos].find(([, f]) => f.id === id) ?? [];
      if (!feito) return { erro: 'tarde_demais' };
      banco.restaurar(feito.retrato);
      feitos.delete(conceito);
      desejos.mudaramAsOrbitas();
      log.info({ acao: 'desfazer', conceito }, 'painel');
      return { item: ver(conceito) };
    },

    /** O dono também completa a frase, com a IA do painel e sem o limite por visitante. O teto do dia vale para todos. */
    async criar(texto) {
      const llm = ia();
      if (llm.nome === 'nenhum') return { erro: 'sem_ia' };
      const r = await desejos.normalizar({ texto, idioma: 'pt', ip: null, llm });
      const objeto = r.pedido ? await desejos.gerar(r.pedido) : r.objeto;
      return { status: r.status, item: objeto ? ver(objeto.conceito) : null };
    },
  };
}
