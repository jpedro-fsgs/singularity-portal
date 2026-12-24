import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco } from '../banco.js';
import { ErroLLM } from '../llm/cliente.js';
import { criarSimulado } from '../llm/simulado.js';
import { lerNormalizacao, limparTexto } from '../desejos.js';
import { CAIXA, DIA, HORA, montar, ok, provedorFalso } from './apoio.js';

test('cria, põe em órbita e reaproveita sem chamar o LLM de novo', async () => {
  const s = montar();
  const primeiro = await s.criar('Melancia');
  assert.equal(primeiro.status, 'ok');
  assert.deepEqual(s.vivos().map((o) => o.id), [primeiro.objeto.id]);
  const segundo = await s.criar('  melancia!! ', '198.51.100.7'); // mesmo texto a menos de caixa e pontuação
  assert.equal(segundo.status, 'cache');
  assert.equal(segundo.objeto.id, primeiro.objeto.id, 'já existe no espaço: nada novo é criado');
  assert.deepEqual([s.provedor.chamadas.normalizar.length, s.provedor.chamadas.gerar.length], [1, 1]);
});

test('objeto vencido some, mas o modelo volta do cache com outro id', async () => {
  const s = montar();
  const { objeto } = await s.criar('melancia');
  s.relogio.t += 7 * DIA - 1; assert.equal(s.vivos().length, 1);
  s.relogio.t += 1; assert.equal(s.vivos().length, 0);
  const volta = await s.criar('melancia');
  assert.equal(volta.status, 'cache');
  assert.notEqual(volta.objeto.id, objeto.id);
  assert.deepEqual(volta.objeto.geometria, objeto.geometria);
  assert.equal(s.provedor.chamadas.gerar.length, 1);
});

test('no máximo 100 em órbita: sai o mais antigo', async () => {
  const s = montar({ env: { CRIACOES_POR_HORA: '1000', DESEJOS_POR_HORA: '1000' } });
  for (let i = 0; i < 103; i++) { s.relogio.t += 1000; await s.criar(`coisa ${i}`); }
  const vivos = s.vivos().map((o) => o.conceito);
  assert.equal(vivos.length, 100);
  assert.deepEqual([vivos[0], vivos.at(-1)], ['coisa 3', 'coisa 102']);
});

test('sinônimo com vetor parecido usa o mesmo modelo e fica lembrado', async () => {
  const provedor = provedorFalso({
    respostas: { sofá: ok('sofa'), couch: ok('couch'), cadeira: ok('chair') },
    vetores: (t) => (t.includes('sofa') ? [1, 0] : t.includes('couch') ? [0.95, Math.sqrt(1 - 0.95 ** 2)] : [0, 1]),
  });
  const s = montar({ provedor });
  const sofa = await s.criar('sofá');
  const couch = await s.criar('couch');
  assert.equal(couch.status, 'cache'); assert.equal(couch.objeto.id, sofa.objeto.id);
  await s.criar('couch');
  assert.equal(provedor.chamadas.vetor.length, 2, 'na segunda vez não precisa de vetor');
  assert.equal((await s.criar('cadeira')).status, 'ok');
});

test('bloquear um conceito já criado recusa também os sinônimos', async () => {
  const s = montar({ provedor: provedorFalso({ vetores: (t) => (t.includes('sofa') ? [1, 0] : t.includes('couch') ? [0.95, Math.sqrt(1 - 0.95 ** 2)] : [0, 1]) }) });
  await s.criar('sofa');
  s.banco.bloquear('sofa', 1);
  assert.deepEqual(await s.criar('couch'), { status: 'obsceno' });
  assert.equal((await s.criar('chair')).status, 'ok');
  assert.deepEqual(s.provedor.chamadas.gerar, ['sofa', 'chair'], 'o sinônimo bloqueado não gasta geração');
});

