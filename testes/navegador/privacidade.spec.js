// O aviso de privacidade (/privacidade): como se chega a ele, o que diz em cada idioma e o quadro que mostra e apaga o que o site lembra.
import { SERVICOS } from '../../server/llm/servicos.js';
import { GUARDADOS } from '../../src/app/guardados.js';
import { textos } from '../../src/app/i18n.js';
import { IDENTIDADE } from '../../src/app/config.js';
import { abrir, chegar, comBorda, cookies, desejar, esperarCriado, expect, percorrerFoco, pt, quemJaVeio, responder, semViolacoes, test } from './apoio.js';

test.use({ timezoneId: 'America/Sao_Paulo' });

const p = pt.privacidade;
const memoria = (page) => page.locator('.quadro__memoria');
const dados = (page) => page.locator('.quadro dd');
const botao = (page) => page.locator('.quadro button');
const paragrafos = (page, parte) => page.locator(`section[aria-labelledby="${parte}"] .parte__texto > p`);
const apertar = async (page) => { await botao(page).focus(); await page.keyboard.press('Enter'); }; // no Safari, o clique do mouse não dá foco a um botão
/** Abre o aviso e espera a resposta do servidor. */
async function ler(page, caminho = '/privacidade') {
  await abrir(page, caminho);
  await expect(memoria(page)).not.toBeEmpty(); // o resto já vem no HTML
}
/** Alguém que já veio 7 vezes e criou uma melancia, que está em órbita. */
async function conhecido(servidor) {
  const { objeto } = await servidor.criar('uma melancia');
  return quemJaVeio(servidor, 8, { conceito: objeto.conceito });
}

// ── o caminho ────────────────────────────────────────────────────────────
test('chega-se pelo campo e pelo rodapé, e de lá se volta à parte escolhida do site, sempre no mesmo idioma', async ({ page }) => {
  const en = textos('en'), titulo = page.getByRole('heading', { level: 1, name: en.privacidade.titulo });
  await chegar(page, '/?lang=en');
  await expect(page.locator('#desejo-aviso')).toHaveText(`${en.privacidade.aviso} ${en.privacidade.link}`);
  await expect(page.locator('#desejo')).toHaveAccessibleDescription(`${en.campoAjuda} ${en.privacidade.aviso} ${en.privacidade.link}`);
  for (const onde of ['#desejo-aviso', '.rodape']) {
    await page.locator(onde).getByRole('link', { name: en.privacidade.link }).click();
    await expect(titulo).toBeVisible();
    expect(new URL(page.url()).search).toBe('?lang=en');
    await expect(page.locator('#barra [aria-current]')).toHaveText(`5:${en.privacidade.link}`);
    await expect(page.locator('#barra [aria-current]')).toBeInViewport({ ratio: 1 });
    await page.getByRole('link', { name: `4:${en.nav[4]}` }).click();
    await page.waitForURL('**/?lang=en#contato');
    await expect(page.locator('#contato')).toBeInViewport();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  }
});

test('na versão leve, que não manda nada ao LLM, o campo não diz que manda; ao carregar a completa, passa a dizer', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sp:capacidade', JSON.stringify({ versao: 1, modo: 'leve', motivo: 'forcado', em: 1 })));
  await chegar(page);
  const aviso = page.locator('#desejo-aviso'), campo = page.locator('#desejo');
  await expect(aviso).toBeHidden();
  await expect(campo).toHaveAccessibleDescription(pt.campoAjuda);
  await page.locator('#carregar').click();
  await expect(aviso).toBeVisible();
  await expect(campo).toHaveAccessibleDescription(`${pt.campoAjuda} ${p.aviso} ${p.link}`);
});

for (const [onde, idioma, width, height] of [['no computador', 'en', 1280, 720], ['num celular pequeno', 'es', 320, 568], ['num celular deitado', 'pt', 844, 390]]) {
  test(`${onde}, a linha sobre o LLM cabe na tela junto com o campo`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await chegar(page, `/?lang=${idioma}`);
    await page.locator('#barra [data-janela="1"]').click();
    await expect.poll(() => page.evaluate(() => {
      const caixa = (s) => document.querySelector(s).getBoundingClientRect();
      return caixa('#desejo-rotulo').top >= 0 && caixa('#desejo-aviso').bottom <= caixa('#barra').top;
    })).toBe(true);
    await expect(page.locator('#desejo-aviso a')).toBeInViewport({ ratio: 1 });
  });
}

