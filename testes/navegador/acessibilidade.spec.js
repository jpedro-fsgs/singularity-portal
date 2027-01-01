// WCAG 2.2 AA: regras automáticas (axe), teclado, foco visível e contraste do texto sobre a cena.
import { ErroLLM } from '../../server/llm/cliente.js';
import { geometriaDoLlm } from '../../server/llm/expandir.js';
import { criarSimulado } from '../../server/llm/simulado.js';
import { provedorFalso } from '../../server/testes/apoio.js';
import { SLUGS } from '../../src/app/captchas.js';
import { acomodar, apontarPara, chegar, comBorda, comVizinhos, desejar, esperarCriado, expect, percorrerFoco, pt, quemJaVeio, responder, semViolacoes, sortear, test, universoCom } from './apoio.js';

const nunca = () => { throw new ErroLLM('HTTP 500', { status: 500 }); };

for (const [tema, width, height] of [['noite', 1280, 720], ['dia', 390, 844]]) {
  test.describe(`regras automáticas, tema ${tema} em ${width} px`, () => {
    test.use({ tema, viewport: { width, height }, provedor: async ({}, use) => { await use(provedorFalso({ gerar: nunca })); } });

    test('página, campo com erro e propaganda', async ({ page }) => {
      await comVizinhos(page);
      await chegar(page);
      await semViolacoes(page, 'chegada');
      await apontarPara(page, 'melancia');
      await semViolacoes(page, 'nome do objeto');
      await page.locator('#orbita-ver').click();
      await semViolacoes(page, 'acompanhando um objeto');
      await desejar(page, 'farol');
      await expect(page.locator('#captcha')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('#desejo-ajuda')).toHaveText(pt.erroFalha);
      await semViolacoes(page, 'campo com erro');
      await page.locator('#dispensar').click();
      await semViolacoes(page, 'propaganda');
    });

    test.describe('quando dá certo', () => {
      test.use({ provedor: async ({}, use) => { await use(criarSimulado()); } });
      test('o ritual e a página depois dele', async ({ page }) => {
        await chegar(page);
        await desejar(page, 'uma melancia');
        await responder(page);
        await expect(page.locator('#ritual')).toBeVisible();
        await semViolacoes(page, 'ritual');
        await esperarCriado(page);
        await semViolacoes(page, 'depois do ritual');
      });
    });

    for (const [parte, slugs] of [['primeiros', SLUGS.slice(0, 9)], ['do meio', SLUGS.slice(9, 17)], ['últimos', SLUGS.slice(17)]]) test(`os ${parte} CAPTCHAs`, async ({ page, servidor }) => {
      servidor.painel.pagina.publicar({ base: 0, mudancas: { captchas: SLUGS.map((slug) => ({ slug, visivel: true })) } });
      await chegar(page);
      for (const tipo of slugs) {
        await sortear(page, tipo, SLUGS);
        await desejar(page, 'farol');
        const captcha = page.locator('#captcha');
        await expect(captcha).toBeVisible();
        await captcha.evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished))); // no meio da entrada o texto está translúcido
        await semViolacoes(page, `CAPTCHA ${tipo}`);
        await page.keyboard.press('Escape');
        await expect(page.locator('#desejo-ajuda')).toHaveText(pt.erroFalha);
      }
    });

    test.describe('versão leve', () => {
      test.use({ modo: 'leve' });
      test('página', async ({ page }) => { await chegar(page); await semViolacoes(page, 'versão leve'); });
    });
  });
}

// ── teclado ──────────────────────────────────────────────────────────────
test('só com o teclado: do atalho do topo ao objeto criado', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'no Safari, o Tab só passa pelos links se a pessoa ligar a opção');
  await chegar(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: pt.pular })).toBeFocused();
  await expect(page.getByRole('link', { name: pt.pular })).toBeInViewport();
  while (!(await page.locator('#desejo').evaluate((e) => e === document.activeElement))) await page.keyboard.press('Tab');
  await page.keyboard.type('uma melancia');
  await page.keyboard.press('Enter');

  const captcha = page.locator('#captcha');
  await expect(captcha).toBeVisible();
  for (let i = 0; i < 14; i++) { // o foco dá a volta sem sair do diálogo (o body é a passagem pela janela do navegador)
    expect(await captcha.evaluate((d) => d.contains(document.activeElement) || document.activeElement === document.body)).toBe(true);
    await page.keyboard.press('Tab');
  }
  await captcha.locator('.captcha__agir, button[type=submit]').focus();
  await page.keyboard.press('Enter');
  await esperarCriado(page);
  await expect(page.locator('#propaganda-texto')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#propaganda a')).toBeFocused();
});

