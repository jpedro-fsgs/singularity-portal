// Os cookies que só o servidor lê: scripts não os veem, outros sites não os enviam, e por HTTPS só voltam por HTTPS.
export const lerCookie = (req, nome) => req.headers.cookie?.split('; ').find((c) => c.startsWith(`${nome}=`))?.slice(nome.length + 1);
export const gravarCookie = (req, resposta, { nome, valor, caminho, segundos }) => resposta.header('Set-Cookie',
  `${nome}=${valor}; Path=${caminho}; Max-Age=${segundos}; HttpOnly; SameSite=Strict${req.protocol === 'https' ? '; Secure' : ''}`);
