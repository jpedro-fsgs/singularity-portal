// Idiomas, tamanhos de tela, rolagem e movimento.
import { textos } from '../../src/app/i18n.js';
import { abrir, acomodar, chegar, comVizinhos, demorado, desejar, esperarCriado, expect, guardarDesenho, pt, responder, test } from './apoio.js';

const rolaDeLado = (page) => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
const irPara = (page, alvo) => page.locator(alvo).evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));

// ── idiomas: o do navegador escolhe, e o que não existe cai no inglês ────
for (const [locale, lang] of [['pt-PT', 'pt-BR'], ['en-GB', 'en'], ['es-MX', 'es'], ['zh-HK', 'zh-Hans'], ['fr-FR', 'en']]) {
  test.describe(`navegador em ${locale}`, () => {
    test.use({ locale });
    test(`página em ${lang}, sem texto faltando e sem rolar de lado`, async ({ page }) => {
      await chegar(page);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      const vazios = await page.locator('[data-i18n], [data-janela], #tema, #movimento, .alv-card__titulo, .alv-card__descricao').evaluateAll((n) => n.filter((e) => !e.textContent.trim()).map((e) => e.outerHTML));
      expect(vazios).toEqual([]);
      await expect(page.locator('body')).not.toContainText(/undefined|null|NaN|\[object/);
      expect(await rolaDeLado(page)).toBe(false);
      await page.setViewportSize({ width: 360, height: 640 });
      expect(await rolaDeLado(page)).toBe(false);
    });
  });
}

// ── barra de baixo ───────────────────────────────────────────────────────
for (const idioma of ['pt', 'en', 'es', 'zh']) {
  test(`a barra em ${idioma} cabe ou rola em qualquer largura, com a janela atual à vista`, async ({ page }) => {
    await chegar(page, `/?lang=${idioma}`);
    const barra = page.locator('#barra');
    for (const width of [1280, 1061, 1060, 844, 768, 641, 390]) {
      await page.setViewportSize({ width, height: 700 });
      const cortada = await barra.evaluate((b) => b.scrollWidth > b.clientWidth && getComputedStyle(b).overflowX !== 'auto');
      expect(cortada, `${width} px`).toBe(false);
    }
    await irPara(page, '#contato');
    const atual = page.locator('[aria-current]');
    await expect(atual).toHaveAttribute('href', '#contato');
    await expect(atual).toBeInViewport({ ratio: 1 });
  });
}

// ── tamanhos ─────────────────────────────────────────────────────────────
for (const [zoom, width, height] of [['200%', 640, 360], ['400%', 320, 256]]) {
  test(`com zoom de ${zoom} nada rola de lado e dá para criar`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await chegar(page);
    for (const alvo of ['#sistema', '#que-haja', '#projetos', '#sobre', '#contato']) {
      await irPara(page, alvo);
      expect(await rolaDeLado(page), alvo).toBe(false);
    }
    await desejar(page, 'uma melancia');
    await responder(page);
    await esperarCriado(page);
  });
}

test.describe('num celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, tema: 'dia' });
  test('dá para criar só com toques', async ({ page }) => {
    await chegar(page);
    await page.locator('#desejo').fill('uma melancia');
    await page.locator('#criar-botao').tap();
    await expect(page.locator('#captcha')).toBeVisible();
    await page.locator('#captcha').locator('.captcha__agir, button[type=submit]').tap();
    await esperarCriado(page);
    await expect(page.locator('#propaganda-texto')).toBeInViewport();
    expect(await rolaDeLado(page)).toBe(false);
  });
});

test('a cena vai do topo da tela até a barra, mesmo depois de rolar', async ({ page }) => {
  await chegar(page);
  for (const alvo of ['#sistema', '#que-haja', '#contato']) {
    await irPara(page, alvo);
    const sobra = await page.evaluate(() => { const c = document.querySelector('#cena canvas').getBoundingClientRect(), b = document.querySelector('#barra').getBoundingClientRect(); return [c.left, c.top, innerWidth - c.right, Math.round(b.top - c.bottom)]; });
    expect(sobra, alvo).toEqual([0, 0, 0, 0]);
  }
});

