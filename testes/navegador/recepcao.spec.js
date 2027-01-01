// Quem chega: a frase conforme as visitas, o objeto de que o site se lembra e a saída para quem não quer ser contado.
import { DIA } from '../../server/testes/apoio.js';
import { textos } from '../../src/app/i18n.js';
import { chegar, cookies, desejar, esperarCriado, expect, pt, pularRitual, quemJaVeio, recarregar, responder, test } from './apoio.js';

const MEIA_HORA = 31 * 60 * 1000; // passou disso, é outra visita
const frase = (page) => page.locator('#recepcao');
const meu = (page) => page.locator('#status-sessao');
const aviso = (page) => page.locator('#visitas-aviso');
const botao = (page) => page.locator('#visitas-botao');
const apertar = async (page, alvo) => { await alvo.focus(); await page.keyboard.press('Enter'); }; // no Safari, o clique do mouse não dá foco a um botão
/** Alguém criou uma melancia, que já saiu de órbita. Devolve o cookie dessa pessoa. */
async function melanciaPerdida(servidor, visitas = 2, codigo) {
  const { objeto } = await servidor.criar('uma melancia');
  servidor.relogio.t += 8 * DIA;
  return quemJaVeio(servidor, visitas, { codigo, conceito: objeto.conceito });
}

// ── a frase ──────────────────────────────────────────────────────────────
test('cada visita tem a sua frase, e recarregar a página não conta outra', async ({ page, servidor }) => {
  await chegar(page);
  await expect(frase(page)).toBeVisible();
  expect(pt.recepcao.primeira).toContain(await frase(page).textContent());
  servidor.relogio.t += MEIA_HORA;
  for (const _ of ['voltou', 'recarregou']) { await recarregar(page); await expect(frase(page)).toHaveText('Visita número 2. Sim, estou contando.'); }
  servidor.relogio.t += MEIA_HORA;
  await recarregar(page);
  await expect(frase(page)).toHaveText('De volta mais uma vez?');
});

test('quem vem muito, quem está entre os três que mais vêm e a 42ª visita', async ({ visitante, servidor }) => {
  for (const [codigo, visitas] of [['ana', 90], ['bia', 80]]) quemJaVeio(servidor, visitas, { codigo });
  for (const [visitas, dita] of [[70, 'Se tornará Um com a singularidade.'], [12, '12 visitas. Isso já é uma órbita.'], [42, pt.recepcao.quarentaEDois[0]]]) {
    const page = await visitante();
    await page.context().addCookies([quemJaVeio(servidor, visitas, { codigo: `veio${visitas}` })]);
    await chegar(page);
    await expect(frase(page)).toHaveText(dita);
  }
});

test('a página recebe em cada idioma, com o nome do objeto nele', async ({ visitante, servidor }) => {
  for (const [locale, idioma, melancia] of [['en-US', 'en', 'watermelon'], ['es-MX', 'es', 'sandía'], ['zh-CN', 'zh-Hans', '西瓜']]) {
    const page = await visitante({ locale }), t = textos(idioma);
    await page.context().addCookies([await melanciaPerdida(servidor, 42, idioma)]);
    await chegar(page);
    await expect(frase(page)).toHaveText(t.recepcao.quarentaEDois[0]);
    await expect(meu(page)).toHaveText(`${t.trazerDeVolta} · ${melancia}`);
    await expect(aviso(page)).toHaveText(t.visitas.conta);
    await expect(botao(page)).toHaveText(t.visitas.esquecer);
  }
});

test('a frase que fala do objeto usa o nome dele no idioma de quem lê', async ({ visitante, servidor }) => {
  const { objeto } = await servidor.criar('uma melancia');
  for (const [locale, idioma, melancia] of [['en-US', 'en', 'watermelon'], ['zh-CN', 'zh-Hans', '西瓜']]) {
    const page = await visitante({ locale });
    await page.context().addCookies([quemJaVeio(servidor, 2, { codigo: idioma, conceito: objeto.conceito })]);
    await chegar(page);
    await expect(frase(page)).toHaveText(textos(idioma).recepcao.volta[2].replace('{objeto}', melancia));
  }
});

test('com os cookies desligados não há como contar, e a página nem tenta', async ({ page, servidor }) => {
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'cookieEnabled', { get: () => false }));
  await chegar(page);
  await page.waitForLoadState('networkidle');
  expect(servidor.recebidos.filter((p) => p.startsWith('/api/visita'))).toEqual([]);
  await expect(frase(page)).toBeHidden();
  await expect(aviso(page)).toBeHidden();
});

test('sem resposta do servidor, a página abre sem a frase e sem o aviso, e o resto funciona', async ({ page, servidor }) => {
  await servidor.criar('uma melancia');
  await page.route('**/api/visita', (r) => r.abort());
  await chegar(page);
  await desejar(page, 'melancia');
  await expect(page.locator('#propaganda-texto')).toHaveText(pt.propaganda.cache);
  await expect(frase(page)).toBeHidden();
  await expect(aviso(page)).toBeHidden();
});

