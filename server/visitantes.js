// Quem já veio ao site: quantas vezes, e o último objeto que criou. É com isso que a página recebe cada pessoa.
// Cada navegador guarda um código sorteado num cookie. No banco fica o HMAC do código, e nada sobre quem é: nem nome, nem
// endereço, nem o que a pessoa escreveu.
import { randomBytes } from 'node:crypto';

const MINUTO = 60 * 1000, DIA = 24 * 60 * MINUTO;
const PAUSA = 30 * MINUTO;           // recarregar a página antes disto ainda é a mesma visita
export const LEMBRAR_MS = 365 * DIA; // quem passa mais que isto sem voltar é esquecido
const MAXIMO = 100_000;              // inventar visitantes não enche o disco
const TOPO = { visitas: 10, lugares: 3 }; // os que mais vieram, a partir de quantas visitas
export const NAO_CONTAR = 'nao';     // no lugar do código, para quem pediu para ser esquecido

export function criarVisitantes({ banco, limites, desejos, agora = Date.now }) {
  const id = (codigo) => limites.anonimo(codigo ?? '');
  const ver = ({ visitas, conceito }) => ({
    contando: true, visitas,
    topo: visitas >= TOPO.visitas && banco.vieramMais(visitas) < TOPO.lugares,
    objeto: conceito && desejos.ondeEsta(conceito),
  });

  return {
    /**
     * Alguém abriu a página. `contar`: quem tinha pedido para ser esquecido mudou de ideia.
     * Devolve { codigo, contando, visitas, topo, objeto }: o código a guardar no cookie (null: nenhum) e o que a página mostra.
     * `objeto` é { id, rotulos }, com id null se saiu de órbita, ou null.
     */
    chegou({ codigo, ip, contar = false }) {
      if (codigo === NAO_CONTAR && !contar) return { codigo, contando: false, visitas: 0, topo: false, objeto: null };
      const conhecido = banco.visitar(id(codigo), { agora: agora(), saiuAte: agora() - PAUSA });
      if (conhecido) return { codigo, ...ver(conhecido) };
      if (!limites.podeIp(ip, 'visitante')) return { codigo: null, ...ver({ visitas: 1, conceito: null }) };
      limites.usarIp(ip, 'visitante');
      const novo = randomBytes(18).toString('base64url'); // nunca o que o navegador mandou
      return { codigo: novo, ...ver(banco.chegar(id(novo), agora())) };
    },
    criou: (codigo, conceito) => banco.criou(id(codigo), conceito),
    /** O último objeto que a pessoa criou volta à órbita: { status, objeto? }, ou null se não há o que trazer. */
    trazerDeVolta: ({ codigo, ip }) => desejos.trazerDeVolta({ conceito: banco.visitante(id(codigo))?.conceito ?? null, ip }),
    /** Tudo o que o site lembra de quem tem este código, sem contar visita nem adiar o esquecimento: { contando, visitas, vistoEm, objeto }. */
    lembrado(codigo) {
      const { visitas, vistoEm, conceito } = banco.visitante(id(codigo)) ?? { visitas: 0, vistoEm: null, conceito: null };
      return { contando: codigo !== NAO_CONTAR, visitas, vistoEm, objeto: conceito && desejos.ondeEsta(conceito) };
    },
    esquecer: (codigo) => banco.esquecerVisitante(id(codigo)),

    contar: () => banco.contarVisitantes(),
    faxina: () => banco.faxinaDeVisitantes({ vistosAte: agora() - LEMBRAR_MS, maximo: MAXIMO }),
  };
}
