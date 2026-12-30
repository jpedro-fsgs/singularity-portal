// O que a página /privacidade diz e não cabe num texto fixo: quem lê hoje o que o visitante escreve, quanto o objeto fica em
// órbita neste servidor, de quando são os textos e o que o site lembra de quem está olhando.
import { igual } from '../src/app/catalogo.js';
import { PRIVACIDADE_EM } from '../src/app/config.js';
import { quemLe } from './llm/servicos.js';

const DIA = 24 * 3600 * 1000;
/** O que muda o aviso: os textos dele e o nome de quem responde pelo site. */
const doAviso = ({ mudancas }) => Object.entries(mudancas).filter(([chave]) => chave.startsWith('privacidade.') || chave === 'identidade.completo').sort(([a], [b]) => (a < b ? -1 : 1));

/** Quando os textos ficaram como estão: na publicação que mexeu neles por último ou, se ele é mais novo, no código. O painel guarda 50 versões: se a da mudança já saiu, vale a mais antiga que sobrou. */
function ultimaMudanca(pagina) {
  const versoes = [...pagina.versoes(), { mudancas: {}, criadaEm: PRIVACIDADE_EM }]; // da que está no ar à do código
  const outra = versoes.findIndex((v) => !igual(doAviso(v), doAviso(versoes[0])));
  return Math.max(PRIVACIDADE_EM, versoes.at(outra < 0 ? -1 : outra - 1).criadaEm);
}

export function criarPrivacidade({ config, llm, visitantes, pagina }) {
  let lida = { versao: null, desde: null }; // o histórico só muda quando o dono publica
  function desde() {
    const { versao } = pagina.noAr();
    if (lida.versao !== versao) lida = { versao, desde: ultimaMudanca(pagina) };
    return lida.desde;
  }
  const fatos = () => ({ llm: quemLe(llm.provedor().conexao), dias: config.limites.vidaMs / DIA, desde: desde() });
  return {
    /** O que vale para qualquer visitante: já vai escrito na página. */
    fatos,
    /** `codigo`: o do cookie de visitas de quem pergunta. */
    para: (codigo) => ({ ...fatos(), visita: visitantes.lembrado(codigo) }),
  };
}
