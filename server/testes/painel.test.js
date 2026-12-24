// O painel do dono (/admin): quem entra, e o que se faz com as órbitas.
import assert from 'node:assert/strict';
import test from 'node:test';
import { criarApp } from '../app.js';
import { DIA, HORA, montar, ok, provedorFalso } from './apoio.js';

/** O servidor, com o dono já dentro. `pedir` devolve [código, resposta]. */
async function subir(opcoes) {
  const s = montar(opcoes), app = await criarApp(s);
  let cookie = '';
  const pedir = async (method, url, payload, headers = {}) => {
    const r = await app.inject({ method, url: `/api/admin${url}`, payload, headers: { cookie, ...headers } });
    return [r.statusCode, r.body && r.json(), r];
  };
  const entrar = async (senha = s.painel.acesso.trocarSenha()) => {
    const [, , r] = await pedir('POST', '/sessao', { senha });
    cookie = r.headers['set-cookie']?.split(';')[0] ?? '';
    return senha;
  };
  await entrar();
  const situacao = async (conceito) => (await pedir('GET', '/orbitas'))[1].itens.find((i) => i.conceito === conceito)?.situacao;
  return { ...s, app, pedir, entrar, situacao, noSite: () => s.vivos().map((o) => o.conceito) };
}

const ROTAS = [['GET', '/resumo'], ['GET', '/orbitas'], ['GET', '/orbitas/manga'], ['POST', '/orbitas', { texto: 'x' }], ['POST', '/orbitas/manga/apagar'], ['POST', '/orbitas/manga/tirar'],
  ['PUT', '/orbitas/manga/nomes', { pt: 'x', en: 'x', es: 'x', 'zh-Hans': 'x' }], ['POST', '/desfazer', { id: 'x'.repeat(36) }], ['GET', '/pagina'], ['PUT', '/pagina', { base: 0, mudancas: { 'tagline.pt': 'x' } }]];

// ── quem entra ──────────────────────────────────────────────────────────
test('a senha sai do servidor, entra como foi copiada ou digitada, e trocá-la fecha quem estava dentro', async () => {
  const { app, pedir, entrar, painel, banco } = await subir();
  const senha = await entrar();
  assert.match(senha, /^([0-9a-hjkmnp-tv-z]{4}-){4}[0-9a-hjkmnp-tv-z]{4}$/);
  assert.ok(!banco.senha().includes(senha), 'o banco só guarda o resumo');
  for (const jeito of [senha, ` ${senha.toUpperCase()} `, senha.replaceAll('-', ' '), senha.replaceAll('0', 'O').replaceAll('1', 'l')]) assert.equal((await pedir('POST', '/sessao', { senha: jeito }))[0], 200, jeito);
  for (const errada of ['', 'x', senha.slice(1), `${senha}0`]) assert.deepEqual((await pedir('POST', '/sessao', { senha: errada })).slice(0, 2), [401, { erro: 'senha_errada' }]);

  assert.equal((await pedir('GET', '/resumo'))[0], 200);
  painel.acesso.trocarSenha();
  assert.equal((await pedir('GET', '/resumo'))[0], 401, 'a sessão de antes não vale mais');
  assert.equal((await pedir('POST', '/sessao', { senha }))[0], 401, 'nem a senha');
  assert.deepEqual((await app.inject('/api/admin/sessao')).json(), { dentro: false, temSenha: true });
});

test('antes de criar a senha, ninguém entra', async () => {
  const s = montar(), app = await criarApp(s);
  assert.deepEqual((await app.inject('/api/admin/sessao')).json(), { dentro: false, temSenha: false });
  assert.equal((await app.inject({ method: 'POST', url: '/api/admin/sessao', payload: { senha: '' } })).statusCode, 401);
});

test('sem sessão, não se lê nem se muda nada, e a página continua a mesma', async () => {
  const { app, criar, noSite, painel } = await subir();
  await criar('manga');
  for (const cookie of ['', 'sp_painel=', `sp_painel=${'A'.repeat(43)}`, 'outro=1']) {
    for (const [method, url, payload] of ROTAS) {
      const r = await app.inject({ method, url: `/api/admin${url}`, payload, headers: { cookie } });
      assert.deepEqual([r.statusCode, r.json()], [401, { erro: 'sem_sessao' }], `${method} ${url}`);
    }
  }
  assert.deepEqual([noSite(), painel.pagina.noAr().versao], [['manga'], 0]);
});

