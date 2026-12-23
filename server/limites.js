// Quanto cada visitante e o site inteiro podem gastar.
import { createHmac } from 'node:crypto';
import { isIPv6 } from 'node:net';

const HORA = 3600 * 1000;

/** Um visitante com IPv6 costuma ter um /64 inteiro: conta a rede, não o endereço. */
export function redeDoIp(ip) {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (v4) return v4[1];
  if (!isIPv6(ip)) return ip;
  const [esq, dir = ''] = ip.split('%')[0].toLowerCase().split('::');
  const a = esq ? esq.split(':') : [], b = dir ? dir.split(':') : [];
  const blocos = ip.includes('::') ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b] : a;
  return blocos.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

export function criarLimites({ banco, limites, agora = Date.now }) {
  const hmac = (texto) => createHmac('sha256', banco.segredo).update(texto).digest('base64url');
  const dia = () => new Date(agora()).toISOString().slice(0, 10); // dia em UTC
  const maximos = { criacao: limites.criacoesPorHora, desejo: limites.desejosPorHora };
  let reservado = 0; // chamadas em andamento, ainda sem custo conhecido
  const cabe = (usd) => banco.gastoDoDia(dia()) + reservado + usd <= limites.tetoDiarioUsd;

  return {
    anonimo: (texto) => hmac(texto),

    podeIp: (ip, tipo) => banco.contarIp(hmac(redeDoIp(ip)), tipo, agora() - HORA) < maximos[tipo],
    /** Registra o uso e devolve como desfazer (criação que falhou não conta). */
    usarIp(ip, tipo) {
      const id = banco.registrarIp(hmac(redeDoIp(ip)), tipo, agora());
      return () => banco.desfazerIp(id);
    },

    /** Cabe no teto de hoje? */
    cabe,
    /**
     * Reserva o pior custo de uma chamada antes de fazê-la, para chamadas simultâneas não furarem o teto.
     * Devolve null se não couber; senão, uma função que acerta a conta com o custo real.
     */
    reservar(usd) {
      if (!cabe(usd)) return null;
      reservado += usd;
      let aberta = true;
      return (real) => {
        if (!aberta) return;
        aberta = false;
        reservado = Math.max(0, reservado - usd);
        if (real > 0) banco.somarGasto(dia(), real);
      };
    },
    gastoHoje: () => banco.gastoDoDia(dia()),
    faxina: (memoriaMs) => banco.faxina({ ipsAte: agora() - HORA, memoriaAte: agora() - memoriaMs }),
  };
}