for (const [nome, tema, forcedColors] of [['tema noite', 'noite', 'none'], ['tema dia', 'dia', 'none'], ['alto contraste', 'noite', 'active']]) {
  test.describe(`foco visível, ${nome}`, () => {
    test.skip(({ browserName }) => browserName !== 'chromium', 'compara fotos: um motor basta');
    test.use({ tema, forcedColors, colorScheme: 'dark', modo: 'leve', reducedMotion: 'reduce', viewport: { width: 1100, height: 760 } });
    test('todo controle muda de aparência ao receber o foco', async ({ page }) => {
      await chegar(page);
      await page.locator('.leve__video').evaluate((v) => { v.style.visibility = 'hidden'; });
      const { paradas, semFoco } = await percorrerFoco(page);
      expect(paradas).toBeGreaterThan(8);
      expect(semFoco).toEqual([]);
    });

    test.describe('órbitas', () => {
      test.use({ modo: 'completa' });
      test('os controles de quem acompanha um objeto também', async ({ page }) => {
        await comVizinhos(page);
        await chegar(page);
        await page.locator('#cena').evaluate((e) => { e.style.visibility = 'hidden'; });
        const controles = await page.locator('#orbita button').count();
        await page.locator('#orbita-ver').click();
        const { paradas, semFoco } = await percorrerFoco(page);
        expect(paradas).toBeGreaterThan(8 + controles - 1); // o "ver o que está em órbita" deu lugar a eles
        expect(semFoco).toEqual([]);
      });
    });

    test.describe('CAPTCHA', () => {
      test.use({ modo: 'completa', provedor: async ({}, use) => { await use(provedorFalso({ gerar: nunca })); } });
      test('o que já foi escolhido também mostra o foco', async ({ page }) => {
        await chegar(page);
        for (const tipo of ['russell', 'ordem', 'checkbox']) { // ladrilhos, lista para numerar e caixa de marcar
          await sortear(page, tipo);
          await desejar(page, 'farol');
          const opcao = page.locator('#captcha').locator('[role=button], .captcha__item, input').first();
          await expect(opcao).toBeVisible();
          for (const escolhida of [false, true]) {
            if (escolhida) { await opcao.focus(); await page.keyboard.press('Space'); }
            const { paradas, semFoco } = await percorrerFoco(page, { umDeCada: true });
            expect(paradas).toBeGreaterThan(1);
            expect(semFoco, `${tipo}${escolhida ? ', escolhida' : ''}`).toEqual([]);
          }
          await page.keyboard.press('Escape');
          await expect(page.locator('#desejo-ajuda')).toHaveText(pt.erroFalha);
        }
      });
    });
  });
}

// ── alto contraste do sistema: o navegador apaga degradês, sombras e cores de fundo, e a Borda é feita deles ──
test.describe('alto contraste', () => {
  test.skip(({ browserName }) => browserName === 'webkit', 'o Safari não tem esse modo');
  // o claro, que é o único que o Firefox simula; o escuro fica com o teste de foco, acima
  test.use({ forcedColors: 'active', colorScheme: 'light', tema: 'dia', reducedMotion: 'reduce', provedor: async ({}, use) => { await use(provedorFalso({ gerar: nunca })); } });

  test('campo, botões, cartões e CAPTCHA têm borda, e dá para ver a escolha e o foco', async ({ page }) => {
    const foto = (alvo) => alvo.screenshot({ animations: 'disabled' });
    await comVizinhos(page);
    await chegar(page);
    await apontarPara(page, 'melancia');
    await comBorda(page, '#mira-moldura, #mira-etiqueta', 2);
    await comBorda(page, 'main .alv-borda', 7); // campo, criar, 4 cartões e contato
    await page.locator('#orbita-ver').click();
    await comBorda(page, '#orbita-painel', 1);
    for (const [tipo, quantos] of [['russell', 11], ['ordem', 6], ['palavra', 3], ['bonde', 2]]) { // com o diálogo e o botão
      await sortear(page, tipo);
      await desejar(page, 'farol');
      await expect(page.locator('#captcha')).toBeVisible();
      await comBorda(page, '#captcha, #captcha .alv-borda', quantos);
      if (tipo === 'russell') {
        const ladrilho = page.locator('.captcha__ladrilho').nth(4), solto = await foto(ladrilho);
        await ladrilho.click();
        expect((await foto(ladrilho)).equals(solto), 'ladrilho escolhido').toBe(false);
      }
      if (tipo === 'palavra') {
        const { x, y, width } = await page.locator('#captcha .alv-campo__moldura').boundingBox();
        const lado = () => page.screenshot({ clip: { x, y, width, height: 4 } }); // só a borda de cima: o cursor de texto pisca lá dentro
        const comFoco = await lado();
        await page.locator('#captcha-resposta').blur();
        expect((await lado()).equals(comFoco), 'campo que já abre com foco').toBe(false);
      }
      await page.keyboard.press('Escape');
      await expect(page.locator('#desejo-ajuda')).toHaveText(pt.erroFalha);
    }
  });
});

