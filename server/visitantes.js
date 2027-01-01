// Quem já veio ao site: quantas vezes, e os últimos objetos que criou. É com isso que a página recebe cada pessoa.
// Cada navegador guarda um código sorteado num cookie. No banco fica o HMAC do código, e nada sobre quem é: nem nome, nem
// endereço, nem o que a pessoa escreveu.
import { randomBytes } from 'node:crypto';

const MINUTO = 60 * 1000, DIA = 24 * 60 * MINUTO;
const PAUSA = 30 * MINUTO;           // recarregar a página antes disto ainda é a mesma visita
export const LEMBRAR_MS = 365 * DIA; // quem passa mais que isto sem voltar é esquecido
const MAXIMO = 100_000;              // inventar visitantes não enche o disco
const TOPO = { visitas: 10, lugares: 3 }; // os que mais vieram, a partir de quantas visitas
export const NAO_CONTAR = 'nao';     // no lugar do código, para quem pediu para ser esquecido

/** `maximo`: quantos objetos de uma pessoa podem estar em órbita ao mesmo tempo. O site lembra outros tantos. */
export function criarVisitantes({ banco, limites, desejos, maximo, agora = Date.now }) {
  const id = (codigo) => limites.anonimo(codigo ?? '');
  const conceitosDe = (visitante) => JSON.parse(visitante?.conceitos ?? '[]');
  /** [{ id, rotulos }], do mais novo ao mais antigo, com id null nos que saíram de órbita. Sem os que o dono apagou ou bloqueou. */
  const objetosDe = (visitante) => conceitosDe(visitante).map(desejos.ondeEsta).filter(Boolean);
  const ver = (visitante) => ({
    contando: true, visitas: visitante.visitas,
    topo: visitante.visitas >= TOPO.visitas && banco.vieramMais(visitante.visitas) < TOPO.lugares,
    objetos: objetosDe(visitante),
  });

  return {
    /**
     * Alguém abriu a página. `contar`: quem tinha pedido para ser esquecido mudou de ideia.
     * Devolve { codigo, contando, visitas, topo, objetos }: o código a guardar no cookie (null: nenhum) e o que a página mostra (ver objetosDe).
     */
    chegou({ codigo, ip, contar = false }) {
      if (codigo === NAO_CONTAR && !contar) return { codigo, contando: false, visitas: 0, topo: false, objetos: [] };
      const conhecido = banco.visitar(id(codigo), { agora: agora(), saiuAte: agora() - PAUSA });
      if (conhecido) return { codigo, ...ver(conhecido) };
      if (!limites.podeIp(ip, 'visitante')) return { codigo: null, ...ver({ visitas: 1 }) };
      limites.usarIp(ip, 'visitante');
      const novo = randomBytes(18).toString('base64url'); // nunca o que o navegador mandou
      return { codigo: novo, ...ver(banco.chegar(id(novo), agora())) };
    },
    criou(codigo, conceito) {
      const visitante = banco.visitante(id(codigo));
      if (visitante) banco.criou(id(codigo), [conceito, ...conceitosDe(visitante).filter((c) => c !== conceito)].slice(0, maximo));
    },
    /** A pessoa ainda pode pôr mais um em órbita? Quem não deixa o site contar só tem o limite por hora (server/limites.js). */
    cabeMais: (codigo) => objetosDe(banco.visitante(id(codigo))).filter((o) => o.id).length < maximo,
    /** O último objeto da pessoa que saiu de órbita volta a ela: { status, objeto? }, ou null se não há o que trazer. */
    trazerDeVolta({ codigo, ip }) {
      const seus = conceitosDe(banco.visitante(id(codigo))).map((conceito) => ({ conceito, onde: desejos.ondeEsta(conceito) })).filter((c) => c.onde);
      return desejos.trazerDeVolta({ conceito: (seus.find((c) => !c.onde.id) ?? seus[0])?.conceito ?? null, ip });
    },
    /** Tudo o que o site lembra de quem tem este código, sem contar visita nem adiar o esquecimento: { contando, visitas, vistoEm, objetos }. */
    lembrado(codigo) {
      const visitante = banco.visitante(id(codigo));
      return { contando: codigo !== NAO_CONTAR, visitas: visitante?.visitas ?? 0, vistoEm: visitante?.vistoEm ?? null, objetos: objetosDe(visitante) };
    },
    esquecer: (codigo) => banco.esquecerVisitante(id(codigo)),

    contar: () => banco.contarVisitantes(),
    faxina: () => banco.faxinaDeVisitantes({ vistosAte: agora() - LEMBRAR_MS, maximo: MAXIMO }),
  };
}