test('a mesma palavra em outro idioma é interpretada de novo', async () => {
  const s = montar();
  await s.criar('manga', undefined, 'pt'); await s.criar('manga', undefined, 'en'); await s.criar('manga', undefined, 'en');
  assert.equal(s.provedor.chamadas.normalizar.length, 2);
});

test('emoji e símbolos contam: uma recusa não contamina o texto limpo', async () => {
  const s = montar({ provedor: provedorFalso({ respostas: { 'melancia 🍆': { status: 'obsceno' } } }) });
  assert.equal((await s.criar('melancia 🍆')).status, 'obsceno');
  assert.equal((await s.criar('melancia')).status, 'ok');
});

test('sem embeddings a criação continua', async () => {
  const provedor = provedorFalso({ vetores: () => { throw new ErroLLM('fora do ar'); } });
  assert.equal((await montar({ provedor }).criar('melancia')).status, 'ok');
});

test('3 criações por IP por hora; cache não conta e a cota volta depois', async () => {
  const s = montar();
  for (const t of ['a1', 'b2', 'c3']) assert.equal((await s.criar(t)).status, 'ok');
  assert.equal((await s.criar('d4')).status, 'limite_ip');
  assert.equal((await s.criar('a1')).status, 'cache', 'passou do limite: o cache segue funcionando');
  assert.equal((await s.criar('d4', '198.51.100.7')).status, 'ok', 'outro visitante não é afetado');
  s.relogio.t += HORA + 1;
  assert.equal((await s.criar('e5')).status, 'ok');
});

test('um /64 de IPv6 conta como um visitante', async () => {
  const s = montar({ env: { CRIACOES_POR_HORA: '1' } });
  assert.equal((await s.criar('a1', '2001:db8:1:2::1')).status, 'ok');
  assert.equal((await s.criar('b2', '2001:db8:1:2:ffff::9')).status, 'limite_ip');
  assert.equal((await s.criar('b2', '2001:db8:1:3::1')).status, 'ok');
});

test('trocar de rede dentro do mesmo bloco de IPv6 não abre cota nova sem fim', async () => {
  const s = montar({ env: { CRIACOES_POR_HORA: '1' } });
  const rede = (bloco, i) => `2001:db8:${bloco}:${i.toString(16)}::1`;
  const criadas = async (bloco) => { let n = 0; for (let i = 0; i < 12; i++) n += (await s.criar(`coisa ${bloco} ${i} ${s.relogio.t}`, rede(bloco, i))).status === 'ok'; return n; };
  assert.equal(await criadas(1), 8, 'o bloco inteiro vale por 8 visitantes');
  assert.equal((await s.criar('coisa 1 0', rede(1, 99))).status, 'limite_ip');
  assert.equal((await s.criar('outra', rede(2, 0))).status, 'ok', 'outro bloco não é afetado');
  s.relogio.t += HORA + 1;
  assert.equal(await criadas(1), 8, 'a cota do bloco também volta depois de uma hora');
});

test('criação que falha devolve a cota da rede e a do bloco', async () => {
  let quebrado = true;
  const s = montar({ env: { CRIACOES_POR_HORA: '1' }, provedor: provedorFalso({ gerar: () => { if (quebrado) throw new ErroLLM('HTTP 500'); return CAIXA; } }) });
  for (let i = 0; i < 8; i++) await assert.rejects(s.criar(`coisa ${i}`, `2001:db8:1:${i}::1`), { name: 'ErroLLM' });
  quebrado = false;
  assert.equal((await s.criar('melancia', '2001:db8:1:0::1')).status, 'ok');
});

test('muitos desejos por hora também param, antes de gastar', async () => {
  const s = montar({ env: { DESEJOS_POR_HORA: '2' }, provedor: provedorFalso({ respostas: { x1: { status: 'gibberish' }, x2: { status: 'gibberish' } } }) });
  await s.criar('x1'); await s.criar('x2');
  assert.equal((await s.criar('x3')).status, 'limite_ip');
  assert.equal(s.provedor.chamadas.normalizar.length, 2);
});