test.describe('alto contraste claro, sem escolher o tema', () => {
  test.skip(({ browserName }) => browserName === 'webkit', 'o Safari não tem esse modo');
  test.use({ forcedColors: 'active', colorScheme: 'light', tema: null, reducedMotion: 'reduce' });
  test('o padrão escuro não apaga as bordas', async ({ page }) => {
    await chegar(page);
    await comBorda(page, 'main .alv-borda', 7); // campo, criar, 4 cartões e contato
  });
});

// ── contraste sobre a cena: o axe não enxerga o que está atrás do texto ──
const universoCheio = async (serie) => {
  const llm = criarSimulado(), nomes = ['watermelon', 'car', 'house', 'tree', 'rocket', 'cup', 'chair', 'light', 'guitar', 'book', 'star', 'planet', 'heart', 'relogio', 'dragao', 'saudade'];
  const geometrias = await Promise.all(nomes.map(async (n) => geometriaDoLlm((await llm.gerar(n)).json)));
  // os ids são fixos porque decidem a órbita: a mesma cena em toda rodada
  return Array.from({ length: 100 }, (_, i) => ({ id: `${serie}${i}x${(i * 7919).toString(36)}`, conceito: 'x', rotulos: { pt: 'x' }, geometria: geometrias[i % nomes.length], criadoEm: i }));
};

// onde a rolagem para: o alvo no meio da tela ou, com um número, o alto dele a essa parte da altura.
// O título dos projetos para três vezes na chegada à nave, com o vidro ainda fechando: embaixo, no meio e na altura da luz da versão leve
const PARADAS = [['#sistema', 0], ['#que-haja', 0], ['#propaganda'], ['#projetos-titulo', 0.72], ['#projetos-titulo', 0.5], ['#projetos-titulo', 0.35], ['#projetos'], ['#sobre'], ['#stack'], ['#contato'], ['#visitas']];

// a série escolhe outras órbitas: na 'r1teste', há objetos bem atrás do ":~$" miúdo do stack e do contato
for (const [tema, width, height, serie = 'teste'] of [['noite', 1280, 720], ['dia', 1280, 720], ['noite', 390, 844], ['dia', 390, 844, 'r1teste'], ['noite', 844, 390], ['dia', 844, 390], ['noite', 320, 568], ['dia', 320, 568]]) {
  for (const versao of ['completa', 'parada', 'leve']) { // parada: para quem pediu menos movimento, a câmera não segue a rolagem
    test.describe(`contraste, tema ${tema} em ${width}×${height}, versão ${versao}`, () => {
      test.skip(({ browserName }) => browserName !== 'chromium', 'mede pixels: um motor basta');
      test.use({ tema, modo: versao === 'leve' ? 'leve' : 'completa', reducedMotion: versao === 'parada' ? 'reduce' : 'no-preference', viewport: { width, height } });
      test('todo texto passa do mínimo com 100 objetos atrás', async ({ page, context, servidor }) => {
        test.setTimeout(240_000); // 11 paradas, e sem placa de vídeo cada quadro com 100 órbitas demora
        const universo = await universoCheio(serie);
        const { objeto } = await servidor.criar('uma melancia'); // não está entre os 100: a 1ª tela tem a frase mais comprida e o botão que o traz de volta
        await context.addCookies([quemJaVeio(servidor, 42, { conceito: objeto.conceito })]);
        servidor.painel.orbitas.agir(objeto.conceito, 'tirar');
        await page.addInitScript(() => { let s = 1; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; }); // a poeira da cena é sorteada
        await page.route('**/api/universo', (r) => r.fulfill(universoCom(universo)));
        const objetos = versao === 'leve' ? null : page.waitForResponse('**/api/universo');
        await chegar(page);
        await (await objetos)?.finished(); // sem eles atrás do texto, a medida não diria nada
        await expect(page.locator('#recepcao')).toHaveText(pt.recepcao.quarentaEDois[0]);
        await expect(page.locator('#status-sessao')).toBeVisible({ visible: versao !== 'leve' });
        await semLetras(page);
        const fracos = [];
        for (const [alvo, altura] of PARADAS) {
          if (alvo === '#propaganda') await page.locator('#dispensar').click();
          if (alvo === '#que-haja' && versao !== 'leve') { // daqui em diante, acompanhando o sólido mais perto da singularidade: é de onde a luz dela ocupa mais tela
            await page.locator('#orbita-ver').click();
            for (const _ of Object.keys(pt.orbita.solidos)) await page.locator('#orbita-anterior').click();
            await expect(page.locator('#orbita-nome')).toHaveText(`${pt.orbita.acompanhando} · ${pt.orbita.solidos.icosaedro}`);
          }
          await page.locator(alvo).evaluate((e, altura) => {
            if (altura === null) e.scrollIntoView({ behavior: 'instant', block: 'center' });
            else scrollBy({ top: e.getBoundingClientRect().top - innerHeight * altura, behavior: 'instant' });
          }, altura ?? null);
          await acomodar(page);
          fracos.push(...await medirContraste(page, altura ? `${alvo} a ${altura * 100}%` : alvo, { tapado: !!altura }));
        }
        expect(fracos).toEqual([]);
      });
    });
  }
}