test('um grão de poeira rente à câmera não vira um quadrado na tela', async ({ page }) => {
  await page.addInitScript(() => { // a poeira é sorteada: aqui, a neutra vai toda para meio passo da câmera, um pouco à esquerda
    const gl = WebGL2RenderingContext.prototype, original = gl.bufferData;
    gl.bufferData = function (alvo, dados, uso) {
      if (dados instanceof Float32Array && dados.length === 600 * 3) { for (let i = 0; i < dados.length; i += 3) dados.set([-0.18, 2.51, 13.51], i); window.__poeira = true; }
      return original.call(this, alvo, dados, uso);
    };
  });
  await guardarDesenho(page);
  await comVizinhos(page, []); // a câmera oscila com a hora: aqui, é sempre a mesma
  await chegar(page);
  await acomodar(page);
  expect(await page.evaluate(() => window.__poeira)).toBe(true);
  const area = await page.evaluate(() => {
    const cena = document.querySelector('#cena canvas'), tela = new OffscreenCanvas(cena.width, cena.height).getContext('2d', { willReadFrequently: true });
    tela.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--texto-3').trim();
    tela.fillRect(0, 0, 1, 1);
    const cor = tela.getImageData(0, 0, 1, 1).data;
    tela.drawImage(cena, 0, 0);
    const { data } = tela.getImageData(0, 0, cena.width, cena.height);
    let n = 0;
    for (let i = 0; i < data.length; i += 4) if ([0, 1, 2].every((c) => Math.abs(data[i + c] - cor[c]) < 8)) n++;
    return n;
  });
  expect(area).toBeGreaterThan(0); // o grão está lá
  expect(area).toBeLessThanOrEqual(16); // com 3 px de lado. Sem o teto, seriam 40
});

// ── rolagem depois de criar ──────────────────────────────────────────────
test('quem criou com a 2ª tela pela metade vê a mensagem inteira', async ({ page, servidor }) => {
  await servidor.criar('uma melancia');
  await chegar(page);
  await page.evaluate(() => scrollTo({ top: innerHeight * 0.45, behavior: 'instant' }));
  await page.locator('#desejo').evaluate((e) => { e.value = 'melancia'; e.form.requestSubmit(); }); // sem clique, para a rolagem não ajudar
  await expect(page.locator('#propaganda-texto')).toHaveText(pt.propaganda.cache);
  await expect(page.locator('#propaganda')).toBeInViewport({ ratio: 1 });
});

test.describe('resposta demorada', () => {
  test.use({ provedor: demorado('normalizar') });
  test('quem já desceu para os projetos não é puxado de volta', async ({ page, provedor }) => {
    await chegar(page);
    await irPara(page, '#que-haja');
    await desejar(page, 'pornô');
    await irPara(page, '#projetos');
    await expect(page.locator('[aria-current]')).toHaveAttribute('href', '#projetos');
    const altura = await page.evaluate(() => scrollY);
    provedor.terminar();
    await expect(page.locator('#propaganda-texto')).toHaveText(pt.propaganda.obsceno);
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => scrollY)).toBe(altura);
  });
});

// ── links para uma parte do site, como os da barra ───────────────────────
test.describe('ir a uma parte do site', () => {
  test.use({ modo: 'leve', viewport: { width: 390, height: 640 } }); // sem a cena há mais quadros por segundo; e, baixa assim, a tela deixa a parte chegar ao alto
  /** Quanto falta, em pixels, para a parte ficar no alto da tela. */
  const falta = (page, alvo) => page.locator(alvo).evaluate((e) => Math.abs(Math.round(e.getBoundingClientRect().top - parseFloat(getComputedStyle(e).scrollMarginTop))));
  /** Anota as alturas por onde a página passou, já fora do topo, sem a parte na tela. */
  const anotar = (alvo) => {
    window.__caminho = new Set();
    requestAnimationFrame(function quadro() {
      const r = document.querySelector(alvo)?.getBoundingClientRect();
      if (r && scrollY > 0 && (r.top >= innerHeight || r.bottom <= 0)) window.__caminho.add(Math.round(scrollY));
      requestAnimationFrame(quadro);
    });
  };
  const caminho = (page) => page.evaluate(() => [...window.__caminho]);

  test('quem chega pelo link vai direto, e continua lá quando as letras e os logos aparecem', async ({ page }) => {
    let soltar;
    const presos = new Promise((ok) => { soltar = ok; });
    await page.route(/\.(woff2|svg)$/, async (r) => { await presos; await r.continue(); });
    await page.addInitScript(anotar, '#stack');
    const aberta = abrir(page, '/#stack'); // só termina de abrir com as letras e os logos
    await expect(page.locator('#stack')).toBeInViewport({ timeout: 25_000 }); // `abrir` tenta de novo aos 10 s. E o Firefox só acerta a altura exata no fim
    soltar();
    await aberta;
    await expect(page.locator('html')).toHaveClass(/carregada/);
    await expect.poll(() => falta(page, '#stack')).toBeLessThanOrEqual(1);
    expect(await caminho(page)).toEqual([]);
  });

  test('dentro do site, o link da barra rola até ela', async ({ page }) => {
    await chegar(page);
    await expect(page.locator('html')).toHaveClass(/carregada/);
    await page.evaluate(anotar, '#sobre');
    await page.locator('#barra [data-janela="3"]').click();
    await expect.poll(() => falta(page, '#sobre')).toBeLessThanOrEqual(1);
    expect(await caminho(page)).not.toEqual([]);
  });
});