test('a sessão vale 30 dias, e sair fecha só a deste navegador', async () => {
  const { app, painel, relogio } = await subir();
  const senha = painel.acesso.trocarSenha(), aqui = painel.acesso.entrar(senha), outro = painel.acesso.entrar(senha);
  const sair = await app.inject({ method: 'DELETE', url: '/api/admin/sessao', headers: { cookie: `sp_painel=${aqui}` } });
  assert.match(sair.headers['set-cookie'], /^sp_painel=; .*Max-Age=0/);
  assert.deepEqual([painel.acesso.vale(aqui), painel.acesso.vale(outro)], [false, true]);
  relogio.t += 30 * DIA - 1; assert.ok(painel.acesso.vale(outro));
  relogio.t += 1; assert.ok(!painel.acesso.vale(outro));
});

test('o cookie não chega a scripts nem a outros sites, e por HTTPS só volta por HTTPS', async () => {
  const { pedir, painel } = await subir({ env: { CONFIAR_PROXY: 'loopback' } });
  const senha = painel.acesso.trocarSenha();
  const [, , http] = await pedir('POST', '/sessao', { senha }), [, , https] = await pedir('POST', '/sessao', { senha }, { 'x-forwarded-proto': 'https', 'x-forwarded-for': '203.0.113.1' });
  assert.match(http.headers['set-cookie'], /^sp_painel=[\w-]{43}; Path=\/api\/admin; Max-Age=2592000; HttpOnly; SameSite=Strict$/);
  assert.match(https.headers['set-cookie'], /; SameSite=Strict; Secure$/);
});

test('outro site aberto no mesmo navegador não muda nada em nome do dono', async () => {
  const { pedir, criar, noSite } = await subir();
  await criar('manga');
  const tentar = async (headers) => (await pedir('POST', '/orbitas/manga/tirar', undefined, { host: 'portal.exemplo', ...headers }))[0];
  for (const h of [{ 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }, { origin: 'https://outro.exemplo' }, { origin: 'null' }]) assert.equal(await tentar(h), 403, JSON.stringify(h));
  assert.deepEqual(noSite(), ['manga']);
  assert.equal(await tentar({ 'sec-fetch-site': 'same-origin', origin: 'https://portal.exemplo' }), 200);
  assert.equal(await tentar({ origin: 'https://portal.exemplo' }), 200, 'navegador sem Sec-Fetch-Site');
});

// ── órbitas ─────────────────────────────────────────────────────────────
test('tirar, pôr, bloquear, liberar e apagar valem na hora no site, e cada um se desfaz', async () => {
  const { pedir, criar, noSite, provedor } = await subir();
  const [antes] = [(await criar('manga')).objeto];
  const agir = async (acao) => { const [codigo, r] = await pedir('POST', `/orbitas/manga/${acao}`); assert.equal(codigo, 200, acao); return r; };
  const voltar = async ({ desfazer }) => (await pedir('POST', '/desfazer', { id: desfazer }))[1].item;

  const fora = await agir('tirar');
  assert.deepEqual([fora.item.situacao, fora.item.entrouEm, noSite()], ['guardado', null, []]);
  assert.equal((await voltar(fora)).situacao, 'orbita');
  assert.deepEqual((await pedir('GET', '/orbitas'))[1].itens[0].entrouEm, antes.criadoEm, 'com a data de antes');

  await agir('tirar');
  assert.deepEqual([(await agir('por')).item.situacao, noSite()], ['orbita', ['manga']]);

  const bloqueado = await agir('bloquear');
  assert.deepEqual([bloqueado.item.situacao, noSite(), (await criar('manga', '203.0.113.9')).status], ['bloqueado', [], 'obsceno']);
  assert.deepEqual((await pedir('POST', '/orbitas/manga/por')).slice(0, 2), [409, { erro: 'bloqueado' }]);
  assert.equal((await agir('liberar')).item.situacao, 'guardado');

  await agir('por');
  const apagado = await agir('apagar');
  assert.deepEqual([apagado.item, noSite(), await pedir('GET', '/orbitas').then(([, r]) => r.itens)], [null, [], []]);
  assert.deepEqual([(await voltar(apagado)).conceito, noSite(), provedor.chamadas.gerar.length], ['manga', ['manga'], 1]);
});

test('só a última mudança de cada objeto se desfaz, e uma vez só', async () => {
  const { pedir, criar, situacao } = await subir();
  await criar('manga'); await criar('uva');
  const agir = async (conceito, acao) => (await pedir('POST', `/orbitas/${conceito}/${acao}`))[1].desfazer;
  const primeira = await agir('manga', 'tirar'), segunda = await agir('manga', 'bloquear'), outra = await agir('uva', 'apagar');
  const desfazer = async (id) => (await pedir('POST', '/desfazer', { id }))[0];
  assert.deepEqual([await desfazer(primeira), await desfazer(segunda), await desfazer(segunda), await desfazer(outra)], [410, 200, 410, 200]);
  assert.deepEqual([await situacao('manga'), await situacao('uva')], ['guardado', 'orbita']);
  await agir('uva', 'fixar'); await desfazer(await agir('uva', 'bloquear'));
  assert.ok((await pedir('GET', '/orbitas/uva'))[1].item.fixado, 'o fixado volta fixado');
});

