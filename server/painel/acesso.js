// Quem entra no painel: uma senha só, que o servidor sorteia, e a sessão de cada navegador.
// A senha tem 100 bits: não há o que adivinhar, então errar não tranca ninguém. Um limite de tentativas
// só daria a qualquer um um jeito de deixar o dono do lado de fora.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSAO_MS = 30 * 24 * 3600 * 1000;
const LETRAS = '0123456789abcdefghjkmnpqrstvwxyz'; // 32, sem i, l, o e u, que se confundem com outras

const resumir = (texto) => createHash('sha256').update(texto).digest('base64url');
/** Se um texto tem a forma das senhas daqui, para ela não ser mandada a outro lugar por engano. */
export const pareceSenha = (texto) => /^([0-9a-hjkmnp-tv-z]{4}-){4}[0-9a-hjkmnp-tv-z]{4}$/i.test(texto);
/** A senha como foi digitada: maiúsculas, espaços e traços não contam, nem trocar 0 por o ou 1 por l. */
const ler = (senha) => senha.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/o/g, '0').replace(/[il]/g, '1');

export function criarAcesso({ banco, agora = Date.now }) {
  return {
    temSenha: () => banco.senha() !== null,

    /** Sorteia uma senha nova e a devolve: é a única vez que ela aparece. A antiga e as sessões abertas deixam de valer. */
    trocarSenha() {
      const letras = [...randomBytes(20)].map((b) => LETRAS[b % 32]).join('');
      banco.trocarSenha(resumir(letras));
      return letras.match(/.{4}/g).join('-');
    },

    /** Senha certa: abre uma sessão e devolve a chave dela, que só o navegador guarda. Errada: null. */
    entrar(senha) {
      const certa = banco.senha();
      if (!certa || !timingSafeEqual(Buffer.from(certa), Buffer.from(resumir(ler(senha))))) return null;
      const chave = randomBytes(32).toString('base64url');
      banco.abrirSessao(resumir(chave), agora(), agora() - SESSAO_MS);
      return chave;
    },
    vale: (chave) => !!chave && banco.temSessao(resumir(chave), agora() - SESSAO_MS),
    sair: (chave) => { if (chave) banco.fecharSessao(resumir(chave)); },
  };
}
