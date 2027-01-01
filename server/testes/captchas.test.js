// Os CAPTCHAs: os que vêm com o site, quais o dono deixa ligados e os que a IA do painel cria. Tudo são dados, conferidos no servidor.
import assert from 'node:assert/strict';
import test from 'node:test';
import { conferir, conferirCaptcha, original } from '../../src/app/catalogo.js';
import { CAPTCHAS, DESENHOS, GESTOS, GESTOS_DO_PAINEL, lerDesenho, SLUGS } from '../../src/app/captchas.js';
import { montarConteudo } from '../../src/app/conteudo.js';
import { IDIOMAS, textos } from '../../src/app/i18n.js';
import { provedorFalso, subirPainel } from './apoio.js';

const emTodos = (v) => Object.fromEntries(IDIOMAS.map((idioma) => [idioma, v]));
const MEU = { slug: 'meu1', visivel: true, gesto: 'escolha', titulo: emTodos('relógio'), pergunta: emTodos('Que horas são em você?'), opcoes: emTodos(['cedo', 'tarde']), comentario: emTodos('O relógio discorda.') };
const ligados = (mudancas = {}) => montarConteudo(mudancas, 'pt').captchas.map((c) => c.slug);

test('todo CAPTCHA do site tem um gesto que existe e os textos que ele pede, nos 4 idiomas', () => {
  for (const idioma of IDIOMAS) {
    const { captcha } = textos(idioma);
    assert.deepEqual(Object.keys(captcha).sort(), [...SLUGS].sort(), idioma);
    for (const { slug, gesto } of CAPTCHAS) {
      assert.ok(captcha[slug].pergunta && captcha[slug].comentario, `${idioma} ${slug}`);
      assert.equal(captcha[slug].opcoes?.length, textos('pt').captcha[slug].opcoes?.length, `${idioma} ${slug}`);
      if (captcha[slug].opcoes) assert.ok(captcha[slug].opcoes.length <= GESTOS[gesto].opcoes[1], `${idioma} ${slug}`);
    }
  }
  for (const linhas of Object.values(DESENHOS)) assert.deepEqual(lerDesenho(linhas), linhas);
});

test('o dono liga, desliga e muda a ordem. Ao menos um fica ligado', () => {
  assert.deepEqual(ligados(), CAPTCHAS.filter((c) => c.ligado).map((c) => c.slug));
  const { valor } = conferir('captchas', [{ slug: 'berkeley', visivel: true }, ...original('captchas').map((c) => ({ ...c, visivel: c.slug === 'qualia' || c.slug === 'berkeley' })).filter((c) => c.slug !== 'berkeley')]);
  assert.deepEqual(ligados({ captchas: valor }), ['berkeley', 'qualia']);
  assert.match(conferir('captchas', original('captchas').map((c) => ({ ...c, visivel: false }))).erros[''], /ao menos um/);
  assert.equal(conferir('captchas', [{ slug: 'checkbox', visivel: true }]).valor.length, SLUGS.length, 'os do código que faltam voltam');
  assert.deepEqual(ligados({ captchas: [{ slug: 'saiu-do-codigo', visivel: true }, { slug: 'sorites', visivel: true }] }), ['sorites']);
});

test('um CAPTCHA do dono só passa com um gesto conhecido e os textos dele, e o desenho só tem números no quadro', () => {
  assert.deepEqual(conferirCaptcha(MEU).valor, MEU);
  assert.deepEqual(conferirCaptcha({ ...MEU, gesto: 'caixa' }).valor.opcoes, emTodos([]), 'este gesto não usa opções');
  assert.deepEqual(Object.keys(conferirCaptcha({ ...MEU, gesto: 'grade' }).erros), IDIOMAS.map((i) => `opcoes.${i}`), 'e este quer ao menos 4');
  assert.deepEqual(Object.keys(conferirCaptcha({ ...MEU, pergunta: { ...MEU.pergunta, es: ' ' } }).erros), ['pergunta.es']);
  assert.equal(conferirCaptcha({ ...MEU, gesto: 'alavanca' }).valor.gesto, 'escolha', 'a alavanca é só do código');
  assert.equal(conferirCaptcha({ ...MEU, gesto: 'constructor' }).valor.gesto, 'escolha');
  const giro = (desenho) => conferirCaptcha({ ...MEU, gesto: 'giro', desenho }).valor.desenho;
  assert.deepEqual(giro([[[0, 0], [150, -3], ['x', 1], [33.333, 50]], [[1, 1]], 'nada']), [[[0, 0], [100, 0], [33.3, 50]]]);
  for (const nada of [undefined, 'M0 0', [], [[['<script>', 1], [2, 2]]], {}]) assert.equal(giro(nada), undefined);
  assert.equal(conferirCaptcha({ ...MEU, desenho: [[[0, 0], [1, 1]]] }).valor.desenho, undefined, 'este gesto não tem desenho');
});

