// O painel do dono (/admin): entrar, cuidar das órbitas, editar a página, conferir a prévia e publicar.
import { provedorFalso } from '../../server/testes/apoio.js';
import { original } from '../../src/app/catalogo.js';
import { textos } from '../../src/app/i18n.js';
import { abrir, chegar, expect, pt, recarregar, semViolacoes, test as base } from './apoio.js';

const test = base.extend({
  /** A página, com o dono já dentro do painel. */
  dono: async ({ context, page, servidor }, use) => {
    const { acesso } = servidor.painel;
    await context.addCookies([{ name: 'sp_painel', value: acesso.entrar(acesso.trocarSenha()), domain: '127.0.0.1', path: '/api/admin', httpOnly: true, sameSite: 'Strict' }]);
    await use(page);
  },
});
test.use({ modo: 'leve' }); // o site só aparece aqui para mostrar o que foi publicado

const titulo = (page) => page.getByRole('heading', { level: 1 });
const botao = (page, name, onde = page) => onde.getByRole('button', { name, exact: true });
const campo = (page, chave) => page.locator(`[id="campo-${chave}"]`);
const faixa = (page) => page.getByRole('region', { name: 'Publicação' });
const detalhe = (page) => page.getByRole('complementary');
const cartoes = (page) => page.locator('.cartao__nome');

// ── entrar ───────────────────────────────────────────────────────────────
test('sem senha criada, ensina a criar; com ela, entra onde o endereço pedia, e sair fecha', async ({ page, servidor }) => {
  await abrir(page, '/admin#/orbitas');
  await expect(page.getByText('npm run senha')).toBeVisible();
  const senha = servidor.painel.acesso.trocarSenha(), entrada = page.getByLabel('Senha', { exact: true });
  await expect(entrada).toBeFocused();
  await entrada.fill('errada');
  await page.keyboard.press('Enter');
  await expect(page.getByText('A senha não confere')).toBeVisible();
  await expect(entrada).toBeFocused();
  await botao(page, 'Mostrar senha').click();
  await entrada.fill(senha);
  await expect(entrada).toHaveAttribute('type', 'text');
  await botao(page, 'Entrar no painel').click();
  await expect(titulo(page)).toHaveText('Órbitas.');
  await expect(titulo(page)).toBeFocused();

  await recarregar(page);
  await expect(titulo(page)).toHaveText('Órbitas.');
  await botao(page, 'sair').click();
  await expect(entrada).toBeFocused();
  await expect(page.getByRole('navigation')).toHaveCount(0);
});

test('se a sessão acaba no meio, pede a senha e volta ao mesmo lugar, com o rascunho', async ({ dono: page, servidor }) => {
  await abrir(page, '/admin#/pagina/abertura');
  await campo(page, 'tagline.pt').fill('Quase perdida');
  const senha = servidor.painel.acesso.trocarSenha(); // fecha todas as sessões
  await botao(page, 'Publicar').click();
  await page.getByLabel('Senha', { exact: true }).fill(senha);
  await page.keyboard.press('Enter');
  await expect(campo(page, 'tagline.pt')).toHaveValue('Quase perdida');
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 1 no ar.');
});

// ── visão geral ──────────────────────────────────────────────────────────
test('a visão geral mostra como vai o site e leva aos objetos mais novos', async ({ dono: page, servidor }) => {
  for (const nome of ['melancia', 'carro']) { await servidor.criar(nome); servidor.relogio.t += 1000; }
  await abrir(page, '/admin');
  await expect(page.getByText('Tudo em ordem')).toBeVisible();
  await expect(page.locator('.numero').first()).toContainText('2 de 100');
  await page.getByRole('link', { name: 'carro' }).click();
  await expect(detalhe(page).getByRole('heading', { name: 'carro' })).toBeFocused();
});

