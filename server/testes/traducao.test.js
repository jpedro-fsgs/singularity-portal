// O que falta traduzir no rascunho do painel, e o que nele saiu da IA.
import assert from 'node:assert/strict';
import test from 'node:test';
import { criarRascunho } from '../../src/admin/rascunho.js';
import { achar, avisoDaIA, pendentes, porQueFalta, semTraducao, textoDaPagina, textoDoProjeto } from '../../src/admin/traducao.js';
import { DO_PROJETO, original, TEXTOS } from '../../src/app/catalogo.js';

const vazia = { versao: 0, mudancas: {}, versoes: [] }, TODOS = ['en', 'es', 'zh-Hans'];
function navegador() {
  const dados = new Map(), guarda = { getItem: (k) => dados.get(k) ?? null, setItem: (k, v) => dados.set(k, v), removeItem: (k) => dados.delete(k) };
  return { dados, abrir(estado = vazia) { const r = criarRascunho(guarda); r.acertar(estado); return r; } };
}
const tagline = (r) => textoDaPagina(r, TEXTOS.get('tagline'));
const [TITULO, DESCRICAO] = DO_PROJETO;

test('muda o português, e os idiomas que ninguém mexeu ficam para traduzir; o que se escreve à mão, não', () => {
  const r = navegador().abrir(), t = tagline(r);
  assert.deepEqual([semTraducao(t), pendentes(r)], [[], []]);
  r.escrever('tagline.pt', 'Nova.');
  assert.deepEqual([semTraducao(t), porQueFalta(t, TODOS)], [TODOS, 'Mudou só em português.']);
  r.escrever('tagline.en', 'New.');
  assert.deepEqual([semTraducao(t), porQueFalta(t, ['es', 'zh-Hans'])], [['es', 'zh-Hans'], 'Mudou só em português e inglês.']);
  t.traduzir('es', 'Nueva.'); t.traduzir('zh-Hans', '新的。');
  assert.deepEqual([semTraducao(t), pendentes(r)], [[], []]);
  assert.deepEqual(TODOS.map((i) => avisoDaIA(t, i)), ['', 'Da IA. Confira.', 'Da IA. Peça a quem fala chinês para ler.']);
});

test('o português muda depois da tradução: só o que é da IA, e ninguém mexeu, volta para a fila', () => {
  const { abrir } = navegador(), r = abrir(), t = tagline(r);
  r.escrever('tagline.pt', 'Um.');
  for (const i of TODOS) t.traduzir(i, `${i} um`);
  r.escrever('tagline.en', 'By hand');
  r.escrever('tagline.pt', 'Dois.');
  for (const [quem, dele] of [['nesta aba', r], ['depois de fechar e abrir', abrir()]]) assert.deepEqual([semTraducao(tagline(dele)), porQueFalta(tagline(dele), ['es', 'zh-Hans'])], [['es', 'zh-Hans'], 'O português mudou depois da tradução.'], quem);
  r.escrever('tagline.pt', 'Um.');
  assert.deepEqual(semTraducao(t), [], 'voltou ao que era quando a IA traduziu');
});

test('vazio ou comprido demais, o português ainda não se traduz; vazio noutro idioma, falta', () => {
  const r = navegador().abrir(), t = tagline(r);
  for (const ruim of ['', 'x'.repeat(161)]) { r.escrever('tagline.pt', ruim); assert.deepEqual(semTraducao(t), [], ruim.slice(0, 5)); }
  r.desfazer(['tagline.pt']);
  r.escrever('tagline.es', '');
  assert.deepEqual([semTraducao(t), porQueFalta(t, ['es'])], [['es'], 'Falta em espanhol.']);
  r.escrever('pagina.titulo', 'Só existe em português');
  assert.deepEqual(pendentes(r).map(({ texto }) => texto.nome), ['Primeira tela: Apresentação']);
});

test('projetos: cada texto conta sozinho, e o que chega atrasado acha o projeto onde ele estiver', () => {
  const r = navegador().abrir(), novo = (pt) => ({ slug: '', link: '', visivel: true, titulo: { pt, en: '', es: '', 'zh-Hans': '' }, descricao: { pt: '', en: '', es: '', 'zh-Hans': '' }, tags: { pt: [], en: [], es: [], 'zh-Hans': [] } });
  const lista = original('projetos'), { slug } = lista[0];
  lista[0].descricao.pt = 'Outra. '; // um projeto pela metade: a lista fica como foi digitada
  r.escrever('projetos', [...lista, novo('Um'), novo('Dois')]);
  assert.deepEqual(pendentes(r).map(({ texto, para }) => [texto.nome, para.length]), [[`${lista[0].titulo.pt}: Descrição`, 3], ['Um: Título', 3], ['Dois: Título', 3]]);
  const descricao = textoDoProjeto(r, 0, DESCRICAO), um = textoDoProjeto(r, 4, TITULO), dois = textoDoProjeto(r, 5, TITULO);
  assert.equal(descricao.agora('pt'), 'Outra.');
  achar(r, dois).traduzir('en', 'Two');
  assert.deepEqual([achar(r, um).agora('en'), achar(r, dois).agora('en')], ['', 'Two'], 'dois projetos sem pasta não se confundem');

  r.escrever('projetos', [...r.valor('projetos')].slice(0, 4).reverse());
  achar(r, descricao).traduzir('en', 'Another.');
  assert.deepEqual([r.valor('projetos')[3].slug, r.valor('projetos')[3].descricao.en], [slug, 'Another.']);
  assert.ok(textoDoProjeto(r, 3, DESCRICAO).emDia('en'), 'limpar o texto ao guardar não é mudar');
  r.escrever('projetos', r.valor('projetos').filter((p) => p.slug !== slug));
  assert.equal(achar(r, descricao), undefined);
});

test('as notas do que saiu da IA vivem com o rascunho: descartar tem volta, e publicar as apaga', () => {
  const { dados, abrir } = navegador(), r = abrir(), t = tagline(r);
  r.escrever('tagline.pt', 'Nova.'); t.traduzir('en', 'New.');
  const antes = r.trocar({});
  assert.deepEqual([dados.size, avisoDaIA(t, 'en')], [0, '']);
  r.trocar(antes);
  assert.equal(avisoDaIA(tagline(abrir()), 'en'), 'Da IA. Confira.');
  const nova = { versao: 1, mudancas: r.paraEnviar().mudancas };
  r.acertar({ ...nova, versoes: [nova] }, { minha: true });
  assert.deepEqual([r.valor('tagline.en'), avisoDaIA(t, 'en'), dados.size], ['New.', '', 0]);
});
