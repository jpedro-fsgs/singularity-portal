// O rascunho do painel: o que o dono mudou e ainda não publicou, guardado no navegador dele.
import assert from 'node:assert/strict';
import test from 'node:test';
import { criarRascunho } from '../../src/admin/rascunho.js';
import { original } from '../../src/app/catalogo.js';
import { RASCUNHO } from '../../src/app/conteudo.js';

const TAGLINE = original('tagline.pt');
const vazia = { versao: 0, mudancas: {}, versoes: [] };

/** O localStorage de um navegador. Cada `abrir` é uma aba nova. */
function navegador() {
  const dados = new Map();
  const guarda = { getItem: (k) => dados.get(k) ?? null, setItem: (k, v) => dados.set(k, v), removeItem: (k) => dados.delete(k) };
  return { dados, abrir(estado = vazia) { const r = criarRascunho(guarda); r.acertar(estado); return r; } };
}

test('o que se escreve fica guardado ao fechar a aba, e voltar ao texto de antes desfaz a mudança', () => {
  const { dados, abrir } = navegador();
  const r = abrir();
  r.escrever('tagline.pt', '  Outra   frase ');
  assert.deepEqual([r.valor('tagline.pt'), r.mudadas()], ['Outra frase', ['tagline.pt']], 'já limpa, como vai para o site');
  assert.equal(abrir().valor('tagline.pt'), 'Outra frase');
  r.escrever('tagline.pt', `${TAGLINE} `);
  assert.deepEqual([r.mudadas(), dados.size], [[], 0]);
});

test('o que ainda tem erro também fica guardado, com o motivo', () => {
  const { abrir } = navegador();
  abrir().escrever('tagline.pt', '');
  const r = abrir();
  assert.deepEqual([r.valor('tagline.pt'), r.erros()], ['', { 'tagline.pt': { '': 'Falta escrever.' } }]);
  r.escrever('tagline.pt', 'Agora sim');
  assert.deepEqual(r.erros(), {});
});

test('desfazer volta ao que está no ar, e voltar ao original, ao que está no código', () => {
  const r = navegador().abrir({ versao: 1, mudancas: { 'tagline.pt': 'No ar' }, versoes: [{ versao: 1, mudancas: { 'tagline.pt': 'No ar' } }] });
  r.escrever('tagline.pt', 'Rascunho');
  r.desfazer(['tagline.pt', 'tagline.en']);
  assert.deepEqual([r.valor('tagline.pt'), r.mudadas()], ['No ar', []]);
  r.voltarAoOriginal(['tagline.pt', 'tagline.en']);
  assert.deepEqual([r.valor('tagline.pt'), r.paraEnviar()], [TAGLINE, { base: 1, mudancas: { 'tagline.pt': null } }], 'só vai o que muda alguma coisa');
});

test('trazer uma versão antiga muda também o que ela não tinha, e dá para voltar atrás', () => {
  const versoes = [{ versao: 2, mudancas: { 'tagline.pt': 'Dois', 'contato.email': 'eu@exemplo.com' } }, { versao: 1, mudancas: { 'tagline.pt': 'Um' } }];
  const r = navegador().abrir({ versao: 2, mudancas: versoes[0].mudancas, versoes });
  r.escrever('saudacao.pt', 'Olá, sou');
  const antes = r.trazer(versoes[1].mudancas);
  assert.deepEqual(r.paraEnviar().mudancas, { 'tagline.pt': 'Um', 'contato.email': null });
  r.trocar(antes);
  assert.deepEqual(r.paraEnviar().mudancas, { 'saudacao.pt': 'Olá, sou' });
});

test('outra aba publicou: o rascunho continua, e só o que mudou nos dois lugares fica marcado', () => {
  const { abrir } = navegador();
  const aba = abrir();
  aba.escrever('tagline.pt', 'Minha'); aba.escrever('saudacao.pt', 'Olá, sou'); aba.escrever('contato.email', 'eu@exemplo.com');
  const um = { versao: 1, mudancas: { 'tagline.pt': 'Da outra', 'contato.email': 'eu@exemplo.com' } }, dois = { versao: 2, mudancas: { ...um.mudancas, 'tagline.en': 'Other' } };
  const estado = { ...dois, versoes: [dois, um] };
  aba.acertar(estado); // publicou, e o servidor respondeu com o conflito
  for (const [quem, r] of [['a aba aberta', aba], ['a que abriu depois', abrir(estado)]]) {
    assert.deepEqual(r.paraEnviar(), { base: 2, mudancas: { 'tagline.pt': 'Minha', 'saudacao.pt': 'Olá, sou' } }, `${quem}: o e-mail já está no ar igual`);
    assert.deepEqual(['tagline.pt', 'saudacao.pt'].map(r.disputada), [true, false], quem);
  }
  const enviadas = aba.paraEnviar().mudancas, tres = { versao: 3, mudancas: { ...dois.mudancas, ...enviadas } };
  aba.escrever('tagline.pt', 'Minha, melhor'); // enquanto publica
  aba.acertar({ ...tres, versoes: [tres, dois, um] }, { minha: true });
  assert.deepEqual([aba.paraEnviar(), aba.disputada('tagline.pt')], [{ base: 3, mudancas: { 'tagline.pt': 'Minha, melhor' } }, false], 'publicou a sua: não há mais disputa');
  aba.desfazer(['tagline.pt']);
  assert.deepEqual([aba.valor('tagline.pt'), abrir({ ...tres, versoes: [tres, dois, um] }).mudadas()], ['Minha', []]);
});

test('rascunho de uma versão que nem está mais no histórico: tudo fica marcado para conferir', () => {
  const { dados, abrir } = navegador(), agora = { versao: 60, mudancas: {} };
  dados.set(RASCUNHO, JSON.stringify({ base: 1, mudancas: { 'tagline.pt': 'Minha' } }));
  const r = abrir({ ...agora, versoes: [agora] });
  assert.deepEqual([r.valor('tagline.pt'), r.disputada('tagline.pt')], ['Minha', true]);
});

test('duas abas abertas: reler o que não mudou não acorda a outra', () => {
  const { dados, abrir } = navegador();
  abrir().escrever('tagline.pt', 'Minha');
  const um = { versao: 1, mudancas: { 'tagline.pt': 'Da outra' } }, estado = { ...um, versoes: [um] };
  const aba = abrir(estado), guardado = dados.get(RASCUNHO), gravados = [];
  assert.ok(aba.disputada('tagline.pt'));
  dados.set = (_k, v) => gravados.push(v); dados.delete = () => gravados.push(null); // o navegador só avisa as outras abas quando o valor muda
  aba.acertar(estado);
  assert.deepEqual([...new Set(gravados)], [guardado]);
});

test('publicar o próprio rascunho o esvazia, sem disputa', () => {
  const { dados, abrir } = navegador();
  const r = abrir();
  r.escrever('tagline.pt', 'Nova'); r.escrever('projetos', [...original('projetos')].reverse());
  const { mudancas } = r.paraEnviar(), nova = { versao: 1, mudancas };
  r.acertar({ ...nova, versoes: [nova] }, { minha: true });
  assert.deepEqual([r.mudadas(), dados.has(RASCUNHO), r.valor('tagline.pt')], [[], false, 'Nova']);
});

test('lixo no navegador ou campo que não existe mais não quebra o painel', () => {
  const { dados, abrir } = navegador();
  for (const lixo of ['{', 'null', '[]', '{"mudancas":{"sumiu.pt":"x"}}']) {
    dados.set(RASCUNHO, lixo);
    assert.deepEqual(abrir().mudadas(), [], lixo);
  }
});
