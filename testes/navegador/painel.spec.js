// O painel do dono (/admin): cuidar das órbitas, editar a página, conferir a prévia e publicar.
import { CAIXA, json, provedorFalso } from '../../server/testes/apoio.js';
import { original } from '../../src/app/catalogo.js';
import { CAPTCHAS } from '../../src/app/captchas.js';
import { textos } from '../../src/app/i18n.js';
import { abrir, chegar, comBorda, demorado, expect, percorrerFoco, pt, quemJaVeio, recarregar, semViolacoes, test } from './apoio.js';

test.use({ comPainel: true });
test.use({ modo: 'leve' }); // o site só aparece aqui para mostrar o que foi publicado

const titulo = (page) => page.getByRole('heading', { level: 1 });
const botao = (page, name, onde = page) => onde.getByRole('button', { name, exact: true });
const campo = (page, chave) => page.locator(`[id="campo-${chave}"]`);
const faixa = (page) => page.getByRole('region', { name: 'Publicação' });
const detalhe = (page) => page.getByRole('complementary');
const cartoes = (page) => page.locator('.cartao__nome');

// ── chegar ───────────────────────────────────────────────────────────────
test('o painel abre direto onde o endereço pedia, sem pedir senha', async ({ page }) => {
  await abrir(page, '/admin#/orbitas');
  await expect(titulo(page)).toHaveText('Órbitas.');
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await page.getByRole('link', { name: '2:página' }).click();
  await expect(titulo(page)).toBeFocused();
});

test.describe('na porta pública', () => {
  test.use({ comPainel: false });
  test('/admin é um endereço que não existe', async ({ page, erros }) => {
    const resposta = await abrir(page, '/admin');
    expect(resposta.status()).toBe(404);
    await expect(page.locator('#saudacao-completa')).toContainText('João Pedro');
    erros.length = 0; // o navegador anota o 404
  });
});

// ── visão geral ──────────────────────────────────────────────────────────
test('a visão geral mostra como vai o site e leva aos objetos mais novos', async ({ page, servidor }) => {
  for (const nome of ['melancia', 'carro']) { await servidor.criar(nome); servidor.relogio.t += 1000; }
  for (const [codigo, visitas] of [['a', 2], ['b', 2], ['c', 4]]) quemJaVeio(servidor, visitas, { codigo }); // vieram 1, 1 e 3 vezes
  const numero = (nome) => page.locator('.numero').filter({ has: page.locator('dt', { hasText: nome }) });
  await abrir(page, '/admin');
  await expect(page.getByText('Tudo em ordem')).toBeVisible();
  await expect(numero('Visitantes')).toContainText('31 já voltou.');
  await expect(numero('Em órbita')).toContainText('2 de 100');
  await expect(numero('Página').getByRole('link', { name: 'Editar' })).toHaveAttribute('href', '#/pagina');
  await page.getByRole('link', { name: 'carro' }).click();
  await expect(detalhe(page).getByRole('heading', { name: 'carro' })).toBeFocused();
});

test('a visão geral diz se o LLM respondeu ao teste, ou se ali não há teste', async ({ page, servidor }) => {
  const llm = page.locator('.numero').filter({ hasText: 'LLM' });
  await abrir(page, '/admin');
  await expect(llm).toContainText('Ainda não respondeu ao teste desde que o servidor subiu.');
  await servidor.vigia.ronda();
  await recarregar(page);
  await expect(llm).toContainText('Respondeu ao teste ');
  servidor.vigia.provar = false; // como na máquina de quem desenvolve
  await recarregar(page);
  await expect(llm).toContainText('O teste diário só acontece no servidor publicado.');
});

test.describe('no servidor publicado, sem chave', () => {
  test.use({ env: { NODE_ENV: 'production', PROVEDOR: undefined } });
  test('a visão geral diz que falta escolher o LLM e leva até lá', async ({ page }) => {
    await abrir(page, '/admin');
    await expect(page.locator('.avisos')).toContainText('Falta escolher o LLM.');
    await page.getByRole('link', { name: 'Escolher o LLM →' }).click();
    await expect(titulo(page)).toBeFocused();
    await expect(page.locator('.numero')).toContainText('Ninguém consegue criar nada novo no site até você escolher um.');
    await expect(page.getByRole('link', { name: '3:llm' })).toHaveAttribute('aria-current', 'page');
  });
});

test.describe('quando falta dinheiro para o LLM', () => {
  test.use({ env: { TETO_DIARIO_USD: '0' }, provedor: async ({}, use) => { await use(provedorFalso()); } }); // o simulado é de graça, e o teto não o pega
  test('o pedido não se perde, e a visão geral avisa e diz o que fazer', async ({ page }) => {
    await abrir(page, '/admin#/orbitas');
    await page.getByLabel('Que haja…').fill('farol');
    await botao(page, 'Criar objeto').click();
    await expect(page.getByText('Acabou o que o teto do dia já liberou.')).toBeVisible();
    await expect(page.getByLabel('Que haja…')).toHaveValue('farol');
    await page.getByRole('link', { name: '0:visão-geral' }).click();
    await expect(page.locator('.avisos')).toContainText('TETO_DIARIO_USD');
  });
});

// ── órbitas ──────────────────────────────────────────────────────────────
test('criar, tirar de órbita, desfazer e bloquear valem na hora no site', async ({ page, servidor }) => {
  const noSite = () => servidor.vivos().map((o) => o.conceito);
  await abrir(page, '/admin#/orbitas');
  await expect(page.getByText('Ninguém criou nada ainda.')).toBeVisible();
  await botao(page, 'Criar objeto').click();
  await expect(page.getByText('Escreva alguma coisa para ela existir.')).toBeVisible();
  await page.getByLabel('Que haja…').fill('uma melancia');
  await page.keyboard.press('Enter');

  const lado = detalhe(page), nome = lado.getByRole('heading', { name: 'melancia' });
  await expect(nome).toBeFocused();
  await expect(lado).toContainText('melancia entrou em órbita.');
  await expect(lado.locator('.desenho__arestas')).toHaveAttribute('d', /^M/);
  await expect(cartoes(page)).toHaveText(['melancia']);
  expect(noSite()).toEqual(['watermelon']);

  await botao(page, 'Tirar de órbita', lado).click();
  await expect(lado).toContainText('Fora de órbita.');
  await expect(page.locator('.cartao')).toContainText('guardado');
  await expect(page.getByRole('link', { name: 'Guardados 1' })).toBeVisible();
  await expect(page.getByText('1 de 1 objeto')).toBeVisible();
  expect(noSite()).toEqual([]);
  await botao(page, 'Desfazer', lado).click();
  await expect(lado).toContainText('Desfeito.');
  expect(noSite()).toEqual(['watermelon']);

  await botao(page, 'Bloquear', lado).click();
  await expect(lado).toContainText('Bloqueado.');
  expect((await servidor.criar('melancia', '203.0.113.9')).status).toBe('obsceno');
  await botao(page, 'Apagar', lado).click();
  await expect(lado).toContainText('Apagado.');
  await expect(lado.getByRole('group', { name: 'Nomes no site' })).toBeHidden();
  await botao(page, 'Desfazer', lado).click();
  await expect(botao(page, 'Liberar', lado)).toBeVisible();
});

test('os nomes mudam nos 4 idiomas, e um nome em branco não passa', async ({ page, servidor }) => {
  await servidor.criar('melancia');
  await abrir(page, '/admin#/orbitas?item=watermelon');
  const nomes = page.getByRole('group', { name: 'Nomes no site' });
  await nomes.getByLabel('inglês').fill('');
  await nomes.getByLabel('português').fill('melancia da roça');
  await botao(page, 'Salvar nomes').click();
  await expect(nomes.getByText('Falta escrever.')).toBeVisible();
  await expect(nomes.getByLabel('inglês')).toBeFocused();
  await nomes.getByLabel('inglês').fill('farm watermelon');
  await page.keyboard.press('Escape');
  await page.locator('.cartao').click();
  await expect(nomes.getByLabel('inglês')).toHaveValue('farm watermelon'); // fechar sem querer não perde o que foi digitado
  await nomes.getByLabel('inglês').press('Enter');
  await expect(detalhe(page).getByRole('heading', { name: 'melancia da roça' })).toBeVisible();
  await expect(cartoes(page)).toHaveText(['melancia da roça']);
  expect(servidor.vivos()[0].rotulos).toMatchObject({ pt: 'melancia da roça', en: 'farm watermelon', es: 'sandía' });
});