const FIM_DO_DIA = Date.UTC(2026, 11, 23, 23, 59); // o teto inteiro já está liberado

test('teto diário: para de gastar, mantém o cache e zera no dia seguinte', async () => {
  const s = montar({ inicio: FIM_DO_DIA, env: { TETO_DIARIO_USD: '0.0025' }, provedor: provedorFalso({ custo: 0.001, custoMaximo: 0.001 }) });
  assert.equal((await s.criar('melancia')).status, 'ok'); // 0,002 gastos
  assert.equal((await s.criar('foguete')).status, 'teto_diario');
  assert.equal(s.provedor.chamadas.normalizar.length, 1, 'nem a normalização é chamada');
  assert.equal((await s.criar('melancia')).status, 'cache');
  s.relogio.t += DIA;
  assert.equal((await s.criar('foguete')).status, 'ok');
});

test('o teto se abre ao longo do dia: gastar tudo de uma vez para a criação por um tempo, não até amanhã', async () => {
  const env = { TETO_DIARIO_USD: '0.082', CRIACOES_POR_HORA: '1000', DESEJOS_POR_HORA: '1000' };
  const s = montar({ inicio: Date.UTC(2026, 11, 23), env, provedor: provedorFalso({ custo: 0.001, custoMaximo: 0.001 }) });
  let n = 0;
  const ateParar = async () => { const antes = n; while ((await s.criar(`coisa ${n}`)).status === 'ok') n++; return n - antes; }; // cada uma custa 0,002
  assert.equal(await ateParar(), 10, 'à meia-noite, um quarto');
  s.relogio.t += 8 * HORA; assert.equal(await ateParar(), 10, 'um terço do dia depois, mais um quarto');
  s.relogio.t += 8 * HORA; assert.equal(await ateParar(), 10);
  s.relogio.t += 8 * HORA - 1; assert.ok(await ateParar() > 0);
  assert.ok(s.limites.gastoHoje() <= 0.082, 'e no dia inteiro nunca passa do teto');
});

test('perto de acabar, quem insiste para antes, e ainda sobra para os outros', async () => {
  const env = { TETO_DIARIO_USD: '0.16', CRIACOES_POR_HORA: '100', DESEJOS_POR_HORA: '100' };
  const s = montar({ inicio: FIM_DO_DIA, env, provedor: provedorFalso({ custo: 0.001, custoMaximo: 0.001 }) });
  let n = 0, r;
  while ((r = await s.criar(`coisa ${n}`)).status === 'ok') n++; // cada uma custa 0,002: o teto daria para 79
  assert.equal(r.status, 'limite_ip', 'quem para é a cota dele, não o teto');
  assert.ok(n > 60, `com verba de sobra, a cota é a de sempre (parou em ${n})`);
  assert.equal(s.provedor.chamadas.normalizar.length, n, 'e para antes de gastar');
  for (let i = 0; i < 5; i++) assert.equal((await s.criar(`outra ${i}`, `198.51.100.${i}`)).status, 'ok');
  assert.equal((await s.criar('coisa 0')).status, 'cache', 'o que já existe não custa nada, e segue livre');
});

test('perto de acabar, um bloco de IPv6 vale por um visitante só', async () => {
  const s = montar({ inicio: FIM_DO_DIA, env: { TETO_DIARIO_USD: '0.16' }, provedor: provedorFalso({ custo: 0.0001, custoMaximo: 0.0001 }) });
  s.banco.somarGasto('2026-12-23', 0.157);
  const criadas = async (ip) => { let n = 0; for (let i = 0; i < 6; i++) n += (await s.criar(`coisa ${ip(i)}`, ip(i))).status === 'ok'; return n; };
  assert.equal(await criadas((i) => `2001:db8:1:${i}::1`), 1);
  assert.equal(await criadas((i) => `198.51.100.${i}`), 6, 'visitantes sem ligação entre si criam um cada');
});

