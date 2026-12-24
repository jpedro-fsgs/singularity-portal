// WCAG 2.2 AA: regras automáticas (axe), teclado, foco visível e contraste do texto sobre a cena.
import AxeBuilder from '@axe-core/playwright';
import { ErroLLM } from '../../server/llm/cliente.js';
import { geometriaDoLlm } from '../../server/llm/expandir.js';
import { criarSimulado } from '../../server/llm/simulado.js';
import { provedorFalso } from '../../server/testes/apoio.js';
import { TIPOS_CAPTCHA } from '../../src/app/i18n.js';
import { acomodar, chegar, desejar, esperarCriado, expect, pt, sortear, test } from './apoio.js';

const REGRAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
async function semViolacoes(page, onde) {
  // "region" é boa prática, não WCAG: a cena é o fundo da página e fica fora do <main>
  const { violations } = await new AxeBuilder({ page }).withTags(REGRAS).disableRules(['region']).analyze();
  const resumo = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(resumo, onde).toEqual([]);
}
const nunca = () => { throw new ErroLLM('HTTP 500', { status: 500 }); };

for (const [tema, width, height] of [['noite', 1280, 720], ['dia', 390, 844]]) {
  test.describe(`regras automáticas, tema ${tema} em ${width} px`, () => {
    test.use({ tema, viewport: { width, height }, provedor: async ({}, use) => { await use(provedorFalso({ gerar: nunca })); } });

    test('página, as 10 perguntas, campo com erro e propaganda', async ({ page }) => {
      await chegar(page);
      await semViolacoes(page, 'chegada');
      for (const tipo of TIPOS_CAPTCHA) {
        await sortear(page, tipo);
        await desejar(page, 'farol');
        const captcha = page.locator('#captcha');
        await expect(captcha).toBeVisible();
        await captcha.evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished))); // no meio da entrada o texto está translúcido
        await semViolacoes(page, `CAPTCHA ${tipo}`);
        await page.keyboard.press('Escape');
        await expect(page.locator('#desejo-ajuda')).toHaveText(pt.erroFalha);
      }
      await semViolacoes(page, 'campo com erro');
      await page.locator('#dispensar').click();
      await semViolacoes(page, 'propaganda');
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
  await captcha.locator('.captcha__bonde button, button[type=submit]').focus();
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
      const semFoco = [];
      let paradas = 0;
      for (; paradas < 30; paradas++) {
        await page.keyboard.press('Tab');
        const alvo = await page.evaluate(() => {
          const e = document.activeElement;
          if (e === document.body) return null;
          e.style.caretColor = 'transparent'; // o cursor de texto piscando não conta como foco à mostra
          if (e.matches('input')) e.style.forcedColorAdjust = 'none'; // no alto contraste, a cor dele só vale assim
          e.scrollIntoView({ block: 'center', behavior: 'instant' });
          const r = (e.closest('.alv-borda:not(article)') ?? e).getBoundingClientRect(); // a moldura mostra o foco do que envolve
          return { nome: e.id || e.textContent.trim(), clip: { x: Math.max(0, r.left - 6), y: Math.max(0, r.top - 6), width: r.width + 12, height: r.height + 12 } };
        });
        if (!alvo) break;
        const com = await page.screenshot({ clip: alvo.clip, animations: 'disabled' });
        await page.evaluate(() => { window.__foco = document.activeElement; window.__foco.blur(); });
        const sem = await page.screenshot({ clip: alvo.clip, animations: 'disabled' });
        if (com.equals(sem)) semFoco.push(alvo.nome);
        await page.evaluate(() => window.__foco.focus({ focusVisible: true, preventScroll: true }));
      }
      expect(paradas).toBeGreaterThan(8);
      expect(semFoco).toEqual([]);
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
    const todosComBorda = async (seletor, quantos) => {
      const molduras = await page.locator(seletor).filter({ visible: true }).all();
      expect(molduras).toHaveLength(quantos);
      for (const m of molduras) expect(await ladosComLinha(page, await foto(m)), await m.innerText()).toBe(4);
    };
    await chegar(page);
    await todosComBorda('main .alv-borda', 7); // campo, criar, 4 cartões e contato
    for (const [tipo, quantos] of [['qualia', 11], ['sonho', 5], ['morcego', 3], ['bonde', 2]]) { // com o diálogo e o botão
      await sortear(page, tipo);
      await desejar(page, 'farol');
      await expect(page.locator('#captcha')).toBeVisible();
      await todosComBorda('#captcha, #captcha .alv-borda', quantos);
      if (tipo === 'qualia') {
        const ladrilho = page.locator('.captcha__ladrilho').nth(4), solto = await foto(ladrilho);
        await ladrilho.click();
        expect((await foto(ladrilho)).equals(solto), 'ladrilho escolhido').toBe(false);
      }
      if (tipo === 'morcego') {
        const { x, y, width } = await page.locator('#captcha .alv-campo__moldura').boundingBox();
        const lado = () => page.screenshot({ clip: { x, y, width, height: 4 } }); // só a borda de cima: o cursor de texto pisca lá dentro
        const comFoco = await lado();
        await page.locator('#captcha textarea').blur();
        expect((await lado()).equals(comFoco), 'campo que já abre com foco').toBe(false);
      }
      await page.keyboard.press('Escape');
      await expect(page.locator('#desejo-ajuda')).toHaveText(pt.erroFalha);
    }
  });
});