test.describe('com muitos objetos', () => {
  test.use({ provedor: async ({}, use) => { await use(provedorFalso()); } }); // o simulado junta nomes parecidos
  test('achar um: por partes, pelo nome e pela situação', async ({ page, servidor }) => {
    for (let i = 1; i <= 26; i++) { await servidor.criar(`coisa ${i}`, `203.0.113.${i}`); servidor.relogio.t += 1000; }
    servidor.painel.orbitas.agir('coisa 7', 'bloquear');
    await abrir(page, '/admin#/orbitas');
    await expect(cartoes(page)).toHaveCount(24);
    await expect(page.getByText('24 de 26 objetos')).toBeVisible();
    await botao(page, 'Mostrar mais').click();
    await expect(cartoes(page)).toHaveCount(26);
    await expect(page.locator('.cartao').nth(24)).toBeFocused();
    await page.locator('.cartao').last().click(); // lá embaixo, o detalhe abre à vista
    await expect(detalhe(page).getByRole('heading', { name: 'coisa 1' })).toBeInViewport();
    await expect(botao(page, '← Fechar')).toBeInViewport();
    await botao(page, '← Fechar').click();

    const busca = page.getByLabel('Procurar pelo nome');
    await busca.fill('coisa 2');
    await expect(cartoes(page)).toHaveText(['coisa 26', 'coisa 25', 'coisa 24', 'coisa 23', 'coisa 22', 'coisa 21', 'coisa 20', 'coisa 2']);
    await busca.fill('girafa');
    await expect(page.getByText('Nada com “girafa” no nome.')).toBeVisible();
    await botao(page, 'Limpar a busca').click();
    await expect(cartoes(page)).toHaveCount(24);
    await expect(busca).toBeFocused();
    await page.getByRole('link', { name: 'Bloqueados 1' }).click();
    await expect(cartoes(page)).toHaveText(['coisa 7']);
    await page.goBack();
    await expect(cartoes(page)).toHaveCount(24);

    let soltar; // a resposta de "coisa 1" só chega depois da de "coisa 13"
    await page.route(/busca=coisa\+1&/, async (rota) => { await new Promise((r) => { soltar = r; }); await rota.continue(); });
    const atrasada = page.waitForRequest(/busca=coisa\+1&/);
    await busca.fill('coisa 1');
    const pedido = await atrasada;
    await busca.fill('coisa 13');
    await expect(cartoes(page)).toHaveText(['coisa 13']);
    soltar();
    await (await pedido.response()).finished();
    await expect(page.getByText('1 de 1 objeto')).toBeVisible();
    await expect(cartoes(page)).toHaveText(['coisa 13']);
  });
});

test.describe('com o LLM devagar', () => {
  test.use({ provedor: async ({}, use) => { await use(provedorFalso({ gerar: () => new Promise((r) => { setTimeout(r, 400, CAIXA); }) })); } });
  test('clicar duas vezes cria uma vez só, e o botão diz o que está acontecendo', async ({ page, servidor }) => {
    await abrir(page, '/admin#/orbitas');
    await page.getByLabel('Que haja…').fill('farol');
    await botao(page, 'Criar objeto').dblclick();
    await expect(botao(page, 'Desenhando…')).toBeVisible();
    await expect(detalhe(page)).toContainText('farol entrou em órbita.');
    await expect(botao(page, 'Criar objeto')).toBeVisible();
    expect(servidor.provedor.chamadas.normalizar).toEqual(['farol']);
  });
});

for (const width of [1280, 375]) {
  test.describe(`em ${width} px`, () => {
    test.use({ viewport: { width, height: 700 } });
    test('com o teclado: abrir um objeto, girar, fechar e voltar ao mesmo cartão', async ({ page, servidor }) => {
      const nomes = ['melancia', 'livro', 'cadeira', 'estrela', 'casa', 'foguete', 'planeta', 'carro'];
      for (const [i, nome] of nomes.entries()) { await servidor.criar(nome, `203.0.113.${i}`); servidor.relogio.t += 1000; }
      await abrir(page, '/admin#/orbitas');
      await expect(cartoes(page)).toHaveText(nomes.toReversed());
      await botao(page, 'Pular para o conteúdo').focus();
      await page.keyboard.press('Enter');
      await expect(titulo(page)).toBeFocused();
      const ultimo = page.locator('.cartao').last(); // no fim da lista, com a página rolada
      await ultimo.focus();
      await page.keyboard.press('Enter');
      const nome = detalhe(page).getByRole('heading', { name: 'melancia' });
      await expect(nome).toBeFocused();
      await expect(nome).toBeInViewport();
      await expect(botao(page, '← Fechar')).toBeInViewport(); // desde o começo, não do meio
      await expect(page.locator('.cartoes')).toBeVisible({ visible: width > 1000 }); // sem lugar para os dois, o detalhe toma o da lista
      const arestas = detalhe(page).locator('.desenho__arestas'), antes = await arestas.getAttribute('d');
      await page.getByLabel('Girar').press('ArrowRight');
      await expect(arestas).not.toHaveAttribute('d', antes);
      await page.keyboard.press('Escape');
      await expect(detalhe(page)).toHaveCount(0);
      await expect(ultimo).toBeFocused();
      await expect(ultimo).toBeInViewport();
    });
  });
}

test('o que não dá para fazer é explicado no lugar, com os botões que cabem agora', async ({ page, servidor }) => {
  await servidor.criar('melancia');
  await abrir(page, '/admin#/orbitas?item=watermelon');
  await expect(botao(page, 'Fixar em órbita')).toBeVisible();
  servidor.painel.orbitas.agir('watermelon', 'bloquear'); // em outra aba
  await botao(page, 'Fixar em órbita').click();
  await expect(detalhe(page)).toContainText('Este objeto está bloqueado. Libere antes.');
  await expect(botao(page, 'Liberar')).toBeVisible();
  servidor.painel.orbitas.agir('watermelon', 'apagar');
  await botao(page, 'Liberar').click();
  await expect(detalhe(page)).toContainText('Este objeto não existe mais.');
  await expect(botao(page, 'Liberar')).toHaveCount(0);

  await abrir(page, '/admin#/orbitas?item=nada');
  await expect(page.getByRole('alert')).toContainText('Este objeto não existe mais.');
  await botao(page, 'Voltar às órbitas').click();
  await expect(page.locator('.cartao')).toContainText('apagado');
  await expect(page.getByText('0 de 0 objetos')).toBeVisible(); // o cartão fica, para dar para desfazer, mas não conta
});

// ── LLM ──────────────────────────────────────────────────────────────────
const CHAVE = 'sk-uma-chave-qualquer-6789';
const doLlm = (page, nome) => page.getByLabel(nome, { exact: true });
const emUso = (page) => page.locator('.numero').first();
const erroDe = (page, nome) => doLlm(page, nome).locator('xpath=ancestor::div[contains(@class, "alv-campo")][1]').locator('.alv-campo__ajuda');

