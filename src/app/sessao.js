// Objeto da sessão num cookie de 7 dias (igual ao teto de vida do objeto).
// Guarda só o id: rótulo e geometria vêm da API.
const NOME = 'sp_objeto';
export const SETE_DIAS = 7 * 24 * 3600;
const gravar = (valor, segundos) => {
  document.cookie = `${NOME}=${valor}; Max-Age=${segundos}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
};

/** id do objeto criado neste navegador, ou null. */
export function lerSessao() {
  const par = document.cookie.split('; ').find((c) => c.startsWith(NOME + '='));
  return par ? decodeURIComponent(par.slice(NOME.length + 1)) || null : null;
}
export const gravarSessao = (id) => gravar(encodeURIComponent(id), SETE_DIAS);
export const limparSessao = () => gravar('', 0);