test.describe('na versão leve', () => {
  test.use({ modo: 'leve' });
  test('a frase aparece, sem nada de órbita para trazer de volta', async ({ page, context, servidor }) => {
    await context.addCookies([await melanciaPerdida(servidor, 42)]);
    await chegar(page);
    await expect(frase(page)).toHaveText(pt.recepcao.quarentaEDois[0]);
    await expect(meu(page)).toBeHidden();
  });
});

// ── o objeto de cada um ──────────────────────────────────────────────────
test('o site lembra de quem é o objeto, mesmo sem o cookie dele, e a frase fala dele', async ({ page, context, servidor }) => {
  await chegar(page);
  await desejar(page, 'uma melancia');
  await responder(page);
  await esperarCriado(page);
  await context.clearCookies({ name: 'sp_objeto' });
  servidor.relogio.t += MEIA_HORA;
  await recarregar(page);
  await expect(frase(page)).toHaveText('O que você criou continua em órbita: melancia.');
  await expect(meu(page)).toHaveText(`${pt.emOrbita} · melancia`);
  await expect(page.locator('#orbita-nome')).toHaveText(`${pt.orbita.acompanhando} · melancia · ${pt.seuObjeto}`);
  expect((await cookies(context)).sp_objeto).toBe(servidor.vivos()[0].id);
});

test('o que saiu de órbita volta com um clique, e quem clicou continua onde estava', async ({ page, context, servidor }) => {
  await context.addCookies([await melanciaPerdida(servidor)]);
  await chegar(page);
  await expect(meu(page)).toHaveText(`${pt.trazerDeVolta} · melancia`);
  await expect(frase(page), 'e não que ele continua em órbita').toHaveText('Visita número 2. Sim, estou contando.');
  await expect(page.locator('#criar'), 'também dá para criar outra coisa').toBeVisible();
  expect(servidor.vivos()).toEqual([]);

  await apertar(page, meu(page));
  await pularRitual(page); // ele surge de novo, como da primeira vez
  await expect(meu(page)).toHaveText(`${pt.emOrbita} · melancia`);
  await expect(meu(page)).toBeFocused();
  await expect(page.locator('#orbita-nome')).toHaveText(`${pt.orbita.acompanhando} · melancia · ${pt.seuObjeto}`);
  await expect(page.locator('#criar')).toBeHidden();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  expect((await cookies(context)).sp_objeto).toBe(servidor.vivos()[0].id);

  await page.locator('#orbita-soltar').click();
  await meu(page).click(); // de volta, o botão leva a câmera até ele, como sempre
  await expect(page.locator('#orbita-painel')).toBeVisible();
  expect(servidor.vivos()).toHaveLength(1);
});

test('se não deu para trazer de volta, a página diz o motivo, e dá para tentar de novo', async ({ page, context, servidor }) => {
  await context.addCookies([await melanciaPerdida(servidor)]);
  await page.route('**/api/visita/objeto', (r) => r.abort(), { times: 1 });
  await chegar(page);
  const motivo = page.locator('#sistema-aviso');
  await meu(page).click();
  await expect(motivo).toHaveText(pt.erroFalha);
  await expect(meu(page)).toHaveText(`${pt.trazerDeVolta} · melancia`);

  const { desejosPorHora } = servidor.config.limites;
  for (let i = 0; i < desejosPorHora; i++) servidor.limites.usarIp('127.0.0.1', 'desejo');
  await meu(page).click();
  await expect(motivo).toHaveText(pt.propaganda.limite_ip);

  servidor.relogio.t += DIA;
  await meu(page).click();
  await pularRitual(page);
  await expect(meu(page)).toHaveText(`${pt.emOrbita} · melancia`);
  await expect(motivo).toBeEmpty();
});

test('clicar duas vezes seguidas não pede duas vezes', async ({ page, context, servidor }) => {
  await context.addCookies([await melanciaPerdida(servidor)]);
  await chegar(page);
  const pedidos = [];
  for (const [alvo, dito, texto] of [[meu(page), meu(page), `${pt.emOrbita} · melancia`], [botao(page), aviso(page), pt.visitas.naoConta]]) {
    const { promise: espera, resolve: soltar } = Promise.withResolvers();
    await page.route('**/api/visita**', async (r) => { pedidos.push(r.request().method()); await espera; await r.continue(); });
    await alvo.dblclick();
    await expect(alvo).toHaveAttribute('aria-busy', 'true');
    soltar();
    if (!pedidos.includes('DELETE')) await pularRitual(page);
    await expect(dito).toHaveText(texto);
    await page.unroute('**/api/visita**');
  }
  expect(pedidos).toEqual(['POST', 'DELETE']);
});