test('sem verba para o objeto inteiro, o pedido nem é lido, e a vez conta', async () => {
  const s = montar({ inicio: Date.UTC(2026, 11, 23), env: { TETO_DIARIO_USD: '0.16' }, provedor: provedorFalso({ custo: 0.001, custoMaximo: 0.001 }) });
  s.banco.somarGasto('2026-12-23', 0.0385); // sobra 0,0015: daria para ler o pedido, mas não para desenhar
  for (let i = 0; i < 3; i++) assert.equal((await s.criar(`coisa ${i}`)).status, 'teto_diario');
  assert.equal((await s.criar('coisa 3')).status, 'limite_ip', 'insistir não ajuda');
  s.banco.somarGasto('2026-12-23', 0.002); // agora não sobra nada
  assert.equal((await s.criar('coisa 3', '198.51.100.7')).status, 'teto_diario', 'quem chega nessa hora lê o motivo certo');
  assert.equal(s.provedor.chamadas.normalizar.length, 0);
  s.relogio.t += HORA + 1;
  assert.equal((await s.criar('coisa 4')).status, 'ok', 'uma hora depois, o teto já se abriu mais');
});

test('cota zero continua zero, até perto de acabar', async () => {
  const s = montar({ inicio: FIM_DO_DIA, env: { TETO_DIARIO_USD: '0.16', CRIACOES_POR_HORA: '0' } });
  assert.equal((await s.criar('melancia')).status, 'limite_ip');
  s.banco.somarGasto('2026-12-23', 0.157);
  assert.equal((await s.criar('foguete')).status, 'limite_ip');
});

test('pedidos simultâneos não furam o teto', async () => {
  const s = montar({ inicio: FIM_DO_DIA, env: { TETO_DIARIO_USD: '0.005' }, provedor: provedorFalso({ custo: 0.001, custoMaximo: 0.001 }) });
  const r = await Promise.all(Array.from({ length: 20 }, (_, i) => s.criar(`coisa ${i}`, `203.0.113.${i}`).catch((e) => ({ status: e.name }))));
  assert.ok(s.limites.gastoHoje() <= 0.005 + 1e-9, `gastou ${s.limites.gastoHoje()}`);
  assert.ok(r.some((x) => x.status === 'teto_diario'));
});

test('dois visitantes pedindo a mesma coisa dividem uma geração', async () => {
  const s = montar();
  const [a, b] = await Promise.all([s.criar('dragão', '203.0.113.1'), s.criar('dragão', '203.0.113.2')]);
  assert.equal(a.objeto.id, b.objeto.id);
  assert.equal(s.provedor.chamadas.gerar.length, 1);
  assert.equal(s.vivos().length, 1);
});

test('geometria inválida: tenta de novo uma vez', async () => {
  const s = montar({ provedor: provedorFalso({ gerar: (_c, n) => (n === 1 ? { partes: [{ tipo: 'script', src: 'x' }] } : CAIXA) }) });
  assert.equal((await s.criar('melancia')).status, 'ok');
  assert.equal(s.provedor.chamadas.gerar.length, 2);
});

test('criação que falha não gasta a cota do visitante nem deixa rastro', async () => {
  let quebrado = true;
  const s = montar({ env: { CRIACOES_POR_HORA: '1' }, provedor: provedorFalso({ gerar: () => { if (quebrado) throw new ErroLLM('HTTP 500'); return CAIXA; } }) });
  await assert.rejects(s.criar('melancia'), { name: 'ErroLLM' });
  assert.equal(s.vivos().length, 0);
  quebrado = false;
  assert.equal((await s.criar('melancia')).status, 'ok');
});

test('chamada sem resposta conta o pior custo', async () => {
  const s = montar({ provedor: provedorFalso({ custo: 0, custoMaximo: 0.01, gerar: () => { throw new ErroLLM('sem resposta', { cobravel: true }); } }) });
  await assert.rejects(s.criar('melancia'));
  assert.ok(Math.abs(s.limites.gastoHoje() - 0.01) < 1e-9);
});