/**
 * Tira as letras e deixa todo o resto, para fotografar o que fica atrás delas. Uma vez só, antes de rolar: trocar o estilo com a
 * página já rolada faz o Chromium 153 redesenhar um pedaço dela 512 px fora do lugar. A cor de cada texto (`color`) continua a de verdade.
 */
const semLetras = (page) => page.evaluate(() => {
  const folha = new CSSStyleSheet();
  folha.replaceSync('*, *::placeholder { -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; text-shadow: none !important; }');
  document.adoptedStyleSheets = [folha];
});

/**
 * Compara a cor de cada texto com os pixels que ficam atrás dele. Precisa da página `semLetras`.
 * `tapado`: no meio da rolagem, há texto debaixo dos controles da órbita, que têm fundo próprio. Ele não se vê e não conta.
 */
async function medirContraste(page, onde, { tapado = false } = {}) {
  const trechos = await page.evaluate((tapado) => {
    const painel = document.querySelector('#orbita-painel'), tampa = painel.getBoundingClientRect();
    const lista = [], nos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), chao = document.querySelector('#barra').getBoundingClientRect().top;
    for (let n; (n = nos.nextNode());) {
      const e = n.parentElement;
      if (!n.textContent.trim() || !e.checkVisibility() || e.closest('.alv-sr-only, .pular')) continue;
      const { color, fontSize, fontWeight } = getComputedStyle(e), faixa = document.createRange();
      faixa.selectNodeContents(n);
      const grande = parseFloat(fontSize) >= 24 || (parseFloat(fontSize) >= 18.66 && Number(fontWeight) >= 700);
      for (const r of faixa.getClientRects()) {
        if (tapado && !painel.contains(e) && r.bottom > tampa.top && r.top < tampa.bottom && r.right > tampa.left && r.left < tampa.right) continue;
        const fim = e.closest('#barra') ? innerHeight : chao;
        if (r.width > 1 && r.top >= 0 && r.bottom <= fim && r.left >= 0 && r.right <= innerWidth) lista.push({ texto: n.textContent.trim().slice(0, 40), cor: color, minimo: grande ? 3 : 4.5, x: r.left, y: r.top, w: r.width, h: r.height });
      }
    }
    return lista;
  }, tapado);
  const foto = await page.screenshot();
  return page.evaluate(async ({ trechos, foto, onde }) => {
    const img = new Image();
    img.src = foto;
    await img.decode();
    const tela = new OffscreenCanvas(img.width, img.height).getContext('2d', { willReadFrequently: true });
    const linear = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const luz = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    const corEmPixels = (cor) => { tela.fillStyle = cor; tela.fillRect(0, 0, 1, 1); return tela.getImageData(0, 0, 1, 1).data; };
    const luzes = new Map(trechos.map((t) => [t.cor, luz(corEmPixels(t.cor))]));
    tela.drawImage(img, 0, 0);
    return trechos.flatMap((t) => {
      const { data } = tela.getImageData(t.x, t.y, Math.max(1, t.w), Math.max(1, t.h)), frente = luzes.get(t.cor);
      let abaixo = 0;
      for (let i = 0; i < data.length; i += 4) { const fundo = luz(data.subarray(i, i + 3)); if ((Math.max(frente, fundo) + 0.05) / (Math.min(frente, fundo) + 0.05) < t.minimo) abaixo++; }
      const parte = abaixo / (data.length / 4);
      // linhas finas cruzando uma palavra chegam a 9%; sem o esmaecimento atrás do texto, passam de 30%
      return parte > 0.12 ? [`${onde} "${t.texto}": ${Math.round(parte * 100)}% da área abaixo de ${t.minimo}:1`] : [];
    });
  }, { trechos, foto: `data:image/png;base64,${foto.toString('base64')}`, onde });
}