// ── o que ele diz ────────────────────────────────────────────────────────
for (const [locale, idioma, dias, ano, dia] of [
  ['pt-BR', 'pt', '7 dias', '1 ano', 'Atualizado em 25 de dezembro de 2026'], ['en-US', 'en', '7 days', '1 year', 'Updated December 25, 2026'],
  ['es-MX', 'es', '7 días', '1 año', 'Actualizado el 25 de diciembre de 2026'], ['zh-CN', 'zh-Hans', '7 天', '1 年', '更新于 2026 年 12 月 25 日'],
]) {
  test.describe(`navegador em ${locale}`, () => {
    test.use({ locale });
    test('o aviso sai inteiro no idioma, com as datas e os prazos escritos nele, e cabe em qualquer largura', async ({ page }) => {
      const t = textos(idioma), { escrita, servico, visitas, ip, navegador, ausentes, direitos, ...soltos } = t.privacidade;
      await ler(page);
      await expect(page).toHaveTitle(`${soltos.titulo} · joão pedro gonçalves.`);
      await expect(page.locator('html')).toHaveAttribute('lang', t.htmlLang);
      await expect(page.locator('#atualizada')).toHaveText(dia);
      await expect(page.getByRole('heading', { level: 2 })).toHaveText([escrita, visitas, ip, navegador, ausentes, direitos].map((x) => x.titulo));
      for (const [parte, { texto }] of Object.entries({ visitas, ip, navegador, ausentes, direitos })) await expect(paragrafos(page, parte)).toHaveText(texto.map((x) => x.replace('{nome}', IDENTIDADE.completo)));
      await expect(paragrafos(page, 'escrita')).toHaveText(escrita.texto.map((x) => x.replace('{servico}', servico.ninguem).replace('{dias}', dias)));
      await expect(page.locator('.guardados code')).toHaveText(GUARDADOS.map((g) => g.nome));
      await expect(page.locator('.guardados dt .alv-meta')).toHaveText([`cookie · ${ano}`, `cookie · ${dias}`, ...Array(3).fill(`localStorage · ${navegador.semPrazo}`)]);
      await expect(page.locator('.guardados dd')).toHaveText(GUARDADOS.map((g) => navegador.itens[g.texto]));
      await expect(page.locator('body')).not.toContainText(/undefined|null|NaN|\[object|[{}]/);
      for (const width of [1280, 1061, 1060, 860, 640, 390, 320]) {
        await page.setViewportSize({ width, height: 640 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} px`).toBeLessThanOrEqual(0);
      }
    });
  });
}

test.describe('com um LLM de verdade', () => {
  test.use({ env: { PROVEDOR: 'openai', LLM_API_KEY: 'k', DIAS_DE_VIDA: '1' } });
  test('o aviso diz o nome de quem lê e o que esperar de um serviço de fora, e acompanha a troca', async ({ page, servidor }) => {
    await ler(page);
    const primeiro = paragrafos(page, 'escrita').first();
    await expect(primeiro).toHaveText(`${p.escrita.texto[0].replace('{servico}', 'OpenAI')} ${p.escrita.deFora}`);
    await expect(paragrafos(page, 'escrita').nth(1)).toContainText('cerca de 1 dia em órbita');
    servidor.llm.usar({ ...servidor.llm.provedor().conexao, servico: 'ollama', endereco: SERVICOS.ollama.enderecos.chat });
    await ler(page);
    await expect(primeiro, 'num computador do dono, nada sai para um serviço de fora').toHaveText(p.escrita.texto[0].replace('{servico}', p.servico.proprio));
  });
});

test('é uma página leve: não baixa a cena, o vídeo nem nada de outro lugar', async ({ page, servidor }) => {
  const fora = [];
  page.on('request', (r) => { if (!r.url().startsWith(servidor.url) && !r.url().startsWith('data:')) fora.push(r.url()); });
  await ler(page);
  await page.waitForLoadState('networkidle');
  expect(fora).toEqual([]);
  expect(servidor.recebidos.filter((r) => /three|cena|leve|universo|\/api\/visita/.test(r))).toEqual([]);
});

// ── o que o site lembra ──────────────────────────────────────────────────
test('o quadro mostra o que o site lembra, apaga na hora e volta a contar se a pessoa quiser', async ({ page, context, servidor }) => {
  const visita = await conhecido(servidor);
  await context.addCookies([visita, { ...visita, name: 'sp_objeto', value: 'melancia', path: '/' }]);
  await ler(page);
  await expect(dados(page)).toHaveText(['7', '23 de dezembro de 2026 às 08:00', 'melancia']);
  await expect(botao(page)).toHaveText(pt.visitas.esquecer);
  const onde = () => botao(page).evaluate((b) => b.getBoundingClientRect().top + scrollY), antes = await onde();

  await apertar(page);
  await expect(memoria(page)).toHaveText(pt.visitas.naoConta);
  await expect(memoria(page)).toHaveAttribute('role', 'status');
  await expect(botao(page)).toHaveText(pt.visitas.contar);
  await expect(botao(page)).toBeFocused();
  expect(await onde(), 'o botão não foge de quem acabou de clicar').toBeCloseTo(antes, 0);
  expect(await cookies(context)).toEqual({ sp_visita: 'nao' });
  expect(servidor.visitantes.contar().todos).toBe(0);
  expect(servidor.vivos(), 'o objeto não diz de quem é: continua em órbita').toHaveLength(1);

  await page.route('**/api/visita', (r) => r.abort(), { times: 1 });
  await apertar(page);
  await expect(memoria(page)).toHaveText(pt.erroFalha);
  await apertar(page);
  await expect(dados(page)).toHaveText(['1', '23 de dezembro de 2026 às 09:00']);
  await expect(botao(page)).toHaveText(pt.visitas.esquecer);
  expect(servidor.visitantes.contar().todos).toBe(1);
});

test('quem chega direto ao aviso não é contado, e pode pedir para nunca ser', async ({ page, context, servidor }) => {
  await ler(page);
  await expect(memoria(page)).toHaveText(p.visitas.nada);
  await expect(botao(page)).toHaveText(p.visitas.naoContar);
  expect([await cookies(context), servidor.visitantes.contar().todos]).toEqual([{}, 0]);
  let soltar;
  const demora = new Promise((ok) => { soltar = ok; });
  await page.route('**/api/visita', async (r) => { await demora; await r.continue(); });
  await botao(page).dblclick();
  await expect(botao(page)).toHaveAttribute('aria-busy', 'true');
  soltar();
  await expect(memoria(page)).toHaveText(pt.visitas.naoConta);
  expect(servidor.recebidos.filter((r) => r === '/api/visita'), 'dois cliques seguidos valem por um').toHaveLength(1);
  await chegar(page);
  await expect(page.locator('#visitas-aviso')).toHaveText(pt.visitas.naoConta);
  expect(servidor.visitantes.contar().todos).toBe(0);
});

test('voltar com o botão do navegador não mostra uma conta que já foi apagada na outra página', async ({ page, context, servidor }) => {
  const voltou = (pagina) => pagina.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); // no Chromium, o Playwright desliga a página guardada na memória
  await chegar(page);
  await desejar(page, 'uma melancia');
  await responder(page);
  await esperarCriado(page);
  const aviso = await context.newPage();
  await ler(aviso);
  await expect(dados(aviso).last()).toHaveText('melancia');
  await botao(aviso).click();
  await expect(memoria(aviso)).toHaveText(pt.visitas.naoConta);

  await page.bringToFront();
  await expect(page.locator('#visitas-aviso')).toHaveText(pt.visitas.conta);
  await voltou(page);
  await expect(page.locator('#visitas-aviso')).toHaveText(pt.visitas.naoConta);
  await expect(page.locator('#visitas-botao')).toHaveText(pt.visitas.contar);
  await expect(page.locator('#status-sessao')).toBeHidden();
  await page.locator('#visitas-botao').click();
  await expect(page.locator('#visitas-aviso')).toHaveText(pt.visitas.conta);
  await voltou(aviso);
  await expect(dados(aviso).first()).toHaveText('1');
  expect(servidor.visitantes.contar().todos).toBe(1);
});

test('se a API não responde, o aviso continua de pé, com o que o servidor escreveu na página', async ({ page }) => {
  await page.route('**/api/privacidade', (r) => r.abort());
  await abrir(page, '/privacidade');
  await expect(memoria(page)).toHaveText(pt.erroFalha);
  await expect(botao(page)).toBeHidden();
  await expect(page.locator('#atualizada')).toHaveText(/^Atualizado em \d+ de /);
  await expect(paragrafos(page, 'escrita').first()).toHaveText(p.escrita.texto[0].replace('{servico}', p.servico.ninguem));
});

test('com os cookies desligados, não há conta para apagar nem onde guardar o pedido', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'cookieEnabled', { get: () => false }));
  await ler(page);
  await expect(memoria(page)).toHaveText(p.visitas.nada);
  await expect(botao(page)).toBeHidden();
});

test('depois de usar o site inteiro, o navegador guarda só o que o aviso lista, e pelo tempo que ele diz', async ({ page, context }) => {
  await chegar(page);
  for (const controle of ['#tema', '#movimento', '#movimento']) await page.locator(controle).click();
  await desejar(page, 'uma melancia');
  await responder(page);
  await esperarCriado(page);
  await ler(page);
  const { local, resto } = await page.evaluate(async () => {
    const ver = async (lista) => { try { return await lista() ?? []; } catch { return []; } }; // o navegador pode não ter, ou não deixar
    return { local: Object.keys(localStorage), resto: (await Promise.all([() => Object.keys(sessionStorage), () => caches.keys(), () => indexedDB.databases(), () => navigator.serviceWorker.getRegistrations()].map(ver))).flat().map(String) };
  });
  const guardados = await context.cookies(), dias = Object.fromEntries(guardados.map((c) => [c.name, Math.round((c.expires - Date.now() / 1000) / 86400)]));
  expect(resto).toEqual([]);
  expect([...local, ...guardados.map((c) => c.name)].sort()).toEqual(GUARDADOS.map((g) => g.nome).sort());
  expect(dias).toEqual({ sp_visita: 365, sp_objeto: 7 });
});

// ── a prévia do dono ─────────────────────────────────────────────────────
test('a prévia mostra o rascunho e os textos do quadro sem apagar nada, e segue de uma página à outra', async ({ page, context, servidor }) => {
  await context.addCookies([await conhecido(servidor)]);
  await page.addInitScript(() => localStorage.setItem('sp:rascunho', JSON.stringify({ base: 0, mudancas: { 'privacidade.titulo.en': 'Your data' } })));
  await ler(page, '/privacidade?previa');
  await page.getByRole('navigation', { name: 'Prévia' }).getByRole('link', { name: 'en', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your data.');
  const { visitas, privacidade } = textos('en');
  for (const dito of [visitas.naoConta, privacidade.visitas.nada, visitas.naoConta]) { await botao(page).click(); await expect(memoria(page)).toHaveText(dito); }
  expect([servidor.visitantes.contar().todos, (await cookies(context)).sp_visita]).toEqual([1, 'alguem']);
  await page.getByRole('link', { name: `0:${textos('en').nav[0]}` }).click();
  await expect(page.getByText('prévia: só você vê')).toBeVisible();
  await expect(page.locator('#recepcao')).not.toBeEmpty();
  expect(new URL(page.url()).search).toBe('?previa=&lang=en');
  expect(servidor.recebidos.filter((r) => r.startsWith('/api/visita'))).toEqual([]);
});

// ── para todos ───────────────────────────────────────────────────────────
for (const [tema, width, height] of [['noite', 1280, 720], ['dia', 390, 844], ['dia', 320, 568]]) {
  test.describe(`tema ${tema} em ${width} px`, () => {
    test.use({ tema, viewport: { width, height } });
    test('o aviso passa nas regras de acessibilidade, com visitas e sem elas', async ({ page, context, servidor }) => {
      await context.addCookies([await conhecido(servidor)]);
      await ler(page);
      await expect(page.locator('#barra [aria-current]'), 'a barra rola até a página atual').toBeInViewport({ ratio: 1 });
      await semViolacoes(page, 'com visitas');
      await botao(page).click();
      await expect(memoria(page)).toHaveText(pt.visitas.naoConta);
      await semViolacoes(page, 'sem elas');
    });
  });
}

for (const [nome, tema, forcedColors] of [['tema noite', 'noite', 'none'], ['tema dia', 'dia', 'none'], ['alto contraste', 'noite', 'active']]) {
  test.describe(`foco visível, ${nome}`, () => {
    test.skip(({ browserName }) => browserName !== 'chromium', 'compara fotos: um motor basta');
    test.use({ tema, forcedColors, colorScheme: 'dark' });
    test('todo controle do aviso muda de aparência ao receber o foco', async ({ page }) => {
      await ler(page);
      const { paradas, semFoco } = await percorrerFoco(page);
      expect(semFoco).toEqual([]);
      expect(paradas).toBe(11); // assinatura, quadro, contato, [jp], 6 janelas e o tema
    });
  });
}

test.describe('alto contraste', () => {
  test.skip(({ browserName }) => browserName === 'webkit', 'o Safari não tem esse modo');
  test.use({ forcedColors: 'active', colorScheme: 'light', tema: 'dia' }); // o claro, que é o único que o Firefox simula
  test('o quadro e os botões têm borda', async ({ page }) => {
    await ler(page);
    await comBorda(page, 'main .alv-borda', 3); // o quadro, o botão dele e o contato
  });
});