// ── a saída ──────────────────────────────────────────────────────────────
test('quem pede é esquecido: nada mais conta, o objeto deixa de ser "seu", e dá para mudar de ideia', async ({ page, context, servidor }) => {
  await chegar(page);
  await desejar(page, 'uma melancia');
  await responder(page);
  await esperarCriado(page);
  await expect(aviso(page)).toHaveText(pt.visitas.conta);

  await apertar(page, botao(page));
  await expect(aviso(page)).toHaveText(pt.visitas.naoConta);
  await expect(aviso(page)).toHaveAttribute('role', 'status');
  await expect(botao(page)).toHaveText(pt.visitas.contar);
  await expect(botao(page)).toBeFocused();
  await expect(meu(page)).toBeHidden();
  await expect(page.locator('#criar')).toBeVisible();
  await expect(page.locator('#orbita-painel')).toBeHidden();
  expect(await cookies(context)).toEqual({ sp_visita: 'nao' });
  expect(servidor.visitantes.contar().todos).toBe(0);
  expect(servidor.vivos(), 'continua em órbita, como o de qualquer um').toHaveLength(1);

  servidor.relogio.t += MEIA_HORA;
  await recarregar(page);
  await expect(aviso(page)).toHaveText(pt.visitas.naoConta);
  expect(pt.recepcao.primeira, 'para o site, é sempre alguém novo').toContain(await frase(page).textContent());
  await expect(meu(page)).toBeHidden();
  expect(servidor.visitantes.contar().todos).toBe(0);

  await page.route('**/api/visita', (r) => r.abort(), { times: 1 });
  await apertar(page, botao(page));
  await expect(aviso(page)).toHaveText(pt.erroFalha);
  await apertar(page, botao(page));
  await expect(aviso(page)).toHaveText(pt.visitas.conta);
  expect(servidor.visitantes.contar().todos).toBe(1);
});

// ── a prévia do dono ─────────────────────────────────────────────────────
test('a prévia mostra a frase de qualquer visita, sem contar nem esquecer ninguém', async ({ page, servidor }) => {
  await chegar(page, '/?previa&visita=41');
  const previa = page.getByRole('navigation', { name: 'Prévia' });
  await expect(frase(page)).toHaveText('Você de novo. Já dá para calcular o seu período orbital.');
  await previa.getByRole('link', { name: 'Próxima visita' }).click();
  await expect(frase(page)).toHaveText(pt.recepcao.quarentaEDois[0]);
  await previa.getByRole('link', { name: 'Próxima visita' }).click();
  await previa.getByRole('link', { name: 'quem mais vem' }).click();
  await expect(frase(page)).toHaveText(pt.recepcao.topo[1]);
  await previa.getByRole('link', { name: 'en', exact: true }).click();
  await expect(frase(page)).toHaveText(textos('en').recepcao.topo[1]);
  await chegar(page, '/?previa&visita=2');
  await expect(frase(page), 'o objeto é o exemplo do campo').toHaveText(`O que você criou continua em órbita: ${pt.placeholder}.`);

  await botao(page).click();
  await expect(aviso(page)).toHaveText(pt.visitas.naoConta);
  await botao(page).click();
  await expect(aviso(page)).toHaveText(pt.visitas.conta);
  expect(servidor.recebidos.filter((p) => p.startsWith('/api/visita'))).toEqual([]);
});

// ── telas pequenas ───────────────────────────────────────────────────────
for (const [width, height] of [[320, 568], [360, 640], [640, 360], [844, 390]]) {
  test(`em ${width}×${height}, a frase mais comprida não fica sob os botões das órbitas nem empurra nada para o lado`, async ({ visitante, servidor }) => {
    for (const locale of ['pt-BR', 'es-ES']) {
      const page = await visitante({ locale, viewport: { width, height } }), t = textos(locale.slice(0, 2));
      await page.context().addCookies([await melanciaPerdida(servidor, 42, locale)]);
      await chegar(page);
      await expect(frase(page)).toHaveText(t.recepcao.quarentaEDois[0]);
      await expect(meu(page)).toBeVisible();
      const caixas = await page.evaluate(() => Object.fromEntries(['#orbita-ver', '#recepcao', '#status-sessao', '.sistema__rolar'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [s, [r.left, r.top, r.right, r.bottom]]; })));
      const cruzam = ([a, b, c, d], [e, f, g, h]) => a < g && e < c && b < h && f < d;
      expect(cruzam(caixas['#orbita-ver'], caixas['#recepcao']), JSON.stringify(caixas)).toBe(false);
      expect(cruzam(caixas['#status-sessao'], caixas['.sistema__rolar']), JSON.stringify(caixas)).toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    }
  });
}
