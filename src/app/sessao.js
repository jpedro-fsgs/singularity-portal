// Os objetos que a pessoa criou, num cookie de 7 dias (igual ao teto de vida de um objeto).
// Guarda só os ids, do mais novo ao mais antigo: rótulo e geometria vêm da API.
const NOME = 'sp_objeto', ENTRE = '.';
export const SETE_DIAS = 7 * 24 * 3600;
const gravar = (valor, segundos) => {
  document.cookie = `${NOME}=${valor}; Max-Age=${segundos}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
};

/** ids dos objetos criados neste navegador. */
export function lerSessao() {
  const par = document.cookie.split('; ').find((c) => c.startsWith(NOME + '='));
  return par ? decodeURIComponent(par.slice(NOME.length + 1)).split(ENTRE).filter(Boolean) : [];
}
export const limparSessao = () => gravar('', 0);
export const gravarSessao = (ids) => (ids.length ? gravar(encodeURIComponent(ids.join(ENTRE)), SETE_DIAS) : limparSessao());