test('recusas passam direto e ficam lembradas', async () => {
  const s = montar({ provedor: provedorFalso({ respostas: { 'um emprego': { status: 'meta' }, asdf: { status: 'gibberish' }, xxx: { status: 'obsceno' } } }) });
  for (const [t, status] of [['um emprego', 'meta'], ['asdf', 'gibberish'], ['xxx', 'obsceno'], ['xxx', 'obsceno']]) assert.deepEqual(await s.criar(t), { status });
  assert.equal(s.provedor.chamadas.normalizar.length, 3);
  assert.equal(s.provedor.chamadas.gerar.length, 0);
});

test('mudou a instrução do LLM: a recusa antiga é esquecida, o objeto pronto não', async () => {
  const banco = abrirBanco(':memory:');
  const antes = montar({ banco, provedor: provedorFalso({ respostas: { espada: { status: 'obsceno' } } }) });
  assert.equal((await antes.criar('espada')).status, 'obsceno');
  assert.equal((await antes.criar('melancia')).status, 'ok');
  const depois = montar({ banco, provedor: { ...provedorFalso(), versao: 'v2' } });
  assert.equal((await depois.criar('espada')).status, 'ok');
  assert.equal((await depois.criar('melancia')).status, 'cache', 'reaproveita o modelo: nada é gerado de novo');
  assert.deepEqual(depois.provedor.chamadas.gerar, ['espada']);
});

test('a resposta do LLM também é filtrada', () => {
  const r = lerNormalizacao({ status: 'ok', conceito: 'Café <b>Olé</b>\n', rotulos: { pt: '<img src=x onerror=alert(1)>', en: 'a'.repeat(90), es: 'niño\u202Eevil', zh: 42 }, extra: 1 });
  assert.equal(r.conceito, 'cafe b ole b');
  assert.equal(r.rotulos.pt, 'img src x onerror alert 1');
  assert.equal(r.rotulos.en.length, 40);
  assert.equal(r.rotulos.es, 'niño evil');
  assert.equal(r.rotulos['zh-Hans'], r.conceito);
  for (const ruim of [null, {}, { status: 'hacked' }, { status: 'ok' }, { status: 'ok', conceito: '西瓜' }, { status: 'ok', conceito: "'-" }]) assert.equal(lerNormalizacao(ruim), null);
});

test('texto do visitante vira uma linha curta', () => {
  assert.equal(limparTexto('  uma\n\tmelancia\u0000\u200b  '), 'uma melancia');
  assert.equal(limparTexto('x'.repeat(500)).length, 120);
});

test('nem texto nem IP ficam no banco', async () => {
  const s = montar();
  await s.criar('segredo do visitante', '203.0.113.77');
  const linhas = JSON.stringify([s.banco.lembrar(s.limites.anonimo(`${s.provedor.versao}\npt\nsegredo do visitante`), 0)]);
  assert.ok(linhas.includes('"ok"'), 'a memória existe, com chave HMAC');
  assert.equal(s.banco.lembrar('segredo do visitante', 0), null);
  assert.equal(s.banco.contarIp('203.0.113.77', 'desejo', 0), 0);
});

test('provedor simulado cobre os casos da página', async () => {
  const s = montar({ provedor: criarSimulado(), env: { CRIACOES_POR_HORA: '9' } });
  const casos = { 'uma melancia': 'ok', 'um carro vermelho com portas de madeira': 'ok', automóvel: 'cache', '汽车': 'cache', saudade: 'ok', 'um emprego pra mim': 'meta', asdfgh: 'gibberish', 'a nude': 'obsceno' };
  for (const [texto, status] of Object.entries(casos)) assert.equal((await s.criar(texto)).status, status, texto);
  assert.equal((await s.criar('melancia')).objeto.rotulos['zh-Hans'], '西瓜');
});
