// Versão leve e teste de capacidade: quem recebe o vídeo no lugar da cena, e o que dá para fazer com ele.
import { abrir, acomodar, chegar, demorado, desejar, esperarCriado, expect, pt, quemJaVeio, recarregar, sortear, test } from './apoio.js';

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

  test('onde já há espaço, o vídeo fica do tamanho da tela', async ({ page }) => {
    await chegar(page);
    await expect(page.locator('.leve__video')).toHaveAttribute('style', 'width: 100%; height: 100%;');
  });

  // o vídeo não sabe do texto: quem afasta um do outro é o tamanho dele, que muda com a tela, o idioma e a frase de recepção
  for (const [nome, locale, width, height] of [['celular em pé', 'pt-BR', 360, 640], ['celular deitado', 'pt-BR', 844, 390], ['título comprido', 'zh-CN', 1280, 720]]) {
    test.describe(nome, () => {
      test.use({ locale, viewport: { width, height }, reducedMotion: 'reduce' });
      test('a singularidade fica à vista e fora do texto', async ({ page, context, servidor }) => {
        await context.addCookies([quemJaVeio(servidor, 42)]);
        await chegar(page);
        await expect(page.locator('#recepcao')).toContainText('42');
        await expect.poll(() => page.evaluate(() => {
          const v = document.querySelector('.leve__video').getBoundingClientRect(), [cx, cy] = innerWidth > innerHeight ? [0.7, 0.46] : [0.5, 0.31];
          const x = v.left + cx * v.width, y = v.top + cy * v.height;
          const distancias = [...document.querySelectorAll('.sistema__texto > *')].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height)
            .map((r) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)));
          return x < innerWidth && y > 0 && Math.min(...distancias) > 50;
        })).toBe(true);
      });
    });
  }
});

// ── "Que haja…" na versão leve: só propaganda, com um texto para cada motivo ──
const CELULAR = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
for (const [quem, motivo, userAgent, caso] of [
  ['num celular lento', 'medido-12fps', CELULAR, 'leve'],
  ['num PC lento', 'medido-12fps', undefined, 'levePc'],
  ['num navegador sem WebGL2', 'sem-webgl2', undefined, 'leveSem3d'],
]) {
  test.describe(quem, () => {
    test.use({ modo: 'leve', motivo, userAgent });
    test(`"Que haja…" ${quem} responde só com a propaganda dele, sem mandar nada`, async ({ page, servidor }) => {
      await chegar(page);
      await desejar(page, 'uma melancia');
      await expect(page.locator('#propaganda-texto')).toHaveText(pt.propaganda[caso]);
      expect([...new Set(servidor.recebidos.filter((p) => p.startsWith('/api/')))], 'só a que conta a visita').toEqual(['/api/visita']);
    });
  });
}

test.describe('primeira visita', () => {
  test.use({ modo: null, movimento: null });

  test('com economia de dados, vem só a imagem, e a propaganda diz como ver o resto', async ({ page, servidor }) => {
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true }), configurable: true }));
    await chegar(page);
    await soAImagem(page, servidor);
    expect(await salvo(page)).toBeNull();
    await desejar(page, 'uma melancia');
    await expect(page.locator('#propaganda-texto')).toHaveText(pt.propaganda.leveDados);
    await page.locator('#movimento').click();
    await expect.poll(async () => (await video(page)).instante).toBeGreaterThan(0.3);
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
  test.use({ motivo: 'medido-60fps', movimento: 'ligado', viewport: { width: 640, height: 360 } });
  test('perde o desfoque do vidro primeiro, e só depois cai na leve', async ({ page }) => {
    await page.addInitScript(frear, 48);
    await abrir(page);
    await expect(page.locator('html')).toHaveClass(/sem-blur/, { timeout: 30_000 });
    await expect(page.locator('html')).not.toHaveClass(/modo-leve/);
    await modoLeve(page);
    expect((await salvo(page)).motivo).toMatch(/^monitor-\d+fps$/);
  });
  test('é socorrido mesmo quando cada quadro leva mais de um quarto de segundo', async ({ page }) => {
    await page.addInitScript(frear, 300);
    await abrir(page);
    await expect(page.locator('html')).toHaveClass(/sem-blur/, { timeout: 30_000 });
  });
  test('aberta em segundo plano, a cena espera a pessoa olhar', async ({ page }) => { // ali o navegador segura os quadros, e parece lentidão
    await page.addInitScript(() => {
      let escondida = true;
      Object.defineProperty(document, 'hidden', { get: () => escondida });
      window.olhar = () => { escondida = false; document.dispatchEvent(new Event('visibilitychange')); };
      const original = window.requestAnimationFrame;
      window.quadros = 0;
      window.requestAnimationFrame = (f) => original((t) => { window.quadros++; f(t); });
    });
    await chegar(page);
    const emMeioSegundo = () => page.evaluate(async () => { const antes = window.quadros; await new Promise((f) => setTimeout(f, 500)); return window.quadros - antes; });
    await expect.poll(emMeioSegundo).toBe(0);
    await page.evaluate(() => window.olhar());
    await expect.poll(emMeioSegundo).toBeGreaterThan(0);
  });
});