test('ficam guardados os 100 últimos desfazeres', async () => {
  const { pedir, banco } = await subir(), ids = [];
  for (let i = 0; i <= 100; i++) { banco.bloquear(`coisa ${i}`, 0); ids.push((await pedir('POST', `/orbitas/coisa ${i}/bloquear`))[1].desfazer); }
  assert.deepEqual([(await pedir('POST', '/desfazer', { id: ids[0] }))[0], (await pedir('POST', '/desfazer', { id: ids[1] }))[0]], [410, 200]);
});

test('objeto fixado não vence nem sai para dar lugar, e ao soltar o prazo recomeça', async () => {
  const { pedir, criar, noSite, relogio } = await subir({ env: { MAX_OBJETOS: '4', CRIACOES_POR_HORA: '100' } });
  await criar('manga');
  const [, { item }] = await pedir('POST', '/orbitas/manga/fixar');
  assert.deepEqual([item.fixado, item.saiEm], [true, null]);
  relogio.t += 8 * DIA;
  for (const c of ['a1', 'b1', 'c1', 'd1']) { relogio.t += 1000; await criar(c); }
  assert.deepEqual(noSite(), ['manga', 'b1', 'c1', 'd1'], 'saiu o mais antigo dos outros');

  const [, { item: solto }] = await pedir('POST', '/orbitas/manga/soltar');
  assert.deepEqual([solto.fixado, solto.saiEm], [false, relogio.t + 7 * DIA]);
  relogio.t += 7 * DIA; assert.deepEqual(noSite(), []);
  assert.equal((await pedir('POST', '/orbitas/manga/fixar'))[1].item.situacao, 'orbita', 'fixar também traz de volta quem saiu');
});

test('metade da órbita fica sempre para os visitantes', async () => {
  const { pedir, criar } = await subir({ env: { MAX_OBJETOS: '4', CRIACOES_POR_HORA: '100' } });
  for (const c of ['a1', 'b1', 'c1']) await criar(c);
  const fixar = async (c) => (await pedir('POST', `/orbitas/${c}/fixar`)).slice(0, 2);
  assert.deepEqual([(await fixar('a1'))[0], (await fixar('b1'))[0], await fixar('c1')], [200, 200, [409, { erro: 'muitos_fixados' }]]);
  assert.equal((await fixar('a1'))[0], 200, 'o que já está fixado não conta de novo');
  assert.deepEqual((await pedir('GET', '/resumo'))[1].orbitas, { orbita: 3, guardado: 0, bloqueado: 0, fixado: 2, maximo: 4, maxFixados: 2 });
});

test('a resposta pronta do universo não segura um objeto vencido, com ou sem fixados', async () => {
  const { pedir, criar, noSite, relogio } = await subir();
  await criar('manga'); await pedir('POST', '/orbitas/manga/fixar');
  relogio.t += DIA; await criar('uva');
  assert.deepEqual(noSite(), ['manga', 'uva']);
  relogio.t += 7 * DIA;
  const [, { itens, contagem }] = await pedir('GET', '/orbitas'); // nem a lista do painel, mesmo que ninguém tenha aberto o site
  assert.deepEqual([itens.map((i) => [i.conceito, i.situacao]), contagem.orbita], [[['uva', 'guardado'], ['manga', 'orbita']], 1]);
  assert.deepEqual(noSite(), ['manga']);
});

test('trocar os nomes muda os 4 idiomas no site, sem mexer no desenho', async () => {
  const { pedir, criar, vivos } = await subir();
  const { objeto } = await criar('manga');
  const nomes = { pt: ' Manga  rosa ', en: 'mango', es: 'mango', 'zh-Hans': '芒果' };
  const [codigo, r] = await pedir('PUT', '/orbitas/manga/nomes', nomes);
  assert.deepEqual([codigo, r.item.rotulos], [200, { ...nomes, pt: 'Manga rosa' }]);
  assert.deepEqual(vivos(), [{ ...objeto, rotulos: r.item.rotulos }]);
  assert.deepEqual((await pedir('PUT', '/orbitas/manga/nomes', { ...nomes, es: ' !!! ' })).slice(0, 2), [400, { erro: 'nome_vazio' }]);
  assert.equal((await pedir('PUT', '/orbitas/manga/nomes', { pt: 'x' }))[0], 400);
  assert.equal((await pedir('PUT', '/orbitas/nada/nomes', nomes))[0], 404);
  await pedir('POST', '/desfazer', { id: r.desfazer }); assert.deepEqual(vivos(), [objeto]);
});

