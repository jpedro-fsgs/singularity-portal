// Quanto cada visitante e o site inteiro podem gastar.
import { createHmac } from 'node:crypto';
import { isIPv6 } from 'node:net';

const HORA = 3600 * 1000, DIA = 24 * HORA;
const POR_BLOCO = 8;         // visitantes que um bloco de IPv6 vale: a operadora do celular pode pôr vários no mesmo
const VISITANTES_POR_HORA = 60; // numa faculdade, muita gente sai pelo mesmo endereço
const CUSTAM = new Set(['leitura', 'criacao']); // o que passa pelo LLM
const DE_SAIDA = 0.25;       // parte do teto liberada à meia-noite (UTC); o resto se abre ao longo do dia
const APERTO = DE_SAIDA / 2; // sobrando menos que esta parte do teto, cada visitante passa a poder menos

/** O teto do dia não deixou fazer uma chamada paga. */
export class TetoAtingido extends Error { constructor() { super('o teto do dia não deixou'); this.name = 'TetoAtingido'; } }

/**
 * Onde contar cada visitante. Em IPv4, no endereço. Em IPv6, na rede da casa (/64) e no bloco em volta (/48):
 * trocar de rede dentro do próprio bloco é de graça, e cada bloco tem 65.536 delas. null (o dono, pelo painel): em lugar nenhum.
 */
export function redesDoIp(ip) {
  if (ip === null) return [];
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (v4) return [v4[1]];
  if (!isIPv6(ip)) return [ip];
  const [esq, dir = ''] = ip.split('%')[0].toLowerCase().split('::');
  const a = esq ? esq.split(':') : [], b = dir ? dir.split(':') : [];
  const blocos = ip.includes('::') ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b] : a;
  const rede = (n) => `${blocos.slice(0, n).map((x) => x.replace(/^0+(?=.)/, '')).join(':')}::/${n * 16}`;
  return [rede(4), rede(3)];
}

export function criarLimites({ banco, limites, agora = Date.now }) {
  const hmac = (texto) => createHmac('sha256', banco.segredo).update(texto).digest('base64url');
  const dia = () => new Date(agora()).toISOString().slice(0, 10); // dia em UTC
  // desejo: qualquer pedido. leitura: texto novo, que o LLM precisa entender. criacao: objeto novo. visitante: alguém que o site ainda não conhece
  const maximos = { desejo: limites.desejosPorHora, leitura: limites.desejosPorHora, criacao: limites.criacoesPorHora, visitante: VISITANTES_POR_HORA };
  let reservado = 0; // chamadas em andamento, ainda sem custo conhecido
  let negadoEm = -Infinity;
  // quem gastar tudo de uma vez para a criação por um tempo, não até o dia seguinte
  const liberado = () => limites.tetoDiarioUsd * (DE_SAIDA + (1 - DE_SAIDA) * ((agora() % DIA) / DIA));
  const sobra = () => liberado() - banco.gastoDoDia(dia()) - reservado;
  const cabe = (usd) => {
    const sim = usd === 0 || usd <= sobra(); // LLM no computador do dono: não custa nada
    if (!sim) negadoEm = agora();
    return sim;
  };

  /**
   * Usos por hora de uma rede. Quando sobra pouco, o que custa dinheiro encolhe junto, até 1, e o bloco deixa de valer
   * por vários, para quem insiste não deixar os outros sem nada.
   */
  function maximo(tipo, doBloco) {
    const aperto = limites.tetoDiarioUsd * APERTO, usd = sobra();
    const folga = !CUSTAM.has(tipo) || usd >= aperto ? 1 : Math.max(0, usd / aperto);
    const peso = doBloco ? 1 + (POR_BLOCO - 1) * folga : 1;
    return Math.max(Math.min(1, maximos[tipo]), Math.ceil(maximos[tipo] * folga * peso));
  }

  /**
   * Reserva o pior custo de uma chamada antes de fazê-la, para chamadas simultâneas não furarem o teto.
   * Devolve null se não couber; senão, uma função que acerta a conta com o custo real.
   */
  function reservar(usd) {
    if (!cabe(usd)) return null;
    reservado += usd;
    let aberta = true;
    return (real) => {
      if (!aberta) return;
      aberta = false;
      reservado = Math.max(0, reservado - usd);
      if (real > 0) banco.somarGasto(dia(), real);
    };
  }

  return {
    anonimo: (texto) => hmac(texto),

    podeIp: (ip, tipo) => redesDoIp(ip).every((rede, i) => banco.contarIp(hmac(rede), tipo, agora() - HORA) < maximo(tipo, i > 0)),
    /** Registra o uso e devolve como desfazer (criação que falhou não conta). */
    usarIp(ip, tipo) {
      const ids = redesDoIp(ip).map((rede) => banco.registrarIp(hmac(rede), tipo, agora()));
      return () => ids.forEach(banco.desfazerIp);
    },

    /** Cabe no que o teto já liberou hoje? */
    cabe,
    /** O teto barrou alguém na última hora, ou barraria agora um pedido deste custo. */
    acabou: (usd) => !cabe(usd) || agora() - negadoEm < HORA,
    /** Chamada paga ao LLM, que devolve { custo }. `maximo`: o pior custo dela, reservado no teto do dia; se não couber, lança TetoAtingido. */
    async pagar(maximo, chamar) {
      const acertar = reservar(maximo);
      if (!acertar) throw new TetoAtingido();
      try { const r = await chamar(); acertar(r.custo); return r; }
      catch (e) { acertar(e.cobravel ? maximo : 0); throw e; }
    },
    gastoHoje: () => banco.gastoDoDia(dia()),
    /** Quanto do teto já se abriu hoje. */
    liberado,
    faxina: (memoriaMs) => banco.faxina({ ipsAte: agora() - HORA, memoriaAte: agora() - memoriaMs }),
  };
}
