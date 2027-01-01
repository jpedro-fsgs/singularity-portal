// As rotas de /api/admin, que só existem na porta do painel. Quem pode chegar a ela é com o porteiro (porteiro.js).
import { TEXTOS } from '../../src/app/catalogo.js';
import { IDIOMAS } from '../desejos.js';
import { PROTOCOLOS } from '../llm/protocolos.js';
import { SERVICOS } from '../llm/servicos.js';
import { ESFORCOS, OUTRO } from './llm.js';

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

const STATUS = { nao_encontrado: 404, bloqueado: 409, muitos_fixados: 409, tarde_demais: 410, teto: 409, sem_ia: 409, llm: 502 };
const responder = (resposta, r) => (r.erro ? resposta.code(STATUS[r.erro] ?? 400).send(r) : r);

/** @param {ReturnType<import('./index.js').criarPainel>} painel */
export const rotasDoPainel = ({ orbitas, pagina, llm, ia, assistente, resumo }) => async (api) => {
  api.addHook('onRequest', async (req, resposta) => { // antes de ler o corpo do pedido
    if (deOutroSite(req)) return resposta.code(403).send({ erro: 'outro_site' });
  });

  api.get('/resumo', async () => resumo());

  // ── órbitas ──
  api.get('/orbitas', { schema: busca }, async ({ query }) => orbitas.listar({ ...query, antes: query.em === undefined ? null : { em: query.em, conceito: query.conceito ?? '' } }));
  api.get('/orbitas/:conceito', { schema: conceito }, async (req, resposta) => responder(resposta, orbitas.abrir(req.params.conceito)));
  api.post('/orbitas', { schema: corpo({ texto: texto(200, 1) }) }, async (req, resposta) => responder(resposta, await orbitas.criar(req.body.texto)));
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

  // ── a IA do painel ──
  api.get('/ia', async () => ia.estado());
  api.put('/ia', { bodyLimit, schema: corpo({ chave: servico.chave, modelo: texto(200, 1) }, ['modelo']) }, async (req, resposta) => responder(resposta, await ia.usar(req.body)));
  api.delete('/ia', async () => ia.esquecer());

  // ── página ──
  const verPagina = () => ({ ...pagina.noAr(), versoes: pagina.versoes() });
  api.get('/pagina', async () => verPagina());
  const inteira = 2 * 1024 * 1024; // com tudo no limite, em chinês, passa de 1 MB. Só o dono chega aqui
  api.put('/pagina', { bodyLimit: inteira, schema: corpo({ base: { type: 'integer', minimum: 0 }, mudancas: { type: 'object' } }) }, async (req, resposta) => {
    const r = pagina.publicar(req.body);
    if (r.conflito) return resposta.code(409).send({ erro: 'conflito', ...verPagina() });
    if (r.erros) return resposta.code(422).send({ erro: 'nao_confere', erros: r.erros });
    req.log.info({ versao: r.versao }, 'página publicada');
    return verPagina();
  });

  // ── a ajuda da IA com a página: só escreve no rascunho de quem pediu ──
  const grande = 128 * 1024; // textos nos 4 idiomas, com o que há em volta deles
  api.post('/textos/traduzir', { bodyLimit: grande, schema: corpo({ textos: varios(paraTraduzir, 12, 1) }) }, async (req, resposta) => responder(resposta, await assistente.traduzir(req.body.textos)));
  api.post('/textos/sugerir', { bodyLimit: grande, schema: corpo({ ...paraEscrever, pedido: texto(300) }, ['campo', 'linhas']) },
    async (req, resposta) => responder(resposta, await assistente.sugerir(req.body)));
  api.post('/captcha/criar', { schema: corpo({ descricao: texto(600, 1) }) }, async (req, resposta) => responder(resposta, await assistente.criarCaptcha(req.body.descricao)));
};
