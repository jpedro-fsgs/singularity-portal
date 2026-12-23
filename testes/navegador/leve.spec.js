// Versão leve e teste de capacidade: quem recebe o vídeo no lugar da cena, e o que dá para fazer com ele.
import { abrir, chegar, desejar, expect, pt, recarregar, test } from './apoio.js';

const video = (page) => page.locator('.leve__video').evaluate((v) => ({ arquivo: v.currentSrc.split('/').pop(), instante: v.currentTime, parado: v.paused, pronto: v.readyState }));
const salvo = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sp:capacidade')));
const modoLeve = (page) => expect(page.locator('html')).toHaveClass(/modo-leve/, { timeout: 40_000 });
/** Quem pediu menos movimento ou menos dados não baixa nem um pedaço do vídeo. */
async function soAImagem(page, servidor) {
  await expect(page.locator('#movimento')).toHaveText(pt.movimento.pausado);
  await page.waitForLoadState('networkidle');
  expect([...new Set(servidor.recebidos.filter((p) => p.startsWith('/leve/')))]).toEqual(['/leve/noite-paisagem.webp']);
}

test.describe('na versão leve', () => {
  test.use({ modo: 'leve', movimento: null });

  test('o vídeo toca, troca de tema sem voltar ao início e lembra a pausa', async ({ page }) => {
    await chegar(page);
    await expect.poll(async () => (await video(page)).instante).toBeGreaterThan(1);
    const antes = await video(page);
    expect(antes).toMatchObject({ arquivo: 'noite-paisagem.mp4', parado: false });

    await page.locator('#tema').click();
    await expect.poll(async () => (await video(page)).pronto).toBeGreaterThan(2);
    const depois = await video(page);
    expect(depois).toMatchObject({ arquivo: 'dia-paisagem.mp4', parado: false });
    expect(depois.instante).toBeGreaterThanOrEqual(antes.instante);

    await page.locator('#movimento').click();
    await expect(page.locator('#movimento')).toHaveText(pt.movimento.pausado);
    expect((await video(page)).parado).toBe(true);
    await recarregar(page);
    await expect(page.locator('#movimento')).toHaveText(pt.movimento.pausado);
    expect((await video(page)).parado).toBe(true);
  });

  test('"Que haja…" responde só com a propaganda e não chama a API', async ({ page, servidor }) => {
    await chegar(page);
    await desejar(page, 'uma melancia');
    await expect(page.locator('#propaganda-texto')).toHaveText(pt.propaganda.leve);
    expect(servidor.recebidos.filter((p) => p.startsWith('/api/'))).toEqual([]);
  });

  test('"carregar mesmo assim" abre a versão completa, e a escolha fica salva', async ({ page }) => {
    await chegar(page);
    await page.locator('#carregar').click();
    await expect(page.locator('#cena canvas')).toBeVisible();
    await expect(page.locator('.leve__video')).toHaveCount(0);
    expect(await salvo(page)).toMatchObject({ modo: 'completa', motivo: 'forcado' });
    await recarregar(page);
    await expect(page.locator('#cena canvas')).toBeVisible();
  });

  test('a tela em pé recebe o vídeo em pé', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await chegar(page);
    await expect.poll(async () => (await video(page)).arquivo).toBe('noite-retrato.mp4');
  });
});

test.describe('primeira visita', () => {
  test.use({ modo: null, movimento: null });

  test.describe('com menos movimento pedido ao aparelho', () => {
    test.use({ reducedMotion: 'reduce' });
    test('vem só a imagem, a preferência não fica salva e dá para ligar o vídeo', async ({ page, servidor }) => {
      await chegar(page);
      await soAImagem(page, servidor);
      expect(await salvo(page)).toBeNull();
      await page.locator('#movimento').click();
      await expect.poll(async () => (await video(page)).instante).toBeGreaterThan(0.3);
    });
  });

  test('com economia de dados, vem só a imagem', async ({ page, servidor }) => {
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true }), configurable: true }));
    await chegar(page);
    await soAImagem(page, servidor);
    expect(await salvo(page)).toBeNull();
  });

  test('sem WebGL2 por placa de vídeo, vai para a leve sem baixar o three.js', async ({ page, servidor }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (tipo, opcoes) { return opcoes?.failIfMajorPerformanceCaveat ? null : original.call(this, tipo, opcoes); };
    });
    await chegar(page);
    await modoLeve(page);
    expect(await salvo(page)).toMatchObject({ modo: 'leve', motivo: 'sem-webgl2' });
    expect(servidor.recebidos.filter((p) => p.includes('/cena-'))).toEqual([]);
  });

  test('num aparelho lento, a medição da chegada escolhe a leve', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 }); // a lentidão vem do freio, não do tamanho da cena
    await page.addInitScript(frear, 40);
    await abrir(page);
    await modoLeve(page);
    expect((await salvo(page)).motivo).toMatch(/^medido-\d+fps$/);
    await expect(page.locator('#cena canvas')).toHaveCount(0);
  });
});

test.describe('aparelho que fica lento depois de aprovado', () => {
  test.use({ modo: null, movimento: 'ligado', viewport: { width: 640, height: 360 } });
  test('perde o desfoque do vidro primeiro, e só depois cai na leve', async ({ page }) => {
    await page.addInitScript(() => { if (!localStorage.getItem('sp:capacidade')) localStorage.setItem('sp:capacidade', JSON.stringify({ versao: 1, modo: 'completa', motivo: 'medido-60fps', em: 1 })); });
    await page.addInitScript(frear, 48);
    await abrir(page);
    await expect(page.locator('html')).toHaveClass(/sem-blur/, { timeout: 30_000 });
    await expect(page.locator('html')).not.toHaveClass(/modo-leve/);
    await modoLeve(page);
    expect((await salvo(page)).motivo).toMatch(/^monitor-\d+fps$/);
  });
});

/** Cada quadro passa a custar pelo menos `ms` de processador, como num aparelho fraco. */
function frear(ms) {
  const original = window.requestAnimationFrame;
  window.requestAnimationFrame = (f) => original((t) => { const fim = performance.now() + ms; while (performance.now() < fim); f(t); });
}

// Lacuna conhecida: o 3D falha ao montar e a página fica sem cena nenhuma. Quando for corrigida,
// o Playwright acusa que o teste passou, e é só tirar o test.fail().
test.describe('sem 3D nenhum', () => {
  test.use({ modo: 'leve' });
  test('"carregar mesmo assim" volta para a versão leve', async ({ page, erros }) => {
    test.fail();
    await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
    await chegar(page);
    const cena = page.waitForResponse(/\/cena-/);
    await page.locator('#carregar').click();
    await cena;
    await expect(page.locator('.leve__video')).toBeVisible({ timeout: 5000 });
    erros.length = 0; // o three.js reclama por conta própria quando não consegue abrir o WebGL
  });
});