test.describe('quando falta dinheiro para o LLM', () => {
  test.use({ env: { TETO_DIARIO_USD: '0' }, provedor: async ({}, use) => { await use(provedorFalso()); } }); // o simulado é de graça, e o teto não o pega
  test('o pedido não se perde, e a visão geral avisa e diz o que fazer', async ({ dono: page }) => {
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
test('criar, tirar de órbita, desfazer e bloquear valem na hora no site', async ({ dono: page, servidor }) => {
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

test('os nomes mudam nos 4 idiomas, e um nome em branco não passa', async ({ dono: page, servidor }) => {
  await servidor.criar('melancia');
  await abrir(page, '/admin#/orbitas?item=watermelon');
  const nomes = page.getByRole('group', { name: 'Nomes no site' });
  await nomes.getByLabel('inglês').fill('');
  await nomes.getByLabel('português').fill('melancia da roça');
  await botao(page, 'Salvar nomes').click();
  await expect(nomes.getByText('Falta escrever.')).toBeVisible();
  await expect(nomes.getByLabel('inglês')).toBeFocused();
  await nomes.getByLabel('inglês').fill('farm watermelon');
  await page.keyboard.press('Enter');
  await expect(detalhe(page).getByRole('heading', { name: 'melancia da roça' })).toBeVisible();
  await expect(cartoes(page)).toHaveText(['melancia da roça']);
  expect(servidor.vivos()[0].rotulos).toMatchObject({ pt: 'melancia da roça', en: 'farm watermelon', es: 'sandía' });
});

test.describe('com muitos objetos', () => {
  test.use({ provedor: async ({}, use) => { await use(provedorFalso()); } }); // o simulado junta nomes parecidos
  test('achar um: por partes, pelo nome e pela situação', async ({ dono: page, servidor }) => {
    for (let i = 1; i <= 26; i++) { await servidor.criar(`coisa ${i}`, `203.0.113.${i}`); servidor.relogio.t += 1000; }
    servidor.painel.orbitas.agir('coisa 7', 'bloquear');
    await abrir(page, '/admin#/orbitas');
    await expect(cartoes(page)).toHaveCount(24);
    await expect(page.getByText('24 de 26 objetos')).toBeVisible();
    await botao(page, 'Mostrar mais').click();
    await expect(cartoes(page)).toHaveCount(26);
    await expect(page.locator('.cartao').nth(24)).toBeFocused();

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
  });
});

test('com o teclado: abrir, fechar e voltar ao mesmo cartão', async ({ dono: page, servidor }) => {
  await servidor.criar('melancia'); servidor.relogio.t += 1000; await servidor.criar('carro');
  await abrir(page, '/admin#/orbitas');
  await page.locator('.cartao').nth(1).focus();
  await page.keyboard.press('Enter');
  await expect(detalhe(page).getByRole('heading', { name: 'melancia' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(detalhe(page)).toHaveCount(0);
  await expect(page.locator('.cartao').nth(1)).toBeFocused();
});

// ── página ───────────────────────────────────────────────────────────────
test('escrever, conferir a prévia e publicar: só então o visitante vê', async ({ dono: page, visitante }) => {
  const site = await visitante(), tagline = site.locator('[data-i18n="tagline"]');
  await abrir(page, '/admin#/pagina/abertura');
  await campo(page, 'tagline.pt').fill('Escrita no painel');
  await expect(faixa(page)).toContainText('1 mudança ainda não publicada');
  await expect(page.getByText('Mudou só em português.')).toBeVisible();

  const [previa] = await Promise.all([page.context().waitForEvent('page'), page.getByRole('link', { name: 'Ver prévia' }).click()]);
  await expect(previa.locator('[data-i18n="tagline"]')).toHaveText('Escrita no painel');
  await expect(previa.getByText('prévia: só você vê')).toBeVisible();
  await chegar(site);
  await expect(tagline).toHaveText(pt.tagline);
  await expect(site.getByText('prévia: só você vê')).toHaveCount(0);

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

test('com um campo errado, nada vai ao ar, e o foco vai até ele', async ({ dono: page, servidor }) => {
  await abrir(page, '/admin#/pagina/contato');
  await campo(page, 'contato.email').fill('sem arroba');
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

test('projetos: criar, mudar a ordem, esconder, remover e desfazer', async ({ dono: page, visitante }) => {
  await abrir(page, '/admin#/pagina/projetos');
  const cabecalhos = page.locator('.projeto summary .alv-title');
  const nomes = original('projetos').map((p) => p.titulo.pt);
  await expect(cabecalhos).toHaveText(nomes);

  await botao(page, 'Novo projeto').click();
  const novo = page.locator('.projeto').last(), noNovo = (nome, idioma) => novo.getByRole('group', { name: nome }).getByLabel(idioma);
  await expect(noNovo('Título', 'português')).toBeFocused();
  await noNovo('Título', 'português').fill('Projeto Átomo');
  await noNovo('Descrição', 'português').fill('Um teste.');
  await noNovo('Etiquetas', 'português').fill('Um, Dois');
  await expect(novo.getByLabel('Pasta')).toHaveValue('projeto-atomo');
  await botao(page, 'Repetir o português nos vazios').click();
  await expect(noNovo('Etiquetas', 'chinês')).toHaveValue('Um, Dois');
  await botao(page, 'Subir', novo).click();
  await expect(cabecalhos).toHaveText([...nomes.slice(0, 3), 'Projeto Átomo', nomes[3]]);

  const primeiro = page.locator('.projeto').first();
  await primeiro.locator('summary').click();
  await primeiro.getByLabel('Mostrar no site').uncheck();
  const segundo = page.locator('.projeto').nth(1);
  await segundo.locator('summary').click();
  await botao(page, 'Remover projeto', segundo).click();
  await expect(cabecalhos).toHaveCount(4);
  await botao(page, 'Desfazer').first().click();
  await expect(cabecalhos).toHaveCount(5);
  await expect(segundo.locator('summary')).toBeFocused();
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 1 no ar.');

  const site = await visitante();
  await chegar(site);
  await expect(site.locator('.alv-card__titulo')).toHaveText([`[1]${nomes[1]}`, `[2]${nomes[2]}`, '[3]Projeto Átomo', `[4]${nomes[3]}`]);
  expect(await site.content()).not.toContain(`"titulo":{"pt":"${nomes[0]}"`);
});

test('outra aba publicou antes: nada se perde, e o painel mostra o que mudou nos dois lugares', async ({ dono: page, servidor }) => {
  await abrir(page, '/admin#/pagina/abertura');
  await campo(page, 'tagline.pt').fill('Desta aba');
  await campo(page, 'saudacao.pt').fill('Olá, sou');
  servidor.painel.pagina.publicar({ base: 0, mudancas: { 'tagline.pt': 'Da outra aba' } });
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Outra aba publicou a versão 1');
  await expect(page.getByText('Outra aba publicou aqui também: “Da outra aba”.')).toBeVisible();
  await expect(campo(page, 'tagline.pt')).toHaveValue('Desta aba');
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 2 no ar.');
  expect(servidor.painel.pagina.noAr().mudancas).toEqual({ 'tagline.pt': 'Desta aba', 'saudacao.pt': 'Olá, sou' });

  await page.getByRole('link', { name: 'Histórico' }).click();
  await expect(page.locator('.versao')).toHaveCount(3);
  await botao(page, 'Trazer para o rascunho: versão 1').click();
  await expect(faixa(page)).toContainText('2 mudanças ainda não publicadas');
  await botao(page, 'Descartar', faixa(page)).click();
  await expect(faixa(page)).toContainText('Rascunho descartado.');
  await botao(page, 'Desfazer', faixa(page)).click();
  await botao(page, 'Publicar').click();
  await expect(faixa(page)).toContainText('Versão 3 no ar.');
  expect(servidor.painel.pagina.noAr().mudancas).toEqual({ 'tagline.pt': 'Da outra aba' });
});

test('procurar um texto leva ao campo, em qualquer parte da página', async ({ dono: page }) => {
  await abrir(page, '/admin#/pagina');
  await page.getByLabel('Procurar um texto').fill(textos('es').erroVazio.slice(0, 20));
  await botao(page, 'Que haja…: Aviso de campo vazio').click();
  await expect(campo(page, 'erroVazio.pt')).toBeFocused();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Que haja….');
});

// ── para todos ───────────────────────────────────────────────────────────
for (const [tema, width, height] of [['noite', 1280, 800], ['dia', 375, 700], ['dia', 320, 640]]) {
  test.describe(`tema ${tema} em ${width} px`, () => {
    test.use({ tema, viewport: { width, height } });
    test('todas as telas passam nas regras de acessibilidade e cabem na largura', async ({ dono: page, servidor }) => {
      for (const nome of ['melancia', 'carro']) await servidor.criar(nome);
      servidor.painel.orbitas.agir('car', 'tirar');
      servidor.painel.pagina.publicar({ base: 0, mudancas: { 'tagline.pt': 'No ar' } });
      const conferir = async (onde) => {
        await semViolacoes(page, onde);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${onde}: rolagem para o lado`).toBeLessThanOrEqual(0);
      };
      for (const [endereco, pronto] of [['#/', 'Tudo em ordem'], ['#/orbitas', '2 de 2 objetos'], ['#/orbitas?item=car', 'Pôr em órbita'], ['#/pagina/contato', 'E-mail'], ['#/pagina/captcha', 'Pergunta 1: qualia'], ['#/pagina/historico', 'Versão 1']]) {
        await abrir(page, `/admin${endereco}`);
        await expect(page.getByText(pronto, { exact: true }).filter({ visible: true }).first()).toBeVisible();
        await conferir(endereco);
      }
      await abrir(page, '/admin#/pagina/projetos');
      await botao(page, 'Novo projeto').click();
      await botao(page, 'Publicar').click();
      await expect(faixa(page)).toContainText('para publicar');
      await conferir('projeto com erros');
      await botao(page, 'sair').click();
      await expect(page.getByLabel('Senha', { exact: true })).toBeVisible();
      await page.getByText('Perdeu a senha?').click();
      await conferir('entrada');
    });
  });
}

test('quem visita o site não baixa nada do painel', async ({ page, servidor }) => {
  await chegar(page);
  expect(servidor.recebidos.filter((endereco) => /admin|painel|previa/.test(endereco))).toEqual([]);
});