/** Em quantos dos 4 lados da foto corre uma linha que se destaca do que há dentro. */
const ladosComLinha = (page, foto) => page.evaluate(async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  const { width: w, height: h } = img, tela = new OffscreenCanvas(w, h).getContext('2d');
  tela.drawImage(img, 0, 0);
  const { data } = tela.getImageData(0, 0, w, h);
  const difere = (x, y, x2, y2) => [0, 1, 2].some((c) => Math.abs(data[(y * w + x) * 4 + c] - data[(y2 * w + x2) * 4 + c]) > 127);
  const linha = (n, em) => [0, 1, 2].some((d) => Array.from({ length: n }, (_, i) => em(i, d)).filter(Boolean).length > n * 0.9);
  const dentro = 7;
  return [
    linha(w, (i, d) => difere(i, d, i, dentro)), linha(w, (i, d) => difere(i, h - 1 - d, i, h - 1 - dentro)),
    linha(h, (i, d) => difere(d, i, dentro, i)), linha(h, (i, d) => difere(w - 1 - d, i, w - 1 - dentro, i)),
  ].filter(Boolean).length;
}, `data:image/png;base64,${foto.toString('base64')}`);

// ── contraste sobre a cena: o axe não enxerga o que está atrás do texto ──
const universoCheio = async () => {
  const llm = criarSimulado(), nomes = ['watermelon', 'car', 'house', 'tree', 'rocket', 'cup', 'chair', 'light', 'guitar', 'book', 'star', 'planet', 'heart', 'relogio', 'dragao', 'saudade'];
  const geometrias = await Promise.all(nomes.map(async (n) => geometriaDoLlm((await llm.gerar(n)).json)));
  // os ids são fixos porque decidem a órbita: a mesma cena em toda rodada
  return Array.from({ length: 100 }, (_, i) => ({ id: `teste${i}x${(i * 7919).toString(36)}`, conceito: 'x', rotulos: { pt: 'x' }, geometria: geometrias[i % nomes.length], criadoEm: i }));
};

for (const [tema, width, height] of [['noite', 1280, 720], ['dia', 1280, 720], ['noite', 390, 844], ['dia', 390, 844], ['noite', 844, 390], ['dia', 844, 390]]) {
  for (const versao of ['completa', 'parada', 'leve']) { // parada: para quem pediu menos movimento, a câmera não segue a rolagem
    test.describe(`contraste, tema ${tema} em ${width}×${height}, versão ${versao}`, () => {
      test.skip(({ browserName }) => browserName !== 'chromium', 'mede pixels: um motor basta');
      test.use({ tema, modo: versao === 'leve' ? 'leve' : 'completa', reducedMotion: versao === 'parada' ? 'reduce' : 'no-preference', viewport: { width, height } });
      test('todo texto passa do mínimo com 100 objetos atrás', async ({ page }) => {
        const universo = await universoCheio();
        await page.addInitScript(() => { let s = 1; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; }); // a poeira da cena é sorteada
        await page.route('**/api/universo', (r) => r.fulfill({ json: universo }));
        const objetos = versao === 'leve' ? null : page.waitForResponse('**/api/universo');
        await chegar(page);
        await (await objetos)?.finished(); // sem eles atrás do texto, a medida não diria nada
        const fracos = [];
        for (const alvo of ['#sistema', '#que-haja', '#propaganda', '#projetos', '#sobre', '#stack', '#contato']) {
          if (alvo === '#propaganda') await page.locator('#dispensar').click();
          await page.locator(alvo).evaluate((e) => e.scrollIntoView({ behavior: 'instant', block: e.matches('.tela') ? 'start' : 'center' }));
          await acomodar(page);
          fracos.push(...await medirContraste(page, alvo));
        }
        expect(fracos).toEqual([]);
      });
    });
  }
}

/** Fotografa a tela sem as letras e compara a cor de cada texto com os pixels que ficam atrás dele. */
async function medirContraste(page, onde) {
  const trechos = await page.evaluate(() => {
    const lista = [], nos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), chao = document.querySelector('#barra').getBoundingClientRect().top;
    for (let n; (n = nos.nextNode());) {
      const e = n.parentElement;
      if (!n.textContent.trim() || !e.checkVisibility() || e.closest('.alv-sr-only, .pular')) continue;
      const { color, fontSize, fontWeight } = getComputedStyle(e), faixa = document.createRange();
      faixa.selectNodeContents(n);
      const grande = parseFloat(fontSize) >= 24 || (parseFloat(fontSize) >= 18.66 && Number(fontWeight) >= 700);
      for (const r of faixa.getClientRects()) {
        const fim = e.closest('#barra') ? innerHeight : chao;
        if (r.width > 1 && r.top >= 0 && r.bottom <= fim && r.left >= 0 && r.right <= innerWidth) lista.push({ texto: n.textContent.trim().slice(0, 40), cor: color, minimo: grande ? 3 : 4.5, x: r.left, y: r.top, w: r.width, h: r.height });
      }
    }
    const folha = new CSSStyleSheet();
    folha.replaceSync('*, *::placeholder { color: transparent !important; text-shadow: none !important; transition: none !important; }');
    document.adoptedStyleSheets = [folha];
    return lista;
  });
  const foto = await page.screenshot();
  return page.evaluate(async ({ trechos, foto, onde }) => {
    document.adoptedStyleSheets = [];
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