/** Cada quadro passa a custar pelo menos `ms` de processador, como num aparelho fraco. */
function frear(ms) {
  const original = window.requestAnimationFrame;
  window.requestAnimationFrame = (f) => original((t) => { const fim = performance.now() + ms; while (performance.now() < fim); f(t); });
}

// ── quem pediu menos movimento ao aparelho ───────────────────────────────
test.describe('com menos movimento pedido ao aparelho', () => {
  test.use({ motivo: 'medido-60fps', movimento: null, reducedMotion: 'reduce' });

  test.describe('criando', () => {
    test.use({ provedor: demorado('gerar') });
    test('a cena vem parada, criar funciona e nada se anima sozinho', async ({ page, provedor }) => {
      // só o que dá para ver: a animação reduzida a 0,01 ms conta como "running" até o quadro seguinte, e numa máquina lenta ele demora
      const animando = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().activeDuration > 16 && !/color|shadow|opacity/.test(a.transitionProperty)).map((a) => a.animationName ?? a.transitionProperty));
      await chegar(page);
      await expect(page.locator('#cena canvas')).toBeVisible();
      await expect(page.locator('#movimento')).toHaveText(pt.movimento.pausado);
      await sortear(page, 'bonde');
      await desejar(page, 'uma melancia');
      await page.locator('.captcha__bonde .captcha__agir').click();
      await expect(page.locator('.captcha__bonde--puxado')).toBeVisible();
      expect(await animando(), 'o vagão').toEqual([]);
      await expect(page.locator('.captcha__cursor')).toBeVisible();
      expect(await animando(), 'o cursor da espera').toEqual([]);
      provedor.terminar();
      await esperarCriado(page);
    });
  });

  test('rolar a página não mexe a cena', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'compara fotos: um motor basta');
    await chegar(page);
    await page.waitForLoadState('networkidle');
    const foto = async (alvo) => {
      await page.locator(alvo).evaluate((e) => e.scrollIntoView());
      await acomodar(page);
      return page.screenshot({ clip: { x: 930, y: 0, width: 350, height: 560 } }); // onde não passa texto
    };
    const antes = await foto('#sistema');
    expect((await foto('#que-haja')).equals(antes)).toBe(true);
    expect((await foto('#sistema')).equals(antes)).toBe(true);
  });

  test('o objeto que a pessoa criou aparece de frente, e não de perfil', async ({ page, servidor, browserName }) => {
    test.skip(browserName !== 'chromium', 'mede pixels: um motor basta');
    const geometria = { partes: [{ tipo: 'caixa', dim: [2, 2, 0.02] }] }; // uma placa: de perfil, vira um risco
    for (const id of ['placa1', 'placa2', 'placa3']) { // é o id que decide o lugar na órbita
      await page.route('**/api/universo', (r) => r.fulfill({ json: [{ id, conceito: 'placa', rotulos: { pt: 'placa' }, geometria, criadoEm: 1 }] }));
      await page.context().addCookies([{ name: 'sp_objeto', value: id, url: servidor.url }]);
      await chegar(page);
      await expect(page.locator('#status-texto')).toContainText('placa');
      await acomodar(page);
      const foto = await page.screenshot({ clip: { x: 700, y: 330, width: 400, height: 50 } }); // abaixo da singularidade, que também é carmesim
      expect(await larguraCarmesim(page, foto), id).toBeGreaterThan(110);
    }
  });

  test.describe('num aparelho lento', () => {
    test.use({ modo: 'leve', motivo: 'medido-12fps' });
    test('da versão leve vem só a imagem', async ({ page, servidor }) => {
      await chegar(page);
      await soAImagem(page, servidor);
    });
  });
});

/** De ponta a ponta, quantos pixels o desenho carmesim ocupa na foto. */
const larguraCarmesim = (page, foto) => page.evaluate(async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  const { width: w, height: h } = img, tela = new OffscreenCanvas(w, h).getContext('2d');
  tela.drawImage(img, 0, 0);
  const { data } = tela.getImageData(0, 0, w, h), colunas = [];
  for (let i = 0; i < data.length; i += 4) if (data[i] > 180 && data[i + 1] < 120 && data[i + 2] < 140) colunas.push((i / 4) % w);
  return colunas.length && Math.max(...colunas) - Math.min(...colunas);
}, `data:image/png;base64,${foto.toString('base64')}`);

