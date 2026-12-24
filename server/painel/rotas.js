// As rotas de /api/admin. Sem sessão, só dá para perguntar se há uma, entrar e sair.
import { IDIOMAS } from '../desejos.js';
import { SESSAO_MS } from './acesso.js';

const COOKIE = 'sp_painel';
const chave = (req) => req.headers.cookie?.split('; ').find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);

/** Só o próprio site muda alguma coisa aqui: outro que a pessoa tenha aberto não faz pedidos em nome dela. */
function deOutroSite({ method, headers, host }) {
  if (method === 'GET' || method === 'HEAD') return false;
  const de = headers['sec-fetch-site'];
  if (de) return de !== 'same-origin';
  const { origin } = headers; // sem HTTPS, o navegador só manda este
  return !!origin && (!URL.canParse(origin) || new URL(origin).host !== host);
}

const texto = (maxLength, minLength = 0) => ({ type: 'string', minLength, maxLength });
const corpo = (properties, required = Object.keys(properties)) => ({ body: { type: 'object', required, additionalProperties: false, properties } });
const conceito = { params: { type: 'object', properties: { conceito: texto(40, 1) } } };
const busca = { querystring: { type: 'object', additionalProperties: false, properties: {
  busca: texto(60),
  situacao: { type: 'string', enum: ['', 'orbita', 'fixado', 'guardado', 'bloqueado'] },
  em: { type: 'integer' },
  conceito: texto(40),
} } };

const STATUS = { nao_encontrado: 404, bloqueado: 409, muitos_fixados: 409, nome_vazio: 400, tarde_demais: 410 };
const responder = (resposta, r) => (r.erro ? resposta.code(STATUS[r.erro]).send(r) : r);

/** @param {ReturnType<import('./index.js').criarPainel>} painel */
export const rotasDoPainel = ({ acesso, orbitas, pagina, resumo }) => async (api) => {
  const aberta = { config: { aberta: true } };

  api.addHook('onRequest', async (req, resposta) => { // antes de ler o corpo do pedido
    if (deOutroSite(req)) return resposta.code(403).send({ erro: 'outro_site' });
    if (!req.routeOptions.config.aberta && !acesso.vale(chave(req))) return resposta.code(401).send({ erro: 'sem_sessao' });
  });
  const guardar = (req, resposta, valor, segundos) => resposta.header('Set-Cookie', `${COOKIE}=${valor}; Path=/api/admin; Max-Age=${segundos}; HttpOnly; SameSite=Strict${req.protocol === 'https' ? '; Secure' : ''}`);

  api.get('/sessao', aberta, async (req) => ({ dentro: acesso.vale(chave(req)), temSenha: acesso.temSenha() }));
  api.post('/sessao', { ...aberta, schema: corpo({ senha: texto(100) }) }, async (req, resposta) => {
    const nova = acesso.entrar(req.body.senha);
    if (!nova) return resposta.code(401).send({ erro: 'senha_errada' });
    guardar(req, resposta, nova, SESSAO_MS / 1000);
    return { dentro: true, temSenha: true };
  });
  api.delete('/sessao', aberta, async (req, resposta) => {
    acesso.sair(chave(req));
    guardar(req, resposta, '', 0);
    return { dentro: false, temSenha: acesso.temSenha() };
  });

  api.get('/resumo', async () => resumo());

  // ── órbitas ──
  api.get('/orbitas', { schema: busca }, async ({ query }) => orbitas.listar({ ...query, antes: query.em === undefined ? null : { em: query.em, conceito: query.conceito ?? '' } }));
  api.get('/orbitas/:conceito', { schema: conceito }, async (req, resposta) => responder(resposta, orbitas.abrir(req.params.conceito)));
  api.post('/orbitas', { schema: corpo({ texto: texto(200, 1) }) }, async (req) => orbitas.criar(req.body.texto));
  for (const acao of orbitas.acoes) {
    api.post(`/orbitas/:conceito/${acao}`, { schema: conceito }, async (req, resposta) => responder(resposta, orbitas.agir(req.params.conceito, acao)));
  }
  api.put('/orbitas/:conceito/nomes', { schema: { ...conceito, ...corpo(Object.fromEntries(IDIOMAS.map((idioma) => [idioma, texto(80)]))) } },
    async (req, resposta) => responder(resposta, orbitas.renomear(req.params.conceito, req.body)));
  api.post('/desfazer', { schema: corpo({ id: texto(36, 36) }) }, async (req, resposta) => responder(resposta, orbitas.desfazer(req.body.id)));

  // ── página ──
  const verPagina = () => ({ ...pagina.noAr(), versoes: pagina.versoes() });
  api.get('/pagina', async () => verPagina());
  api.put('/pagina', { bodyLimit: 512 * 1024, schema: corpo({ base: { type: 'integer', minimum: 0 }, mudancas: { type: 'object' } }) }, async (req, resposta) => {
    const r = pagina.publicar(req.body);
    if (r.conflito) return resposta.code(409).send({ erro: 'conflito', ...verPagina() });
    if (r.erros) return resposta.code(422).send({ erro: 'nao_confere', erros: r.erros });
    req.log.info({ versao: r.versao }, 'página publicada');
    return verPagina();
  });
};
