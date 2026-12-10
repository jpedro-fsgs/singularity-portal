// Objeto da sessão num cookie de 7 dias (igual ao teto de vida do objeto).
// Guarda só id e rótulo: a geometria vem da API.
const NOME = 'sp_objeto';
const SETE_DIAS = 7 * 24 * 3600;

export function lerSessao() {
  const par = document.cookie.split('; ').find((c) => c.startsWith(NOME + '='));
  if (!par) return null;
  try { return JSON.parse(decodeURIComponent(par.slice(NOME.length + 1))); } catch { return null; }
}

export function gravarSessao(objeto) {
  const valor = encodeURIComponent(JSON.stringify({ id: objeto.id, rotulo: objeto.rotulo }));
  document.cookie = `${NOME}=${valor}; Max-Age=${SETE_DIAS}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
}

export function limparSessao() {
  document.cookie = `${NOME}=; Max-Age=0; Path=/; SameSite=Lax`;
}