// ── movimento e endereços ────────────────────────────────────────────────
test.describe('saudação', () => {
  test.use({ movimento: 'ligado', modo: 'leve' });
  for (const [idioma, width, height] of [['pt', 1280, 720], ['en', 390, 844]]) {
    test(`"João Pedro" fica parado e inteiro enquanto a saudação passa pelos idiomas (${idioma}, ${width} px)`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript(() => {
        window.__lugares = new Set(); window.__saudacoes = new Set();
        const temFonte = () => [...document.fonts].some((f) => f.family.includes('Funnel Display') && f.weight === '800' && f.status === 'loaded'); // no WebKit, fonts.check() diz sim antes da hora
        const olhar = () => {
          const nome = document.querySelector('.saudacao__nome')?.getBoundingClientRect(), outra = document.querySelector('.saudacao__outra');
          if (nome?.width && document.querySelector('#saudacao-glitch').textContent && temFonte()) {
            window.__lugares.add([nome.left, nome.top, nome.width, nome.height].map(Math.round).join());
            if (outra) window.__saudacoes.add(outra.textContent);
          }
          requestAnimationFrame(olhar);
        };
        requestAnimationFrame(olhar);
      });
      await chegar(page, `/?lang=${idioma}`);
      await expect(page.locator('.glitchando')).toHaveCount(0);
      await expect(page.locator('#saudacao-glitch')).toHaveText(textos(idioma).saudacao);
      expect(await page.evaluate(() => window.__saudacoes.size), 'passou por outros idiomas').toBeGreaterThan(3);
      expect(await page.evaluate(() => [...window.__lugares])).toHaveLength(1);
      expect(await page.locator('.saudacao__nome').evaluate((e) => e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight))).toBeLessThan(1.5);
    });
  }
});

test('um endereço que não existe responde 404 e mostra o portfólio funcionando', async ({ page, erros }) => {
  const resposta = await abrir(page, '/blog/antigo');
  expect(resposta.status()).toBe(404);
  await expect(page.locator('#cena canvas')).toBeVisible();
  await expect(page.locator('#lista-projetos .alv-card')).toHaveCount(pt.projetos.length);
  expect(erros.filter((e) => !/404/.test(e))).toEqual([]);
  erros.length = 0; // o próprio 404 da página aparece no console
});

// ── tema ─────────────────────────────────────────────────────────────────
test.describe('com o sistema no claro', () => {
  test.use({ colorScheme: 'light', tema: null, modo: 'leve' });
  const fundo = (page) => page.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.documentElement).colorScheme]);
  for (const endereco of ['/', '/privacidade']) test(`${endereco} abre no tema escuro, e o claro só vem se a pessoa escolher`, async ({ page }) => {
    await abrir(page, endereco);
    expect(await fundo(page)).toEqual(['noite', 'dark']);
    await expect(page.locator('#tema')).toHaveText(pt.tema.noite);
    await page.locator('#tema').click();
    expect(await fundo(page)).toEqual(['dia', 'light']);
    await page.reload();
    expect(await fundo(page), 'a escolha fica').toEqual(['dia', 'light']);
    await expect(page.locator('#tema')).toHaveText(pt.tema.dia);
    await page.locator('#tema').click();
    await page.reload();
    expect(await fundo(page), 'e dá para voltar').toEqual(['noite', 'dark']);
  });

  test.describe('no painel', () => {
    test.use({ comPainel: true });
    test('também', async ({ page }) => {
      await page.goto('/admin');
      await expect(page.locator('#tema')).toHaveText(pt.tema.noite);
      expect(await fundo(page)).toEqual(['noite', 'dark']);
    });
  });
});
