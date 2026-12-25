// As rotas de /api/admin. Sem sessão, só dá para perguntar se há uma, entrar e sair.
import { TEXTOS } from '../../src/app/catalogo.js';
import { gravarCookie, lerCookie } from '../cookies.js';
import { IDIOMAS } from '../desejos.js';
import { PROTOCOLOS } from '../llm/protocolos.js';
import { SERVICOS } from '../llm/servicos.js';
import { SESSAO_MS } from './acesso.js';
import { ESFORCOS, OUTRO } from './llm.js';

const COOKIE = 'sp_painel';
const chave = (req) => lerCookie(req, COOKIE);

/** Só o próprio site muda alguma coisa aqui: outro que a pessoa tenha aberto não faz pedidos em nome dela. */
function deOutroSite({ method, headers, host }) {
  if (method === 'GET' || method === 'HEAD') return false;
  const de = headers['sec-fetch-site'];
  if (de) return de !== 'same-origin';
  const { origin } = headers; // sem HTTPS, o navegador só manda este
  return !!origin && (!URL.canParse(origin) || new URL(origin).host !== host);
}

const texto = (maxLength, minLength = 0) => ({ type: 'string', minLength, maxLength });
const um = (valores) => ({ type: 'string', enum: valores });
const corpo = (properties, required = Object.keys(properties)) => ({ body: { type: 'object', required, additionalProperties: false, properties } });
const conceito = { params: { type: 'object', properties: { conceito: texto(40, 1) } } };
const busca = { querystring: { type: 'object', additionalProperties: false, properties: {
  busca: texto(60),
  situacao: um(['', 'orbita', 'fixado', 'guardado', 'bloqueado']),
  em: { type: 'integer' },
  conceito: texto(40),
} } };

const servico = { servico: um([...Object.keys(SERVICOS), OUTRO]), protocolo: um(Object.keys(PROTOCOLOS)), endereco: texto(300), chave: texto(4000) };
const preco = { type: 'number', minimum: 0, maximum: 1000 }, porMilhao = { entrada: preco, saida: preco, vetor: preco };
const escolhido = {
  ...servico, modelo: texto(200, 1), vetorModelo: texto(200), esforco: um(ESFORCOS),
  precos: { type: 'object', additionalProperties: false, required: Object.keys(porMilhao), properties: porMilhao },
};

const varios = (items, maxItems, minItems = 0) => ({ type: 'array', minItems, maxItems, items });
const objeto = (properties, required) => corpo(properties, required).body;
const paraEscrever = { campo: um([...TEXTOS.keys()]), linhas: varios(texto(4000), 20), vizinhos: varios(objeto({ nome: texto(200), texto: texto(4000) }), 12) };
const paraTraduzir = objeto({ ...paraEscrever, item: texto(100), para: { ...varios(um(IDIOMAS.slice(1)), 3, 1), uniqueItems: true } }, ['campo', 'linhas', 'para']);

const STATUS = { nao_encontrado: 404, bloqueado: 409, muitos_fixados: 409, tarde_demais: 410, teto: 409, sem_llm: 409, llm: 502 };
const responder = (resposta, r) => (r.erro ? resposta.code(STATUS[r.erro] ?? 400).send(r) : r);

/** @param {ReturnType<import('./index.js').criarPainel>} painel */
export const rotasDoPainel = ({ acesso, orbitas, pagina, llm, assistente, resumo }) => async (api) => {
  const aberta = { config: { aberta: true } };

  api.addHook('onRequest', async (req, resposta) => { // antes de ler o corpo do pedido
    if (deOutroSite(req)) return resposta.code(403).send({ erro: 'outro_site' });
    if (!req.routeOptions.config.aberta && !acesso.vale(chave(req))) return resposta.code(401).send({ erro: 'sem_sessao' });
  });
  const guardar = (req, resposta, valor, segundos) => gravarCookie(req, resposta, { nome: COOKIE, valor, caminho: '/api/admin', segundos });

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

  // ── LLM ──
  const bodyLimit = 8192; // há chaves de mais de mil letras
  api.get('/llm', async () => llm.estado());
  api.post('/llm/modelos', { bodyLimit, schema: corpo(servico, ['servico', 'protocolo']) }, async (req, resposta) => responder(resposta, await llm.listar(req.body)));
  api.post('/llm/testar', { bodyLimit, schema: corpo(escolhido, ['servico', 'protocolo', 'modelo', 'esforco', 'precos']) }, async (req, resposta) => responder(resposta, await llm.experimentar(req.body)));
  api.post('/llm/desfazer', { schema: corpo({ id: texto(36, 36) }) }, async (req, resposta) => responder(resposta, llm.desfazer(req.body.id)));
  api.delete('/llm', async () => llm.voltarAoEnv());

  // ── página ──
  const verPagina = () => ({ ...pagina.noAr(), versoes: pagina.versoes() });
  api.get('/pagina', async () => verPagina());
  const inteira = 2 * 1024 * 1024; // com tudo no limite, em chinês, passa de 1 MB. Só chega aqui quem entrou no painel
  api.put('/pagina', { bodyLimit: inteira, schema: corpo({ base: { type: 'integer', minimum: 0 }, mudancas: { type: 'object' } }) }, async (req, resposta) => {
    const r = pagina.publicar(req.body);
    if (r.conflito) return resposta.code(409).send({ erro: 'conflito', ...verPagina() });
    if (r.erros) return resposta.code(422).send({ erro: 'nao_confere', erros: r.erros });
    req.log.info({ versao: r.versao }, 'página publicada');
    return verPagina();
  });

  // ── a ajuda do LLM com os textos: só escreve no rascunho de quem pediu ──
  const grande = 128 * 1024; // textos nos 4 idiomas, com o que há em volta deles
  api.post('/textos/traduzir', { bodyLimit: grande, schema: corpo({ textos: varios(paraTraduzir, 12, 1) }) }, async (req, resposta) => responder(resposta, await assistente.traduzir(req.body.textos)));
  api.post('/textos/sugerir', { bodyLimit: grande, schema: corpo({ ...paraEscrever, pedido: texto(300) }, ['campo', 'linhas']) },
    async (req, resposta) => responder(resposta, await assistente.sugerir(req.body)));
};