test('o CAPTCHA que o dono criou e desligou não vai nem no código da página', async () => {
  const { painel } = await subirPainel();
  assert.ok(painel.pagina.publicar({ base: 0, mudancas: { captchas: [{ ...MEU, visivel: false }, ...original('captchas')] } }).versao);
  assert.ok(!JSON.stringify(painel.pagina.publicas()).includes('Que horas são'));
  assert.ok(painel.pagina.publicar({ base: 1, mudancas: { captchas: [MEU, ...original('captchas')] } }).versao);
  assert.equal(montarConteudo(painel.pagina.publicas(), 'es').captchas[0].pergunta, 'Que horas são em você?');
});

// ── criado pela IA ──────────────────────────────────────────────────────
const nosQuatro = (v) => ({ pt: v, en: v, es: v, zh: v });
const CRIADO = { gesto: 'giro', titulo: nosQuatro('relógio'), pergunta: nosQuatro('Gire até agora.'), comentario: nosQuatro('Já passou.'), opcoes: nosQuatro([]), desenho: [[[0, 0], [50, 50]]] };
const subir = async (escrever) => {
  const s = await subirPainel({ provedor: provedorFalso({ escrever }) });
  return { ...s, perguntas: s.provedor.chamadas.escrever, criar: async (descricao) => (await s.pedir('POST', '/captcha/criar', { descricao })).slice(0, 2) };
};

test('a IA cria um CAPTCHA a partir da descrição: volta só o que passou na conferência, e nada é publicado', async () => {
  const { criar, perguntas, painel, limites } = await subir(() => ({ ...CRIADO, onclick: 'alert(1)' }));
  const [status, { captcha, custo }] = await criar('  um relógio\npara girar ');
  assert.deepEqual([status, captcha], [200, { gesto: 'giro', desenho: CRIADO.desenho, titulo: emTodos('relógio'), pergunta: emTodos('Gire até agora.'), opcoes: emTodos([]), comentario: emTodos('Já passou.') }]);
  assert.ok(custo > 0 && Math.abs(limites.gastoHoje() - custo) < 1e-12, 'conta no teto do dia');
  assert.equal(painel.pagina.noAr().versao, 0);
  assert.equal(perguntas[0].dados.description, 'um relógio para girar');
  assert.deepEqual(perguntas[0].esquema.properties.gesto.enum, GESTOS_DO_PAINEL);
  for (const gesto of GESTOS_DO_PAINEL) assert.match(perguntas[0].sistema, new RegExp(`^- ${gesto}: \\w`, 'm'));
});

test('o que não serve volta para a IA uma vez, com o motivo', async () => {
  const umErro = await subir((_, vez) => (vez === 1 ? { ...CRIADO, gesto: 'escolha', opcoes: { ...nosQuatro(['a', 'b']), es: ['a', 'b', 'c'] } } : CRIADO));
  assert.equal((await umErro.criar('x'))[0], 200);
  assert.deepEqual([umErro.perguntas.length, Object.keys(umErro.perguntas[1].dados.problems), umErro.perguntas[1].dados.yours.gesto], [2, ['opcoes'], 'escolha']);
  for (const nada of [{}, null, { ...CRIADO, gesto: 'hologram' }, { ...CRIADO, pergunta: nosQuatro('x'.repeat(161)) }]) {
    const s = await subir(() => nada);
    assert.deepEqual(await s.criar('x'), [502, { erro: 'llm', porque: 'incompleto', dito: '' }]);
    assert.equal(s.perguntas.length, 2);
  }
  assert.equal((await (await subir(() => undefined)).criar('x'))[1].porque, 'nao_quis');
  const vazio = await subir(() => CRIADO);
  assert.deepEqual([(await vazio.criar('   '))[0], (await vazio.criar(''))[0], (await vazio.criar('x'.repeat(601)))[0], vazio.perguntas.length], [400, 400, 400, 0]);
});