test('escolher o LLM: a chave, a lista, o teste e o desenho; depois, desfazer', async ({ page, servidor, servico }) => {
  await servidor.criar('foguete');
  await abrir(page, '/admin#/llm');
  await expect(emUso(page)).toContainText('modo simulado');
  await expect(botao(page, 'Voltar ao .env')).toBeHidden(); // já está nele
  await expect(doLlm(page, 'Serviço')).toHaveValue('openai');
  await botao(page, 'Buscar modelos').click();
  await expect(erroDe(page, 'Chave de API')).toHaveText('Cole a chave deste serviço.');
  await expect(doLlm(page, 'Chave de API')).toBeFocused();
  await doLlm(page, 'Chave de API').fill(CHAVE);
  await page.keyboard.press('Enter');
  await expect(page.locator('.recado', { hasText: '2 modelos para escolher.' })).toBeVisible();
  await expect(page.getByRole('radio', { name: /gpt-6-luna/ })).toBeChecked(); // o que o site já usou vem escolhido, com o preço
  await expect(doLlm(page, 'Entrada')).toHaveValue('0,125');

  let responder;
  servico.falha = () => new Promise((r) => { responder ??= () => { servico.falha = () => null; r(null); }; });
  await botao(page, 'Testar e usar').dblclick();
  await expect(botao(page, 'Testando…')).toBeVisible();
  await expect(page.locator('.recado', { hasText: 'O LLM está desenhando uma melancia.' })).toBeVisible();
  await expect(emUso(page)).toContainText('modo simulado'); // até o desenho chegar, nada muda
  responder();
  const dizendo = (hasText) => page.locator('.recado', { hasText }), recado = dizendo('Deu certo: “melancia”'); // por um instante há dois à vista: o de antes só some quando o novo chega
  await expect(recado).toBeVisible();
  await expect(recado).toContainText('por US$ 0,00035. O site já usa gpt-6-luna.');
  await expect(recado).toContainText('o teto de US$ 2,00 por dia dá para uns 5.700 objetos.');
  await expect(recado).toContainText('1 objeto do modo simulado saiu do site.');
  await expect(recado.locator('.desenho__arestas')).toHaveAttribute('d', /^M/);
  await expect(recado).toBeInViewport({ ratio: 1 }); // nasce embaixo do botão, e a página desce até ele
  await expect(emUso(page)).toContainText('gpt-6-luna');
  expect(servico.pedidos.filter((p) => p.corpo).length).toBe(3); // entender, embeddings e desenhar: o clique duplo não paga em dobro
  expect(servidor.vivos()).toEqual([]);

  await expect(doLlm(page, 'Chave de API')).toHaveValue(''); // guardada no servidor, não fica na tela
  await expect(page.getByText('Deixe vazio para usar a que já está guardada (…\u20606789).')).toBeVisible();
  await botao(page, 'Desfazer').click();
  await expect(dizendo('Desfeito. O site está no modo simulado.')).toBeVisible();
  await expect(botao(page, 'Desfazer')).toBeFocused();
  await expect(emUso(page)).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(dizendo('Desfeito. O site usa gpt-6-luna.')).toBeVisible();
  await expect(botao(page, 'Voltar ao .env')).toHaveAccessibleDescription('A chave sai do servidor. Volta o modo simulado.');
  await botao(page, 'Voltar ao .env').click();
  await expect(dizendo('Pronto. O site está no modo simulado.')).toBeVisible();
  await expect(page.getByText('já está guardada')).toHaveCount(0);
  expect(await page.content()).not.toContain(CHAVE);
});

test('escolher o LLM: a lista se filtra ao escrever, e o preço acompanha o modelo', async ({ page, servidor, servico }) => {
  await abrir(page, '/admin#/llm');
  await doLlm(page, 'Chave de API').fill(CHAVE);
  const nomes = page.getByRole('radio'), modelo = doLlm(page, 'Modelo'), { promise: escreveu, resolve: responder } = Promise.withResolvers();
  servico.falha = () => escreveu; // a lista demora, e o dono já começa a escrever
  await botao(page, 'Buscar modelos').click();
  await modelo.fill('sem');
  responder(null);
  await expect(nomes.filter({ visible: true })).toHaveCount(1);
  await expect(doLlm(page, 'Entrada')).toHaveValue(''); // o preço de um modelo não serve para outro
  await page.keyboard.press('Enter'); // completa, em vez de testar um pedaço de nome
  await expect(modelo).toHaveValue('modelo-sem-preco');
  await botao(page, 'Testar e usar').click();
  await expect(doLlm(page, 'Entrada')).toBeFocused();
  await expect(erroDe(page, 'Entrada')).toHaveText('Escreva só o número, como 0,25. Se for de graça, 0.');
  await doLlm(page, 'Entrada').fill('0.5');
  await doLlm(page, 'Saída').fill('1,5');
  await modelo.fill('um-que-nao-esta-na-lista');
  await expect(page.getByText('Nenhum da lista tem este nome.')).toBeVisible();
  await expect(doLlm(page, 'Saída')).toHaveValue('1,5'); // o que foi digitado fica
  await botao(page, 'Testar e usar').click();
  await expect(emUso(page)).toContainText('um-que-nao-esta-na-lista');
  expect(servidor.llm.provedor().conexao.precos).toEqual({ entrada: 0.5, saida: 1.5, vetor: 0.02 });
});

test('escolher o LLM: um próprio, na rede de casa; e a chave de um serviço não vai para outro', async ({ page, servidor, servico }) => {
  await abrir(page, '/admin#/llm');
  const sinonimos = page.getByText('Reconhecer sinônimos (opcional)');
  await expect(sinonimos).toBeVisible();
  await doLlm(page, 'Serviço').selectOption('anthropic');
  await expect(sinonimos).toBeHidden(); // ela não tem um modelo para isso
  await doLlm(page, 'Chave de API').fill(CHAVE);
  await doLlm(page, 'Serviço').selectOption('ollama');
  await expect(sinonimos).toBeVisible();
  await expect(doLlm(page, 'Chave de API')).toHaveValue('');
  await expect(doLlm(page, 'Endereço')).toHaveValue('http://localhost:11434/v1');
  servico.falha = () => Object.assign(new TypeError('x'), { cause: { code: 'ECONNREFUSED' } });
  await botao(page, 'Buscar modelos').click();
  await expect(page.locator('.recado')).toContainText(['Ninguém respondeu neste endereço. Confira se o LLM está no ar. Com o site no Docker, “localhost” é o próprio contêiner']);
  servico.falha = (url) => (url.includes('/v1/') ? null : json(404, 'não'));
  await doLlm(page, 'Serviço').selectOption('outro');
  await doLlm(page, 'Endereço').fill('http://exemplo.com');
  await botao(page, 'Buscar modelos').click();
  await expect(erroDe(page, 'Endereço')).toContainText('Fora da sua rede, só com https');
  await doLlm(page, 'Endereço').fill('http://192.168.0.7:1234');
  await botao(page, 'Buscar modelos').click();
  await expect(doLlm(page, 'Endereço')).toHaveValue('http://192.168.0.7:1234/v1');
  await expect(page.getByRole('radio')).toHaveCount(2);
  await doLlm(page, 'Endereço').fill('http://192.168.0.8:1234/v1');
  await expect(page.getByRole('radio')).toHaveCount(0); // a lista era do outro endereço
  await doLlm(page, 'Endereço').fill('http://192.168.0.7:1234/v1');
  await botao(page, 'Buscar modelos').click();
  await page.getByText('gpt-6-luna', { exact: true }).click();
  await expect(doLlm(page, 'Entrada')).toHaveValue('0,00');
  await botao(page, 'Testar e usar').click();
  await expect(page.locator('.recado', { hasText: 'Deu certo' })).toContainText('de graça');
  await expect(page.locator('.numero').nth(1)).toContainText('Este LLM não pede uma.');
  expect(servidor.llm.provedor().conexao).toMatchObject({ servico: 'outro', endereco: 'http://192.168.0.7:1234/v1', chave: '' });
  expect(servico.pedidos.some((p) => p.chave)).toBe(false);
});

test('escolher o LLM: se o modelo não aceita o raciocínio pedido, a tela diz com qual ficou', async ({ page, servidor, servico }) => {
  servico.falha = (url, corpo) => (corpo?.reasoning_effort ? json(400, { error: { message: 'Unrecognized request argument: reasoning_effort' } }) : null);
  await abrir(page, '/admin#/llm');
  await doLlm(page, 'Chave de API').fill(CHAVE);
  await doLlm(page, 'Raciocínio').selectOption('high');
  await botao(page, 'Testar e usar').click();
  await expect(page.locator('.recado', { hasText: 'Deu certo' })).toContainText('O modelo não aceita o raciocínio que você pediu: ficou “o padrão do modelo”.');
  expect(servidor.llm.provedor().conexao.esforco).toBe('');
});

test('escolher o LLM: o que não dá certo diz por quê, com as palavras do serviço, e o de antes continua', async ({ page, servico }) => {
  await abrir(page, '/admin#/llm');
  await doLlm(page, 'Chave de API').fill(CHAVE);
  servico.falha = () => json(401, { error: { message: 'Incorrect API key' } });
  await botao(page, 'Testar e usar').click();
  await expect(erroDe(page, 'Chave de API')).toHaveText('O serviço recusou a chave. Confira se ela é dele e se ainda vale. O serviço disse: “Incorrect API key”');
  await expect(doLlm(page, 'Chave de API')).toBeFocused();
  servico.falha = () => json(402, { error: { message: 'You <b>ran out</b> of credits' } });
  await botao(page, 'Testar e usar').click();
  const recado = page.locator('.recado').filter({ visible: true });
  await expect(recado).toContainText('Falta saldo na conta do serviço.');
  await expect(recado).toContainText('O serviço disse: “You <b>ran out</b> of credits”');
  await expect(emUso(page)).toContainText('modo simulado');
  await expect(doLlm(page, 'Chave de API')).toHaveValue(CHAVE); // para tentar de novo sem colar outra vez
});