// ── o 3D não abre, ou some no meio da visita ─────────────────────────────
const semWebGL = () => { const original = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (tipo, o) { return /webgl/.test(tipo) && !window.__temWebGL ? null : original.call(this, tipo, o); }; };
async function leveSem3d(page) {
  await modoLeve(page);
  await expect(page.locator('.leve__video')).toBeVisible();
  await expect(page.locator('#cena canvas')).toHaveCount(0);
  await expect(page.locator('#sistema-aviso')).toHaveText(pt.sem3d);
  await expect(page.locator('#carregar')).toBeHidden();
  await expect(page.locator('#orbita-ver'), 'sem a cena, não há o que acompanhar').toBeHidden();
}

test.describe('sem 3D nenhum', () => {
  test.use({ modo: 'leve', motivo: 'medido-12fps' });
  test('"carregar mesmo assim" mantém a versão leve, avisa e não fica salvo', async ({ page, erros }) => {
    await page.addInitScript(semWebGL);
    await chegar(page);
    await page.locator('#carregar').click();
    await leveSem3d(page);
    expect(await salvo(page)).toMatchObject({ modo: 'leve', motivo: 'medido-12fps' });
    await desejar(page, 'uma melancia');
    await expect(page.locator('#propaganda-texto')).toHaveText(pt.propaganda.leveSem3d);
    erros.length = 0; // o three.js reclama por conta própria quando não consegue abrir o WebGL
  });
});

for (const motivo of ['forcado', 'medido-60fps']) {
  test.describe(`aparelho que já usou a versão completa (${motivo})`, () => {
    test.use({ motivo });
    test('se o 3D falha, vem a versão leve; quando ele volta, a completa também', async ({ page, erros }) => {
      await page.addInitScript(semWebGL);
      await abrir(page);
      await leveSem3d(page);
      await page.addInitScript(() => { window.__temWebGL = true; });
      await recarregar(page);
      await expect(page.locator('#cena canvas')).toBeVisible();
      await expect(page.locator('#sistema-aviso')).toBeHidden();
      erros.length = 0;
    });
  });
}

test('se o arquivo da cena não chega, vem a versão leve', async ({ page, erros }) => {
  await page.route(/\/cena-.*\.js/, (r) => r.abort());
  await abrir(page);
  await leveSem3d(page);
  erros.length = 0; // o arquivo que faltou aparece no console
});

test.describe('o navegador toma o 3D de volta', () => {
  test.use({ reducedMotion: 'reduce' }); // a câmera já nasce no lugar: nada mais faz a cena ser redesenhada
  const tomar = (page) => page.locator('#cena canvas').evaluate((c) => new Promise((perdido) => {
    c.addEventListener('webglcontextlost', () => perdido(), { once: true });
    window.__webgl = c.getContext('webgl2').getExtension('WEBGL_lose_context');
    window.__webgl.loseContext();
  }));
  const devolver = (page) => page.evaluate(() => window.__webgl.restoreContext());

  test('se ele não devolve com a aba à vista, vem a versão leve, sem perder o que a pessoa escrevia', async ({ page }) => {
    const esconder = (sim) => page.evaluate((v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, sim);
    await chegar(page);
    await page.locator('#desejo').fill('uma melancia');
    await esconder(true);
    await tomar(page);
    await page.waitForTimeout(5500);
    await expect(page.locator('html')).not.toHaveClass(/modo-leve/); // em segundo plano, a devolução pode ficar para a volta
    await esconder(false);
    await leveSem3d(page);
    await expect(page.locator('#desejo')).toHaveValue('uma melancia');
  });

  test('se ele devolve, a versão completa continua', async ({ page }) => {
    await chegar(page);
    await tomar(page);
    await devolver(page);
    await page.waitForTimeout(5500); // passou o prazo de quem não devolve
    await expect(page.locator('html')).not.toHaveClass(/modo-leve/);
  });

  test('quando ele devolve, a cena é redesenhada, mesmo pausada', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'ele segue mostrando o último quadro: a foto não diria nada');
    await chegar(page);
    const peso = async () => (await page.screenshot({ clip: { x: 700, y: 0, width: 580, height: 560 } })).length; // a foto do fundo liso pesa quase nada
    await page.waitForLoadState('networkidle');
    await expect.poll(peso).toBeGreaterThan(20_000);
    await acomodar(page);
    const cheia = await peso();
    await tomar(page);
    await expect.poll(peso).toBeLessThan(cheia / 4);
    await devolver(page);
    await expect.poll(peso).toBeGreaterThan(cheia * 0.8);
  });
});