test('o dono cria sem o limite por visitante, mas dentro do teto do dia', async () => {
  const { pedir, provedor, noSite } = await subir({ env: { CRIACOES_POR_HORA: '1', DESEJOS_POR_HORA: '1' }, provedor: provedorFalso({ respostas: { 'um emprego': { status: 'meta' } } }) });
  for (const texto of ['manga', 'uva', 'pera']) {
    const [codigo, r] = await pedir('POST', '/orbitas', { texto });
    assert.deepEqual([codigo, r.status, r.item.conceito, r.item.situacao], [200, 'ok', texto, 'orbita']);
  }
  assert.deepEqual(noSite(), ['manga', 'uva', 'pera']);
  assert.equal((await pedir('POST', '/orbitas', { texto: 'manga' }))[1].status, 'cache');
  assert.deepEqual((await pedir('POST', '/orbitas', { texto: 'um emprego' }))[1], { status: 'meta', item: null });
  assert.equal(provedor.chamadas.gerar.length, 3);

  const semVerba = await subir({ env: { TETO_DIARIO_USD: '0' } });
  assert.deepEqual((await semVerba.pedir('POST', '/orbitas', { texto: 'manga' }))[1], { status: 'teto_diario', item: null });
  assert.equal(semVerba.provedor.chamadas.normalizar.length, 0);
});

test('a lista vem do mais novo ao mais antigo, em partes, com busca sem acento e contagem por situação', async () => {
  const { pedir, criar, relogio } = await subir({ env: { CRIACOES_POR_HORA: '100', DESEJOS_POR_HORA: '100' }, provedor: provedorFalso({ respostas: { avião: ok('airplane', { pt: 'avião', zh: '飞机' }) } }) });
  for (let i = 0; i < 29; i++) { if (i % 2) relogio.t += 1000; await criar(`coisa ${i}`); } // pares com a mesma data
  await criar('avião');
  await pedir('POST', '/orbitas/airplane/fixar'); await pedir('POST', '/orbitas/coisa 0/tirar'); await pedir('POST', '/orbitas/coisa 1/bloquear');
  const listar = async (filtro = {}) => (await pedir('GET', `/orbitas?${new URLSearchParams(filtro)}`))[1];

  const primeira = await listar(), { entrouEm, criadoEm, conceito } = primeira.itens.at(-1);
  const segunda = await listar({ em: entrouEm ?? criadoEm, conceito });
  assert.deepEqual([primeira.itens.length, primeira.mais, segunda.itens.length, segunda.mais], [24, true, 6, false]);
  const datas = [...primeira.itens, ...segunda.itens].map((i) => i.entrouEm ?? i.criadoEm);
  assert.deepEqual(datas, datas.toSorted((a, b) => b - a));
  assert.equal(new Set([...primeira.itens, ...segunda.itens].map((i) => i.conceito)).size, 30, 'nenhum repetido, nenhum pulado');
  assert.deepEqual(primeira.contagem, { orbita: 28, guardado: 1, bloqueado: 1, fixado: 1 });

  for (const busca of ['aviao', 'AVIÃO', 'airpl', '飞机']) assert.deepEqual((await listar({ busca })).itens.map((i) => i.conceito), ['airplane'], busca);
  assert.deepEqual((await listar({ busca: 'aviao' })).contagem, { orbita: 1, guardado: 0, bloqueado: 0, fixado: 1 });
  for (const [situacao, quem] of [['guardado', ['coisa 0']], ['bloqueado', ['coisa 1']], ['fixado', ['airplane']]]) assert.deepEqual((await listar({ situacao })).itens.map((i) => i.conceito), quem, situacao);
  for (const estranho of ['%', '_', "' OR 1=1 --"]) assert.deepEqual((await listar({ busca: estranho })).itens, [], estranho);
  assert.equal((await pedir('GET', '/orbitas?situacao=tudo'))[0], 400);

  assert.deepEqual((await pedir('GET', '/orbitas/airplane'))[1].item, (await listar({ busca: 'aviao' })).itens[0], 'aberto direto pelo endereço');
  assert.deepEqual((await pedir('GET', '/orbitas/nada')).slice(0, 2), [404, { erro: 'nao_encontrado' }]);
});

test('o resumo diz como vai o site', async () => {
  const { pedir, criar, vigia, relogio } = await subir();
  assert.deepEqual((await pedir('GET', '/resumo'))[1].llm, { nome: 'falso', provar: true, provadoEm: null });
  await vigia.ronda(); await criar('manga'); relogio.t += HORA;
  const [, r] = await pedir('GET', '/resumo');
  assert.deepEqual(r.llm, { nome: 'falso', provar: true, provadoEm: relogio.t - HORA });
  assert.deepEqual([r.avisos, r.copiadoEm, r.pagina, r.gasto.teto], [[], null, { versao: 0, publicadaEm: null }, 2]);
  assert.ok(r.gasto.hoje > 0 && r.gasto.liberado > r.gasto.hoje && r.gasto.liberado < 2);
});