// ── página ───────────────────────────────────────────────────────────────
test('escrever, conferir a prévia e publicar: só então o visitante vê', async ({ page, visitante }) => {
  const site = await visitante(), tagline = site.locator('[data-i18n="tagline"]');
  await abrir(page, '/admin#/pagina/abertura');
  await campo(page, 'tagline.pt').fill('');
  await expect(campo(page, 'tagline.pt')).toHaveAttribute('aria-invalid', 'false'); // ainda está escrevendo
  await campo(page, 'tagline.pt').pressSequentially('Escrita no painel');
  await expect(campo(page, 'tagline.pt')).toHaveValue('Escrita no painel');
  await expect(faixa(page)).toContainText('1 mudança ainda não publicada');
  await expect(page.getByText('Mudou só em português.')).toBeVisible();

  const [previa] = await Promise.all([page.context().waitForEvent('page'), page.getByRole('link', { name: 'Ver prévia' }).click()]);
  await expect(previa.locator('[data-i18n="tagline"]')).toHaveText('Escrita no painel');
  await expect(previa.getByText('prévia: só você vê')).toBeVisible();
  await chegar(site);
  await expect(tagline).toHaveText(pt.tagline);
  await expect(site.getByText('prévia: só você vê')).toHaveCount(0);

  await page.bringToFront();
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 1 no ar.');
  await expect(faixa(page).getByRole('link', { name: 'Ver o site' })).toBeFocused();
  await chegar(site);
  await expect(tagline).toHaveText('Escrita no painel');
  await chegar(site, '/?lang=en');
  await expect(tagline).toHaveText(textos('en').tagline);

  await botao(page, 'Voltar ao original: Primeira tela: Apresentação').click();
  await expect(campo(page, 'tagline.pt')).toHaveValue(pt.tagline);
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 2 no ar.');
  await chegar(site);
  await expect(tagline).toHaveText(pt.tagline);
});

test('o nome trocado no painel aparece na prévia e, publicado, em todo o site', async ({ page, visitante }) => {
  await abrir(page, '/admin#/pagina/identidade');
  await campo(page, 'identidade.nome').fill('Zoé');
  await campo(page, 'identidade.completo').fill('Zoé Ávila');
  await campo(page, 'identidade.curto').fill('zé');
  const site = await visitante(), conferir = async (onde, busca) => {
    await abrir(onde, `/${busca}`);
    await expect(onde.locator('.saudacao__nome')).toHaveText('Zoé.');
    await expect(onde.locator('.assinatura--empilhada')).toHaveText('zoé ávila.');
    await expect(onde.locator('.rodape')).toContainText('zoé ávila.');
    await expect(onde.locator('.alv-barra__chip')).toHaveText('[zé]');
    await expect(onde).toHaveTitle('zoé ávila. · Singularity Portal');
    await abrir(onde, `/privacidade${busca}`);
    await expect(onde.locator('.cabeca__assinatura')).toHaveText('zoé ávila.');
    await expect(onde.locator('#direitos + .parte__texto')).toContainText('Zoé Ávila');
  };
  const previa = await page.context().newPage();
  await conferir(previa, '?previa');
  await page.bringToFront();
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 1 no ar.');
  await conferir(site, '');
});

test('com um campo errado, nada vai ao ar, e o foco vai até ele', async ({ page, servidor }) => {
  await abrir(page, '/admin#/pagina/contato');
  await campo(page, 'contato.email').fill('sem arroba');
  await page.keyboard.press('Tab');
  await expect(campo(page, 'contato.email')).toHaveAttribute('aria-invalid', 'true'); // ao sair do campo, já se sabe
  await campo(page, 'botaoContato.pt').fill('um botão com letras demais');
  await expect(page.getByText('26 de 30')).toBeVisible();
  await campo(page, 'botaoContato.pt').fill(pt.botaoContato);
  await page.getByRole('link', { name: 'Sobre e stack' }).click();
  await campo(page, 'stack.en').fill('Python, um nome comprido demais para caber numa etiqueta só');
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Faltam acertar 2 campos para publicar');
  await expect(campo(page, 'contato.email')).toBeFocused();
  await expect(campo(page, 'contato.email')).toHaveAttribute('aria-invalid', 'true');
  expect(servidor.painel.pagina.noAr().versao).toBe(0);
  await campo(page, 'contato.email').fill('eu@exemplo.com');
  await botao(page, 'Stack: Tecnologias (inglês)', faixa(page)).click();
  await expect(campo(page, 'stack.en')).toBeFocused();
  await campo(page, 'stack.en').fill('Python, Docker');
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 1 no ar.');
  expect(servidor.painel.pagina.noAr().mudancas).toEqual({ 'contato.email': 'eu@exemplo.com', 'stack.en': ['Python', 'Docker'] });
});

const PROJETOS = original('projetos').map((p) => p.titulo.pt);
const fichas = (page) => page.locator('.ficha'), resumo = (ficha) => ficha.locator('summary'), nomesDasFichas = (page) => page.locator('.ficha summary .alv-title');

test('projetos: criar, mudar a ordem e esconder', async ({ page, visitante }) => {
  await abrir(page, '/admin#/pagina/projetos');
  await expect(nomesDasFichas(page)).toHaveText(PROJETOS);

  await botao(page, 'Novo projeto').click();
  const novo = fichas(page).last(), noNovo = (nome, idioma) => novo.getByRole('group', { name: nome }).getByLabel(idioma);
  await expect(noNovo('Título', 'português')).toBeFocused();
  await resumo(novo).click(); // fechado, publicar o abre no primeiro erro
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Faltam acertar 13 campos para publicar');
  await expect(noNovo('Título', 'português')).toBeFocused();
  await noNovo('Título', 'português').fill('Projeto Átomo');
  await noNovo('Descrição', 'português').fill('Um teste.');
  await noNovo('Etiquetas', 'português').fill('Um, Dois');
  await expect(novo.getByLabel('Pasta')).toHaveValue('projeto-atomo');
  await noNovo('Título', 'inglês').fill('Atom Project');
  await botao(page, 'Repetir o português nos vazios').click();
  await expect(noNovo('Etiquetas', 'chinês')).toHaveValue('Um, Dois');
  await expect(noNovo('Título', 'inglês')).toHaveValue('Atom Project'); // o que já está traduzido fica
  await botao(page, 'Subir', novo).click();
  await expect(nomesDasFichas(page)).toHaveText([...PROJETOS.slice(0, 3), 'Projeto Átomo', PROJETOS[3]]);

  const primeiro = fichas(page).first();
  await resumo(primeiro).click();
  await primeiro.getByLabel('Mostrar no site').uncheck();
  await expect(resumo(primeiro)).toContainText('escondido');
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 1 no ar.');

  const site = await visitante();
  await chegar(site);
  await expect(site.locator('.alv-card__titulo')).toHaveText([PROJETOS[1], PROJETOS[2], 'Projeto Átomo', PROJETOS[3]].map((nome, i) => `[${i + 1}]${nome}`));
  expect(await site.content()).not.toContain(`"titulo":{"pt":"${PROJETOS[0]}"`);
});

