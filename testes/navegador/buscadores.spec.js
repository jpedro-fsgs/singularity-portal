// A página como o servidor a entrega: inteira sem JavaScript, no idioma do endereço, e igual à que o navegador montaria.
import { readFileSync } from 'node:fs';
import { textos } from '../../src/app/i18n.js';
import { abrir, chegar, expect, test } from './apoio.js';

const en = textos('en'), LUGARES = '[data-i18n], [data-janela], [data-bloco], [data-i18n-rotulo]';

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('o portfólio e o aviso se leem inteiros, e se vai de um ao outro', async ({ page }) => {
    await abrir(page, '/en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    for (const { titulo, descricao } of en.projetos) {
      await expect(page.getByRole('heading', { level: 3, name: titulo })).toBeVisible();
      await expect(page.getByText(descricao)).toBeVisible();
    }
    for (const texto of [...en.sobre, en.contatoTexto]) await expect(page.getByText(texto)).toBeVisible();
    await page.locator('.rodape').getByRole('link', { name: en.privacidade.link }).click();
    await expect(page).toHaveURL(/\/en\/privacidade$/);
    await expect(page.getByRole('heading', { name: en.privacidade.ip.titulo })).toBeVisible();
    await page.getByRole('link', { name: `2:${en.nav[2]}` }).click();
    await expect(page).toHaveURL(/\/en#projetos$/);
  });
  test('enviar o campo não põe no endereço o que a pessoa escreveu', async ({ page, servidor }) => {
    await abrir(page, '/');
    await page.locator('#desejo').fill('um segredo');
    await page.locator('#criar-botao').click();
    await expect(page).toHaveURL(/\/\?$/);
    expect(servidor.recebidos.filter((r) => r.includes('segredo'))).toEqual([]);
  });
});

for (const caminho of ['/', '/privacidade']) {
  test(`${caminho}: o servidor escreve o mesmo que o navegador escreveria`, async ({ page }) => {
    for (const idioma of ['pt', 'zh-Hans']) {
      const url = `${caminho}?lang=${idioma}`;
      const pronta = await (await page.request.get(url)).text();
      const crua = readFileSync(`dist/${caminho === '/' ? 'index' : 'privacidade'}.html`, 'utf8');
      await page.route(`**${url}`, (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: crua }));
      await abrir(page, url);
      if (caminho !== '/') await expect(page.locator('#memoria')).not.toBeEmpty(); // os fatos chegaram
      const [servidor, navegador] = await page.evaluate(([html, lugares]) => [new DOMParser().parseFromString(html, 'text/html'), document].map((doc) => {
        const copia = doc.cloneNode(true);
        copia.querySelectorAll('#memoria, #memoria-botao, #movimento, #tema').forEach((n) => n.replaceChildren()); // só o navegador sabe
        copia.querySelectorAll('i').forEach((n) => n.remove()); // os traços das bordas
        copia.querySelectorAll('a[href]').forEach((n) => { const { origin, pathname, hash } = new URL(n.getAttribute('href'), location.href); n.setAttribute('href', origin + pathname + hash); }); // o navegador leva ?lang= adiante
        return [copia.title, copia.documentElement.lang, copia.querySelector('meta[name="description"]').content,
          ...[...copia.querySelectorAll(lugares)].map((n) => [n.dataset.i18n ?? n.dataset.janela ?? n.dataset.bloco, n.textContent, n.getAttribute('aria-label'), [...n.querySelectorAll('*')].map((f) => `${f.tagName}.${f.id} ${f.getAttribute('href') ?? ''}`).join('|')])];
      }), [pronta, LUGARES]);
      expect(servidor.length).toBeGreaterThan(10);
      expect(navegador).toEqual(servidor);
    }
  });
}

test('/en abre em inglês em qualquer navegador e continua em /en', async ({ page }) => {
  await chegar(page, '/en');
  await expect(page.locator('[data-i18n="tagline"]')).toHaveText(en.tagline);
  await page.locator('#desejo-aviso').getByRole('link').click();
  await expect(page).toHaveURL(/\/en\/privacidade$/);
  await expect(page.locator('#memoria')).toContainText(en.privacidade.visitas.vezes);
});

test.describe('num navegador em espanhol', () => {
  test.use({ locale: 'es-MX' });
  test('a raiz abre em espanhol, sem mudar de endereço', async ({ page }) => {
    await chegar(page);
    await expect(page.locator('[data-i18n="tagline"]')).toHaveText(textos('es').tagline);
    await expect(page).toHaveURL(/:\d+\/$/);
  });
});