test('projetos: remover e voltar atrás, de um em um ou todos de uma vez', async ({ page }) => {
  await abrir(page, '/admin#/pagina/projetos');
  const segundo = fichas(page).nth(1);
  await resumo(segundo).click();
  await botao(page, 'Remover projeto', segundo).click();
  await expect(nomesDasFichas(page)).toHaveText(PROJETOS.toSpliced(1, 1));
  await expect(botao(page, 'Desfazer')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(nomesDasFichas(page)).toHaveText(PROJETOS);
  await expect(resumo(segundo)).toBeFocused();
  await expect(faixa(page)).toBeHidden();

  await botao(page, 'Subir', segundo).click();
  await expect(nomesDasFichas(page)).toHaveText([PROJETOS[1], PROJETOS[0], ...PROJETOS.slice(2)]);
  await expect(botao(page, 'Descer', fichas(page).first())).toBeFocused(); // já é o primeiro: o "Subir" saiu
  await botao(page, 'Desfazer: Projetos: Cartões').click();
  await expect(nomesDasFichas(page)).toHaveText(PROJETOS);
  await expect(page.locator('.ficha summary').first()).toBeFocused();
});

const SECOES = original('privacidade.partes').map(({ slug }) => pt.privacidade[slug].titulo);

test('aviso de privacidade: mudar uma seção, esconder outra e criar uma, só em português; publicado, o visitante lê no idioma dele', async ({ page, visitante }) => {
  await abrir(page, '/admin#/pagina/privacidade');
  await expect(nomesDasFichas(page)).toHaveText(SECOES);
  await expect(campo(page, 'privacidade.ip.texto.pt'), 'fechadas, cabem todas na tela').toBeHidden();
  const ip = fichas(page).nth(2), ausentes = fichas(page).nth(4), nova = fichas(page).filter({ has: page.locator('summary', { hasText: /nova/ }) });
  await resumo(ip).click();
  await campo(page, 'privacidade.ip.titulo.pt').fill('O IP');
  await campo(page, 'privacidade.ip.texto.pt').fill('Um.\n\nDois.');
  await expect(resumo(ip)).toHaveText('[3]O IP2 mudanças');
  await resumo(ausentes).click();
  await ausentes.getByLabel('Mostrar no site').uncheck();
  await expect(resumo(ausentes)).toContainText('escondida');
  await expect(botao(page, 'Remover seção'), 'as que vêm do código ficam').toHaveCount(0);

  await botao(page, 'Nova seção').click();
  await expect(doTexto(nova, 'Título').getByLabel('português')).toBeFocused();
  await page.keyboard.type('Onde o site mora');
  await doTexto(nova, 'Parágrafos').getByLabel('português').fill('Num servidor alugado.\n\nPago por mim.');
  for (const lugar of [6, 5]) { await botao(page, 'Subir', nova).click(); await expect(resumo(nova)).toContainText(`[${lugar}]`); }
  await botao(page, 'Traduzir', faixa(page)).click();
  await expect(faixa(page)).toContainText('4 textos traduzidos.');
  await expect(doTexto(nova, 'Parágrafos').getByLabel('inglês')).toHaveValue('[en] Num servidor alugado.\n\n[en] Pago por mim.');
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 1 no ar.');
  await expect(nova, 'publicada, deixa de ser nova').toHaveCount(0);

  const site = await visitante(), secao = (titulo) => site.getByRole('region', { name: titulo });
  await abrir(site, '/privacidade');
  await expect(site.getByRole('heading', { level: 2 })).toHaveText([SECOES[0], SECOES[1], 'O IP', SECOES[3], 'Onde o site mora', SECOES[5]]);
  await expect(secao('O IP').locator('p')).toHaveText(['Um.', 'Dois.']);
  await expect(secao('Onde o site mora').locator('p')).toHaveText(['Num servidor alugado.', 'Pago por mim.']);
  await expect(secao(SECOES[1]).locator('.quadro')).toBeVisible();
  await abrir(site, '/privacidade?lang=en');
  await expect(secao('[en] Onde o site mora').locator('p').first()).toHaveText('[en] Num servidor alugado.');
});

test('aviso de privacidade: um erro abre a seção em que está, e a que foi removida volta com um clique', async ({ page, servidor }) => {
  await abrir(page, '/admin#/pagina/privacidade');
  const ultima = fichas(page).nth(5), nova = fichas(page).nth(6), errado = campo(page, 'privacidade.direitos.titulo.en'), daNova = doTexto(nova, 'Título').getByLabel('português');
  await resumo(ultima).click();
  await errado.fill('');
  await resumo(ultima).click();
  await botao(page, 'Nova seção').click();
  await resumo(nova).click();
  for (const fechado of [errado, daNova]) await expect(fechado).toBeHidden();
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Faltam acertar 9 campos para publicar');
  await expect(resumo(nova)).toContainText('nova · 8 para acertar');
  await expect(resumo(ultima)).toContainText('1 mudança · 1 para acertar');
  await expect(errado).toBeFocused();
  await botao(page, 'Desfazer: Quem responde: Título').click();
  await botao(page, 'Seção 7: Título (português)', faixa(page)).click();
  await expect(daNova).toBeFocused();
  await page.keyboard.type('Quem hospeda');
  await doTexto(nova, 'Parágrafos').getByLabel('português').fill('Uma empresa.');
  await botao(page, 'Repetir o português nos vazios').click();

  await botao(page, 'Remover seção').click();
  await expect(nomesDasFichas(page)).toHaveText(SECOES);
  await botao(page, 'Desfazer').click();
  await expect(nomesDasFichas(page)).toHaveText([...SECOES, 'Quem hospeda']);
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 1 no ar.');
  expect(Object.keys(servidor.painel.pagina.noAr().mudancas)).toEqual(['privacidade.partes']);
  await botao(page, 'Voltar ao original: Privacidade: Seções').click();
  await expect(nomesDasFichas(page)).toHaveText(SECOES);
});

test('outra aba publicou antes: nada se perde, e o painel mostra o que mudou nos dois lugares', async ({ page, servidor }) => {
  await abrir(page, '/admin#/pagina/abertura');
  await campo(page, 'tagline.pt').fill('Desta aba');
  await campo(page, 'saudacao.pt').fill('Olá, sou');
  servidor.painel.pagina.publicar({ base: 0, mudancas: { 'tagline.pt': 'Da outra aba' } });
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Outra aba publicou a versão 1, e ela mexe em um texto que também mudou aqui.');
  await botao(page, 'Primeira tela: Apresentação (português)', faixa(page)).click();
  await expect(campo(page, 'tagline.pt')).toBeFocused();
  await expect(page.getByText('Outra aba publicou aqui também: “Da outra aba”.')).toBeVisible();
  await expect(campo(page, 'tagline.pt')).toHaveValue('Desta aba');
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 2 no ar.');
  expect(servidor.painel.pagina.noAr().mudancas).toEqual({ 'tagline.pt': 'Desta aba', 'saudacao.pt': 'Olá, sou' });

  await page.getByRole('link', { name: 'Histórico' }).click();
  await expect(page.locator('.versao')).toHaveCount(3);
  await expect(page.locator('.versao').first()).toContainText('Primeira tela: Saudação (português) e Primeira tela: Apresentação (português)');
  await botao(page, 'Trazer para o rascunho: versão 1').click();
  await expect(faixa(page)).toContainText('2 mudanças ainda não publicadas');
  await botao(page, 'Descartar', faixa(page)).click();
  await expect(faixa(page)).toContainText('Rascunho descartado.');
  await botao(page, 'Desfazer', faixa(page)).click();
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 3 no ar.');
  expect(servidor.painel.pagina.noAr().mudancas).toEqual({ 'tagline.pt': 'Da outra aba' });
});

test('procurar um texto leva ao campo, em qualquer parte da página', async ({ page }) => {
  await abrir(page, '/admin#/pagina');
  await page.getByLabel('Procurar um texto').fill(textos('es').erroVazio.slice(0, 20));
  await botao(page, 'Que haja…: Aviso de campo vazio').click();
  await expect(campo(page, 'erroVazio.es')).toBeFocused();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Que haja….');
  await page.goBack();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Nome.');

  // o que está numa ficha fechada também se acha
  await page.getByLabel('Procurar um texto').fill(textos('en').privacidade.ip.texto[0].slice(0, 20));
  await botao(page, 'O endereço IP: Parágrafos').click();
  await expect(campo(page, 'privacidade.ip.texto.en')).toBeFocused();
  await page.getByLabel('Procurar um texto').fill(original('projetos')[2].descricao.es.slice(0, 20));
  await botao(page, `Cartões: ${PROJETOS[2]}`).click();
  await expect(resumo(fichas(page).nth(2))).toBeFocused();
  await botao(page, 'Subir', fichas(page).nth(2)).click();
  await botao(page, `Cartões: ${PROJETOS[2]}`).click(); // a lista mudou depois da procura
  await expect(resumo(fichas(page).nth(1))).toBeFocused();
});

test('a prévia e o site abrem na página em que o texto está', async ({ page, visitante }) => {
  const seguir = async (nome) => { const [aberta] = await Promise.all([page.context().waitForEvent('page'), page.getByRole('link', { name: nome }).click()]); return aberta; };
  await abrir(page, '/admin#/pagina/privacidade');
  await campo(page, 'privacidade.titulo.pt').fill('Seus dados');
  const previa = await seguir('Ver prévia');
  await expect(previa.getByRole('heading', { level: 1 })).toHaveText('Seus dados.');
  await expect(previa.getByText('prévia: só você vê')).toBeVisible();
  await expect(previa.getByRole('navigation', { name: 'Prévia' }).getByRole('link', { name: 'Próxima visita' }), 'a frase que muda a cada visita é do portfólio').toHaveCount(0);

  await page.bringToFront();
  await botao(page, 'Publicar').click();
  const site = await seguir('Ver o site');
  await expect(site.getByRole('heading', { level: 1 })).toHaveText('Seus dados.');
  await expect(site.getByText('prévia: só você vê')).toHaveCount(0);
  await page.bringToFront();
  await page.getByRole('link', { name: 'Contato' }).click();
  await campo(page, 'contato.email').fill('eu@exemplo.com');
  await expect(page.getByRole('link', { name: 'Ver prévia' })).toHaveAttribute('href', '/?previa');
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 2 no ar.');
  const visita = await visitante();
  await abrir(visita, '/privacidade');
  await expect(visita.getByRole('link', { name: 'email.sh' }), 'os contatos são os mesmos nas duas páginas').toHaveAttribute('href', 'mailto:eu@exemplo.com');
});

test('duas abas abertas: o que se escreve ou publica numa aparece na outra', async ({ page }) => {
  await abrir(page, '/admin#/pagina/abertura');
  const outra = await page.context().newPage();
  await abrir(outra, '/admin#/pagina/abertura');
  await campo(page, 'saudacao.pt').fill('Olá, sou');
  await expect(campo(outra, 'saudacao.pt')).toHaveValue('Olá, sou');
  await expect(faixa(outra)).toContainText('1 mudança ainda não publicada');
  await page.bringToFront(); // `outra` abriu por cima
  await botao(page, 'Publicar').click();
  await expect(outra.getByText('No ar: a versão 1')).toBeVisible();
  await expect(faixa(outra)).toBeHidden();
  await abrir(outra, '/?previa');
  await expect(outra.getByText('prévia sem mudanças')).toBeVisible();
});

// ── a IA nos textos ──────────────────────────────────────────────────────
// Quem responde é o modo simulado: "[en] …" é uma tradução, e "… (1)", uma sugestão.
const APRESENTACAO = 'Primeira tela: Apresentação';
const doTexto = (page, nome = 'Apresentação') => page.getByRole('group', { name: nome, exact: true });

test('IA: traduz o que mudou só em português, deixa o que foi escrito à mão, e só vai ao ar ao publicar', async ({ page, visitante }) => {
  await abrir(page, '/admin#/pagina/abertura');
  await expect(botao(page, 'Traduzir')).toBeHidden();
  await campo(page, 'tagline.pt').fill('Frase nova');
  await expect(faixa(page)).toContainText('1 texto sem tradução.');
  await botao(page, `Traduzir para os outros idiomas: ${APRESENTACAO}`).click();
  await expect(faixa(page)).toContainText('Apresentação: traduzido para inglês, espanhol e chinês. Confira antes de publicar.');
  for (const idioma of ['en', 'es', 'zh-Hans']) await expect(campo(page, `tagline.${idioma}`)).toHaveValue(`[${idioma}] Frase nova`);
  await expect(campo(page, 'tagline.en')).toBeFocused(); // o botão clicado saiu da tela
  await expect(doTexto(page).getByText('Da IA. Confira.')).toHaveCount(2);
  await expect(doTexto(page).getByText('Da IA. Peça a quem fala chinês para ler.')).toBeVisible();
  await expect(faixa(page).getByText('sem tradução')).toBeHidden();

  await botao(page, 'Desfazer', faixa(page)).click();
  await expect(campo(page, 'tagline.en')).toHaveValue(textos('en').tagline);
  await expect(campo(page, 'tagline.pt')).toHaveValue('Frase nova');
  await botao(page, 'Traduzir', faixa(page)).click();
  await expect(faixa(page)).toContainText('1 texto traduzido.');
  await expect(botao(page, 'Desfazer', faixa(page))).toBeFocused();

  await campo(page, 'tagline.en').fill('By hand');
  await campo(page, 'tagline.pt').fill('Outra frase');
  await expect(doTexto(page)).toContainText('O português mudou depois da tradução.');
  await recarregar(page); // o rascunho lembra o que é da IA
  await botao(page, `Traduzir para espanhol e chinês: ${APRESENTACAO}`).click();
  await expect(campo(page, 'tagline.es')).toHaveValue('[es] Outra frase');
  await expect(campo(page, 'tagline.en')).toHaveValue('By hand');

  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 1 no ar.');
  await expect(page.getByText('Da IA. Confira.')).toHaveCount(0);
  const site = await visitante();
  for (const [idioma, frase] of [['es', '[es] Outra frase'], ['en', 'By hand']]) { await chegar(site, `/?lang=${idioma}`); await expect(site.locator('[data-i18n="tagline"]')).toHaveText(frase); }
});

test('IA: desfazer a tradução não apaga o que outra aba escreveu depois', async ({ page }) => {
  await abrir(page, '/admin#/pagina/abertura');
  await campo(page, 'tagline.pt').fill('Frase nova');
  await botao(page, `Traduzir para os outros idiomas: ${APRESENTACAO}`).click();
  await expect(faixa(page)).toContainText('traduzido para inglês, espanhol e chinês');
  const outra = await page.context().newPage();
  await abrir(outra, '/admin#/pagina/abertura');
  await campo(outra, 'tagline.en').fill('By hand');
  await expect(campo(page, 'tagline.en')).toHaveValue('By hand');
  await page.bringToFront(); // o Firefox não desenha a aba de trás, e o clique esperaria para sempre
  await botao(page, 'Desfazer', faixa(page)).click();
  await expect(campo(page, 'tagline.es')).toHaveValue(textos('es').tagline);
  await expect(campo(page, 'tagline.en')).toHaveValue('By hand');
});

test('IA: um projeto novo se escreve só em português, e um clique traduz o resto', async ({ page, servidor }) => {
  await abrir(page, '/admin#/pagina/projetos');
  await botao(page, 'Novo projeto').click();
  const novo = fichas(page).last(), noNovo = (nome, idioma) => doTexto(novo, nome).getByLabel(idioma);
  await noNovo('Título', 'português').fill('Átomo');
  await noNovo('Descrição', 'português').fill('Um teste.');
  await noNovo('Etiquetas', 'português').fill('Um, Dois');
  await expect(faixa(page)).toContainText('3 textos sem tradução.');
  await botao(page, 'Traduzir', faixa(page)).click();
  await expect(faixa(page)).toContainText('3 textos traduzidos.');
  await expect(noNovo('Descrição', 'inglês')).toHaveValue('[en] Um teste.'); // e o cartão continua aberto
  await expect(noNovo('Etiquetas', 'chinês')).toHaveValue('[zh-Hans] Um, [zh-Hans] Dois');
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 1 no ar.');
  expect(servidor.painel.pagina.noAr().mudancas.projetos.at(-1).titulo).toEqual({ pt: 'Átomo', en: '[en] Átomo', es: '[es] Átomo', 'zh-Hans': '[zh-Hans] Átomo' });
});

test('IA: sugere três textos, e o escolhido entra no rascunho já traduzido', async ({ page }) => {
  await abrir(page, '/admin#/pagina/abertura');
  const sugerir = botao(page, `Sugerir: ${APRESENTACAO}`), pedido = page.getByLabel('O que você quer?').filter({ visible: true });
  await sugerir.click();
  await expect(pedido).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(sugerir).toBeFocused();
  await expect(sugerir).toHaveAttribute('aria-expanded', 'false');

  await campo(page, 'tagline.pt').fill('');
  await sugerir.click();
  await botao(page, 'Sugerir textos').click();
  await expect(page.getByText('O texto está vazio: diga do que ele precisa falar.')).toBeVisible();
  await expect(pedido).toBeFocused();
  await pedido.fill('algo sobre contêineres');
  await page.keyboard.press('Enter');
  await expect(page.locator('.sugestao p')).toHaveText([1, 2, 3].map((n) => `algo sobre contêineres (${n})`));
  await botao(page, 'Usar e traduzir', page.locator('.sugestao').nth(1)).click();
  await expect(campo(page, 'tagline.pt')).toHaveValue('algo sobre contêineres (2)');
  await expect(campo(page, 'tagline.pt')).toBeFocused();
  await expect(faixa(page)).toContainText('Apresentação: a sugestão está no rascunho, nos 4 idiomas. Confira antes de publicar.');
  await expect(campo(page, 'tagline.es')).toHaveValue('[es] algo sobre contêineres (2)');
  await expect(sugerir).toHaveAttribute('aria-expanded', 'false');
  await botao(page, 'Desfazer', faixa(page)).click();
  await expect(campo(page, 'tagline.es')).toHaveValue(textos('es').tagline);
  await expect(campo(page, 'tagline.pt')).toHaveValue('');

  await page.getByRole('link', { name: 'Busca e prévia' }).click();
  await botao(page, 'Sugerir: No Google e na aba do navegador: Título').click();
  await botao(page, 'Sugerir textos').filter({ visible: true }).click();
  await botao(page, 'Usar').first().click(); // só existe em português: nada a traduzir
  await expect(campo(page, 'pagina.titulo')).toHaveValue(`${original('pagina.titulo')} (1)`);
  await expect(faixa(page)).toContainText('Título: a sugestão está no rascunho.');
});

test('IA: o que passa do tamanho aparece como erro, com um atalho', async ({ page }) => {
  await page.route('**/api/admin/textos/traduzir', (rota) => rota.fulfill({ json: { textos: [{ n: 0, idioma: 'es', linhas: ['x'.repeat(163)] }], custo: 0.00031, falha: { erro: 'llm', porque: 'limite', dito: '' } } }));
  await abrir(page, '/admin#/pagina/abertura');
  await campo(page, 'tagline.pt').fill('Frase nova');
  await botao(page, `Traduzir para os outros idiomas: ${APRESENTACAO}`).click();
  await expect(faixa(page)).toContainText('Apresentação: traduzido para espanhol, por US$ 0,00031. O serviço do LLM pediu para esperar');
  await expect(doTexto(page)).toContainText('Não cabe: tire 3 letras.');
  await expect(botao(page, `Traduzir para inglês e chinês: ${APRESENTACAO}`)).toBeVisible(); // o que faltou continua na fila
  await botao(page, `${APRESENTACAO} (espanhol)`, faixa(page)).click();
  await expect(campo(page, 'tagline.es')).toBeFocused();
});

test.describe('IA sem dinheiro no dia', () => {
  test.use({ env: { TETO_DIARIO_USD: '0' }, provedor: async ({}, use) => { await use(provedorFalso()); } });
  test('diz por quê, e o rascunho fica como estava', async ({ page }) => {
    await abrir(page, '/admin#/pagina/abertura');
    await campo(page, 'tagline.pt').fill('Frase nova');
    await botao(page, `Traduzir para os outros idiomas: ${APRESENTACAO}`).click();
    await expect(faixa(page)).toContainText('Acabou o que o teto do dia já liberou.');
    await expect(campo(page, 'tagline.en')).toHaveValue(textos('en').tagline);
    await botao(page, `Sugerir: ${APRESENTACAO}`).click();
    await botao(page, 'Sugerir textos').filter({ visible: true }).click();
    await expect(doTexto(page)).toContainText('Acabou o que o teto do dia já liberou.');
  });
});

test.describe('IA devagar', () => {
  test.use({ provedor: demorado('escrever') });
  test('quem escreve enquanto a IA responde fica com o que escreveu', async ({ page, provedor }) => {
    await abrir(page, '/admin#/pagina/abertura');
    await campo(page, 'tagline.pt').fill('Frase nova');
    await campo(page, 'rolar.pt').fill('desça');
    await botao(page, `Traduzir para os outros idiomas: ${APRESENTACAO}`).click();
    await expect(botao(page, `Traduzindo…: ${APRESENTACAO}`)).toHaveAttribute('aria-busy', 'true');
    await expect(faixa(page)).toContainText('1 texto sem tradução.'); // o outro
    await campo(page, 'tagline.en').fill('By hand');
    provedor.terminar();
    await expect(campo(page, 'tagline.es')).toHaveValue('[es] Frase nova');
    await expect(campo(page, 'tagline.en')).toHaveValue('By hand');
    await expect(faixa(page)).toContainText('Apresentação: traduzido para espanhol e chinês.');
  });
});

// ── CAPTCHAs e a IA do painel ────────────────────────────────────────────
const ligar = (page, nome) => page.getByRole('group', { name: 'Ligados' }).getByRole('checkbox', { name: nome });
test('os CAPTCHAs: o dono desliga um, cria outro com a IA, experimenta e publica', async ({ page, servidor }) => {
  await abrir(page, '/admin#/pagina/captcha');
  await expect(page.getByText('12 de 17 ligados.')).toBeVisible();
  const caixa = ligar(page, 'Alavanca');
  await caixa.focus();
  await page.keyboard.press('Space');
  await expect(caixa).not.toBeChecked();
  await expect(caixa, 'a lista muda e o foco fica').toBeFocused();
  await expect(page.getByText('11 de 17 ligados.')).toBeVisible();

  const descricao = page.getByLabel('Descreva o CAPTCHA');
  await botao(page, 'Criar com IA').click();
  await expect(descricao).toBeFocused();
  await descricao.fill('Empurrar a pedra');
  await botao(page, 'Criar com IA').click();
  const recado = page.locator('.recado', { hasText: '“Empurrar a pedra” está no rascunho' });
  await expect(recado).toBeVisible();
  await expect(descricao).toHaveValue('');
  await expect(page.getByText('12 de 18 ligados.')).toBeVisible();

  await botao(page, 'Experimentar', recado).click();
  const captcha = page.locator('dialog.captcha');
  await expect(captcha).toContainText('~/verificacao/Empurrar a pedra');
  await captcha.locator('.captcha__item').first().click();
  await captcha.getByRole('button', { name: pt.verificar }).click();
  await expect(captcha).toHaveCount(0);
  await expect(botao(page, 'Experimentar', recado)).toBeFocused();

  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 1 no ar.');
  const noAr = servidor.painel.pagina.publicas().captchas.filter((c) => c.visivel).map((c) => c.slug);
  expect(noAr).toHaveLength(12);
  expect(noAr).not.toContain('bonde');
  expect(noAr.some((slug) => !CAPTCHAS.some((c) => c.slug === slug)), 'o novo está no ar').toBe(true);
});

test('todo CAPTCHA desligado não se publica', async ({ page }) => {
  await abrir(page, '/admin#/pagina/captcha');
  for (const caixa of await page.getByRole('group', { name: 'Ligados' }).getByRole('checkbox').all()) await caixa.uncheck();
  await expect(page.getByText('Deixe ao menos um ligado.').first()).toBeVisible();
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('para publicar');
});

test.describe('o site já tem LLM, e o painel, ainda não', () => {
  test.use({ env: { PROVEDOR: 'openai', LLM_API_KEY: 'sk-do-site' } });
  test('o painel pede a chave do OpenCode Go, e com ela passa a criar', async ({ page, servico }) => {
    await abrir(page, '/admin#/pagina/captcha');
    await page.getByLabel('Descreva o CAPTCHA').fill('Empurrar a pedra');
    await botao(page, 'Criar com IA').click();
    await page.getByRole('link', { name: 'Ver a IA do painel →' }).click();
    const ia = page.getByRole('region', { name: 'IA do painel' });
    await expect(ia).toContainText('Sem chave: o painel não traduz');
    servico.falha = (_, corpo) => (corpo?.messages?.[0].content.startsWith('Reply with the JSON object {"ok"') ? json(200, { choices: [{ message: { content: '{"ok":true}' }, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) : null);
    await doLlm(page, 'Chave do OpenCode Go').fill(CHAVE);
    await botao(page, 'Testar e guardar', ia).click();
    await expect(ia).toContainText('Deu certo');
    await expect(ia).toContainText('Usa a chave guardada aqui');
    await expect(doLlm(page, 'Chave do OpenCode Go')).toHaveValue('');
    expect(servico.pedidos.at(-1)).toMatchObject({ chave: CHAVE, url: expect.stringContaining('opencode.ai') });
    expect(await page.content()).not.toContain(CHAVE);
    await botao(page, 'Esquecer a chave daqui', ia).click();
    await expect(ia).toContainText('Sem chave: o painel não traduz');
  });
});

// ── para todos ───────────────────────────────────────────────────────────
for (const [tema, width, height] of [['noite', 1280, 800], ['dia', 375, 700], ['dia', 320, 640]]) {
  test.describe(`tema ${tema} em ${width} px`, () => {
    test.use({ tema, viewport: { width, height } });
    const conferirEm = (page) => async (onde) => {
      await semViolacoes(page, onde);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${onde}: rolagem para o lado`).toBeLessThanOrEqual(0);
      const baixos = await page.locator('main button').filter({ visible: true }).evaluateAll((todos) => todos.filter((b) => b.offsetHeight < 24).map((b) => b.getAttribute('aria-label') ?? b.textContent));
      expect(baixos, `${onde}: baixos demais para o dedo, se a linha quebrar`).toEqual([]);
    };
    test('todas as telas passam nas regras de acessibilidade e cabem na largura', async ({ page, servidor }) => {
      const conferir = conferirEm(page);
      for (const nome of ['melancia', 'carro']) await servidor.criar(nome);
      servidor.painel.orbitas.agir('car', 'tirar');
      servidor.painel.pagina.publicar({ base: 0, mudancas: { 'tagline.pt': 'No ar' } });
      for (const [endereco, pronto] of [['#/', 'Tudo em ordem'], ['#/orbitas', '2 de 2 objetos'], ['#/orbitas?item=car', 'Pôr em órbita'], ['#/pagina/identidade', 'Nome completo'], ['#/pagina/contato', 'E-mail'], ['#/pagina/captcha', '12 de 17 ligados.'], ['#/pagina/privacidade', 'Seções'], ['#/pagina/historico', 'Versão 1'], ['#/llm', 'modo simulado']]) {
        await abrir(page, `/admin${endereco}`);
        await expect(page.getByText(pronto, { exact: true }).filter({ visible: true }).first()).toBeVisible();
        await conferir(endereco);
      }
    });

    test('e também com erros, mudanças e textos da IA', async ({ page }) => {
      const conferir = conferirEm(page);
      await abrir(page, '/admin#/pagina/captcha');
      await page.getByLabel('Descreva o CAPTCHA').fill('Empurrar a pedra');
      await botao(page, 'Criar com IA').click();
      await botao(page, 'Ver os textos').click();
      await conferir('CAPTCHA criado pela IA');
      await botao(page, 'Descartar').click();
      await abrir(page, '/admin#/pagina/projetos');
      await botao(page, 'Novo projeto').click();
      await botao(page, 'Publicar').click();
      await expect(faixa(page)).toContainText('para publicar');
      await conferir('projeto com erros');
      await botao(page, 'Descartar').click();
      await abrir(page, '/admin#/pagina/privacidade');
      await resumo(fichas(page).nth(1)).click();
      await botao(page, 'Nova seção').click();
      await botao(page, 'Publicar').click();
      await expect(faixa(page)).toContainText('para publicar');
      await conferir('aviso com uma seção aberta e outra com erros');
      await botao(page, 'Descartar').click();
      await abrir(page, '/admin#/pagina/abertura');
      await campo(page, 'tagline.pt').fill('Frase nova');
      await botao(page, 'Traduzir', faixa(page)).click();
      await expect(faixa(page)).toContainText('1 texto traduzido.');
      await campo(page, 'rolar.pt').fill('desça');
      await botao(page, `Sugerir: ${APRESENTACAO}`).click();
      await botao(page, 'Sugerir textos').click();
      await expect(page.locator('.sugestao')).toHaveCount(3);
      await conferir('textos da IA');
      await abrir(page, '/admin#/llm');
      await doLlm(page, 'Chave de API').fill(CHAVE);
      await botao(page, 'Buscar modelos').click();
      await expect(page.locator('.recado', { hasText: '2 modelos para escolher.' })).toBeVisible();
      await botao(page, 'Testar e usar').click();
      await expect(botao(page, 'Desfazer')).toBeVisible();
      await conferir('LLM escolhido');
      await doLlm(page, 'Entrada').fill('');
      await botao(page, 'Testar e usar').click();
      await conferir('LLM com erro');
    });
  });
}

for (const [nome, tema, forcedColors] of [['tema noite', 'noite', 'none'], ['tema dia', 'dia', 'none'], ['alto contraste', 'noite', 'active']]) {
  test.describe(`foco visível, ${nome}`, () => {
    test.skip(({ browserName }) => browserName !== 'chromium', 'compara fotos: um motor basta');
    test.use({ tema, forcedColors, colorScheme: 'dark', reducedMotion: 'reduce' });
    test('todo tipo de controle muda de aparência ao receber o foco', async ({ page, servidor }) => {
      for (const nome of ['melancia', 'carro']) await servidor.criar(nome);
      const conferir = async (minimo) => {
        const { paradas, semFoco } = await percorrerFoco(page, { umDeCada: true });
        expect(semFoco, page.url()).toEqual([]);
        expect(paradas, page.url()).toBeGreaterThan(minimo);
      };
      await abrir(page, '/admin#/orbitas?item=watermelon');
      await expect(detalhe(page)).toBeVisible();
      await conferir(25);
      await abrir(page, '/admin#/pagina/projetos');
      await page.locator('.ficha summary').first().click();
      await page.getByLabel('Mostrar no site').first().uncheck(); // com uma mudança, aparecem os botões de publicar e de desfazer
      await page.locator('.ficha .campo__sugerir').first().click();
      await botao(page, 'Sugerir textos').filter({ visible: true }).click();
      await expect(page.locator('.sugestao')).toHaveCount(3);
      await expect(botao(page, 'Sugerir textos').filter({ visible: true })).not.toHaveClass(/alv-ativo/);
      await conferir(45);
      await abrir(page, '/admin#/llm');
      await doLlm(page, 'Chave de API').fill(CHAVE);
      await botao(page, 'Buscar modelos').click();
      await expect(page.locator('.recado', { hasText: '2 modelos para escolher.' })).toBeVisible();
      await expect(botao(page, 'Buscar modelos')).not.toHaveClass(/alv-ativo/); // por 1 s depois do clique, a Borda fica cheia com ou sem o foco
      await conferir(18);
    });
  });
}

test.describe('alto contraste', () => {
  test.skip(({ browserName }) => browserName === 'webkit', 'o Safari não tem esse modo');
  test.use({ forcedColors: 'active', colorScheme: 'light', tema: 'dia', reducedMotion: 'reduce' }); // o claro, que é o único que o Firefox simula
  test('campos, botões, cartões e versões têm borda, e dá para ver o que está escolhido', async ({ page, servidor }) => {
    for (const nome of ['melancia', 'carro']) await servidor.criar(nome);
    servidor.painel.pagina.publicar({ base: 0, mudancas: { 'tagline.pt': 'No ar' } });
    /** Não escolhido num endereço, escolhido no outro: a foto muda. O mouse fica onde está. */
    const muda = async (alvo, antes, depois) => {
      const fotos = [];
      for (const endereco of [antes, depois]) { await abrir(page, `/admin${endereco}`); fotos.push(await alvo.screenshot({ animations: 'disabled' })); }
      expect(fotos[0].equals(fotos[1]), `${antes} → ${depois}`).toBe(false);
    };
    await muda(page.getByRole('link', { name: '1:órbitas' }), '#/', '#/orbitas');
    await muda(page.getByRole('link', { name: 'Fixados 0' }), '#/orbitas', '#/orbitas?situacao=fixado');
    await muda(page.locator('.cartao', { hasText: 'melancia' }), '#/orbitas?item=car', '#/orbitas?item=watermelon');
    await comBorda(page, 'main .alv-borda', 20); // desejo, criar, busca, 5 filtros, 2 cartões, desenho, 4 ações, 4 nomes e salvar
    await muda(page.getByRole('link', { name: 'Contato' }), '#/pagina/abertura', '#/pagina/contato');
    await campo(page, 'contato.email').fill('eu@exemplo.com');
    await comBorda(page, 'main .alv-borda:not(.publicacao *)', 16); // procura, 3 endereços e 3 textos nos 4 idiomas
    await comBorda(page, '.publicacao .alv-borda', 2); // publicar e ver prévia
    await abrir(page, '/admin#/pagina/projetos');
    await comBorda(page, '.ficha', PROJETOS.length);
    await abrir(page, '/admin#/pagina/historico');
    await comBorda(page, '.versao', 2);
    await abrir(page, '/admin#/llm');
    await expect(emUso(page)).toBeVisible();
    await comBorda(page, 'main .alv-borda', 15); // o que está em uso, 9 campos, buscar e testar; na IA do painel, 2 campos e testar
  });
});

test('quem visita o site não baixa nada do painel', async ({ page, servidor }) => {
  await chegar(page);
  await abrir(page, '/privacidade');
  await expect(page.locator('.quadro dd').first()).toBeVisible();
  expect(servidor.recebidos.filter((endereco) => /admin|painel|previa/.test(endereco))).toEqual([]);
});
