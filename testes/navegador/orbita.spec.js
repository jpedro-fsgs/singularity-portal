// O que está em órbita: o nome ao apontar, e a câmera que acompanha quem a pessoa escolher, com mouse, dedo ou teclado.
import { textos } from '../../src/app/i18n.js';
import { abrir, acomodar, apontarPara, chegar, comVizinhos, demorado, desejar, esperarCriado, expect, guardarDesenho, procurar, pt, responder, test, universoCom, VIZINHOS } from './apoio.js';

const nome = (page) => page.locator('#mira-nome');
const dica = (page) => page.locator('#mira-dica');
const mira = (page) => page.locator('#mira-etiqueta'); // o #mira é só o ponto onde ela se apoia: não tem tamanho, e um teste o daria sempre como escondido
const painel = (page) => page.locator('#orbita-painel');
const acompanhado = (page) => page.locator('#orbita-nome');
const botao = (page, qual) => page.locator(`#orbita-${qual}`);
const chamado = (quem, t = pt) => `${t.orbita.acompanhando} · ${quem}`;
const ladoDaMira = (page) => page.locator('#mira-moldura').evaluate((e) => e.offsetWidth);

// ── com o mouse ──────────────────────────────────────────────────────────
test('apontar mostra o nome do objeto, e clicar leva a câmera até ele', async ({ page }) => {
  await comVizinhos(page);
  await chegar(page);
  const { x, y } = await apontarPara(page, 'melancia'), deLonge = await ladoDaMira(page);
  await expect(dica(page)).toHaveText(pt.orbita.dica);
  expect(await page.locator('#conteudo').evaluate((e) => getComputedStyle(e).cursor)).toBe('pointer');
  const etiqueta = await page.locator('#mira-etiqueta').boundingBox();
  await page.mouse.move(etiqueta.x + 4, etiqueta.y + etiqueta.height - 4);
  await expect(nome(page), 'o mouse pode ir até o nome').toHaveText('melancia');
  await expect(mira(page)).toBeVisible();
  await page.mouse.move(2, 2);
  await expect(mira(page)).toBeHidden();
  await page.mouse.move(x, y);
  await expect(mira(page)).toBeVisible();
  await page.locator('#tema').hover(); // direto para a barra, que fica fora da cena
  await expect(mira(page)).toBeHidden();

  await page.mouse.click(x, y);
  await expect(acompanhado(page)).toHaveText(chamado('melancia'));
  await expect(mira(page)).toBeHidden();
  await expect(botao(page, 'ver')).toBeHidden();
  expect(await procurar(page, 'melancia'), 'o que já se acompanha não pede clique').toBeNull();

  await botao(page, 'soltar').click();
  await expect(painel(page)).toBeHidden();
  const depois = await apontarPara(page, 'melancia');
  expect(Math.hypot(depois.x - x, depois.y - y), 'a visão aberta é a mesma').toBeLessThan(3);
  expect(Math.abs(await ladoDaMira(page) - deLonge)).toBeLessThan(3);
  await expect(dica(page), 'já sabe').toBeHidden();
});

test('a câmera chega perto: o objeto escolhido fica bem maior do que era', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'mede pixels: um motor basta');
  await comVizinhos(page, [VIZINHOS[1]]);
  await chegar(page);
  const { x, y } = await apontarPara(page, 'melancia'), antes = await ladoDaMira(page);
  await page.mouse.click(x, y);
  await acomodar(page);
  await page.mouse.move(2, 2);
  // fica no meio do espaço livre à direita do texto, e de frente: a caixa de lado 1 mede uns 130 px na tela
  const largura = await larguraNaTela(page, await page.screenshot({ clip: { x: 700, y: 330, width: 420, height: 70 } }));
  expect(largura).toBeGreaterThan(antes * 1.8);
});

test('dá para seguir de um objeto a outro', async ({ page }) => {
  await comVizinhos(page);
  await chegar(page);
  const { x, y } = await apontarPara(page, 'relógio');
  await page.mouse.click(x, y);
  await expect(acompanhado(page)).toHaveText(chamado('relógio'));
  const outro = await procurar(page);
  await page.mouse.move(outro.x, outro.y);
  const quem = await nome(page).textContent();
  await page.mouse.click(outro.x, outro.y);
  await expect(acompanhado(page)).toHaveText(chamado(quem));
});

test('o objeto que passa atrás do texto não atende ao mouse', async ({ page }) => {
  await comVizinhos(page, [{ ...VIZINHOS[0], id: 'corpo82' }]); // o id decide a órbita: esta passa bem atrás de "João Pedro"
  await chegar(page);
  expect(await procurar(page, 'farol')).toBeNull();
  await page.locator('.sistema__texto').evaluate((e) => { e.style.display = 'none'; });
  expect(await procurar(page, 'farol'), 'sem o texto na frente, atende').not.toBeNull();
});

test('rolar a página esconde o nome', async ({ page }) => {
  await comVizinhos(page);
  await chegar(page);
  await apontarPara(page, 'melancia');
  await page.mouse.wheel(0, 20); // pouco: o objeto quase não sai do lugar
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await expect(mira(page)).toBeHidden();
});

test.describe('com menos movimento pedido ao aparelho', () => {
  test.use({ reducedMotion: 'reduce' }); // a câmera salta em vez de viajar: dois desenhos do mesmo lugar saem idênticos
  test('apontar mostra também o caminho do objeto, só enquanto o mouse está nele', async ({ page }) => {
    await guardarDesenho(page);
    await comVizinhos(page);
    await chegar(page);
    const cena = async () => { await acomodar(page); return page.locator('#cena canvas').evaluate((c) => c.toDataURL()); };
    const antes = await cena();
    await apontarPara(page, 'melancia');
    const apontado = await cena();
    await page.mouse.move(2, 2);
    await expect(mira(page)).toBeHidden();
    const depois = await cena();
    expect(apontado === antes, 'o caminho aparece').toBe(false);
    expect(depois === antes, 'e some').toBe(true);
  });
});

test('o nome acompanha o objeto que anda, e some quando ele se afasta do mouse parado', async ({ page }) => {
  await comVizinhos(page);
  await chegar(page);
  const { x, y } = await apontarPara(page, 'melancia'), lado = await ladoDaMira(page);
  expect(await deixarFugir(page, { x, y }, 30)).toBe(true);
  await expect(nome(page)).toHaveText('melancia');
  expect(await deixarFugir(page, { x, y }, Infinity)).toBe(false);
  const agora = await procurar(page, 'melancia');
  expect(agora, 'só o nome some: ela continua à vista').not.toBeNull();
  expect(Math.hypot(agora.x - x, agora.y - y) - lado / 2, 'e não foi longe').toBeLessThan(250);
});

test('o objeto anda e a mão treme: quem leu o nome e clica vai até ele', async ({ page }) => {
  await comVizinhos(page);
  await chegar(page);
  const { x, y } = await apontarPara(page, 'melancia');
  await deixarFugir(page, { x, y }, 30);
  await page.mouse.move(x + 3, y + 2);
  await expect(mira(page)).toBeVisible();
  const moldura = await page.locator('#mira-moldura').boundingBox();
  expect(await semPerderONome(page, moldura.x + moldura.width / 2, moldura.y + moldura.height / 2), 'ao ir atrás dele').toBe(true);
  await page.mouse.move(x, y);
  await expect(mira(page), 'ao se afastar de uma vez').toBeHidden();

  await apontarPara(page, 'melancia');
  const agora = { x: moldura.x + moldura.width / 2, y: moldura.y + moldura.height / 2 };
  await deixarFugir(page, agora, 30);
  await page.mouse.click(agora.x + 3, agora.y + 2);
  await expect(acompanhado(page)).toHaveText(chamado('melancia'));
});

test('o nome espera o mouse que vai até ele, e cai quando o mouse sai para o outro lado', async ({ page }) => {
  await comVizinhos(page);
  await chegar(page);
  const { x, y } = await apontarPara(page, 'melancia'), lado = await ladoDaMira(page), etiqueta = await mira(page).boundingBox();
  expect(await semPerderONome(page, x, etiqueta.y + etiqueta.height / 2), 'no vão entre o objeto e o nome').toBe(true);
  await page.mouse.move(x, y);
  await page.mouse.move(x - lado / 2 - 30, y, { steps: 20 });
  await expect(mira(page)).toBeHidden();
});

test('com a câmera acompanhando um, os outros passam depressa, e mesmo assim dá tempo de ler o nome', async ({ page }) => {
  await cadaQuadroLeva(page, 16); // senão, numa máquina lenta os 3 s acabariam antes de ele chegar longe
  await comVizinhos(page);
  await chegar(page);
  await botao(page, 'ver').click();
  await expect(acompanhado(page)).toHaveText(chamado('relógio'));
  expect(await deixarFugir(page, await apontarPara(page, 'cubo'), 90), 'o nome ainda está na tela').toBe(true); // chega lá em menos de 2 s
});

test('o vizinho que passa debaixo do mouse não rouba o clique', async ({ page }) => {
  const [farol, melancia] = VIZINHOS;
  await comVizinhos(page, [{ ...farol, id: 'corpo92' }, { ...melancia, id: 'corpo438' }]); // estes dois se encostam
  await chegar(page);
  const a = await procurar(page, 'farol'), b = await procurar(page, 'melancia'), longe = Math.hypot(b.x - a.x, b.y - a.y);
  const daFronteira = (px) => [(a.x + b.x) / 2 + (b.x - a.x) * px / longe, (a.y + b.y) / 2 + (b.y - a.y) * px / longe]; // antes dela, o farol está mais perto; depois, a melancia
  await page.mouse.move(a.x, a.y);
  await page.mouse.move(...daFronteira(-2));
  await page.mouse.move(...daFronteira(4));
  await expect(nome(page), 'foi só um tremor').toHaveText('farol');
  await page.mouse.move(...daFronteira(12));
  await expect(nome(page), 'agora a pessoa foi até ela').toHaveText('melancia');
  await page.mouse.move(...daFronteira(3));
  await page.mouse.click(...daFronteira(-4));
  await expect(acompanhado(page)).toHaveText(chamado('melancia'));
});

test('se o nome cobre um link, ele sai da frente quando o mouse chega lá', async ({ page }) => {
  await comVizinhos(page, [{ ...VIZINHOS[0], id: 'corpo515' }]); // logo acima do "role para criar"
  await chegar(page);
  await apontarPara(page, 'farol');
  const link = await page.locator('.sistema__rolar').boundingBox(), etiqueta = await mira(page).boundingBox(), x = link.x + link.width / 2, y = link.y + link.height / 2;
  expect(x > etiqueta.x && x < etiqueta.x + etiqueta.width && y > etiqueta.y && y < etiqueta.y + etiqueta.height, 'o nome cobre o link').toBe(true);
  await page.mouse.move(x, etiqueta.y + 6);
  await expect(mira(page), 'ainda não chegou ao link').toBeVisible();
  await page.mouse.move(x, y);
  await expect(mira(page)).toBeHidden();
});

test('quem arrasta para selecionar um texto não vai parar num objeto', async ({ page }) => {
  await comVizinhos(page);
  await chegar(page);
  const { x, y } = await apontarPara(page, 'melancia');
  await page.mouse.move(x - 60, y);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 4 });
  await page.mouse.up();
  await expect(painel(page)).toBeHidden();
});

test('na janela da nave, os objetos não atendem', async ({ page }) => {
  await comVizinhos(page);
  await chegar(page);
  await page.locator('#projetos').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  await expect(page.locator('[aria-current]')).toHaveAttribute('href', '#projetos');
  expect(await procurar(page)).toBeNull();
  await expect(page.locator('#orbita')).not.toBeInViewport();
});

// ── idiomas ──────────────────────────────────────────────────────────────
for (const [locale, idioma] of [['en-US', 'en'], ['es-AR', 'es'], ['zh-CN', 'zh-Hans']]) {
  test.describe(`navegador em ${locale}`, () => {
    test.use({ locale });
    test('os nomes saem no idioma da pessoa, inclusive os dos sólidos de sempre', async ({ page }) => {
      const t = textos(idioma);
      await comVizinhos(page);
      await chegar(page);
      await apontarPara(page, VIZINHOS[1].rotulos[idioma]);
      await apontarPara(page, t.orbita.solidos.icosaedro);
      await botao(page, 'ver').click();
      await expect(acompanhado(page)).toHaveText(chamado(VIZINHOS[2].rotulos[idioma], t));
    });
  });
}

// ── sem mouse ────────────────────────────────────────────────────────────
test('com o teclado: do mais novo ao mais antigo, os sólidos, e de volta ao começo', async ({ page }) => {
  await comVizinhos(page);
  await chegar(page);
  await acomodar(page);
  await botao(page, 'ver').focus();
  await page.keyboard.press('Enter');
  await expect(botao(page, 'proximo')).toBeFocused();
  const todos = ['relógio', 'melancia', 'farol', ...Object.values(pt.orbita.solidos)];
  for (const quem of [...todos, todos[0]]) {
    await expect(acompanhado(page)).toHaveText(chamado(quem));
    await expect(page.locator('#orbita-aviso'), 'o leitor de tela anuncia').toHaveText(chamado(quem));
    await page.keyboard.press('Enter');
  }
  await botao(page, 'anterior').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(acompanhado(page)).toHaveText(chamado(todos.at(-1)));
  await expect(botao(page, 'anterior')).toBeFocused();

  await botao(page, 'soltar').focus();
  await page.keyboard.press('Enter');
  await expect(botao(page, 'ver')).toBeFocused();
  await expect(page.locator('#orbita-aviso')).toHaveText('');
});

test('Escape esconde o nome e, na segunda vez, solta o objeto', async ({ page }) => {
  await comVizinhos(page);
  await chegar(page);
  await botao(page, 'ver').click();
  const outro = await procurar(page);
  await page.mouse.move(outro.x, outro.y);
  await expect(mira(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(mira(page)).toBeHidden();
  await expect(painel(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(painel(page)).toBeHidden();
});

test.describe('com o CAPTCHA aberto', () => {
  test.use({ provedor: demorado('gerar') });
  test('Escape fecha só o CAPTCHA', async ({ page, provedor }) => {
    await comVizinhos(page);
    await chegar(page);
    await botao(page, 'ver').click();
    await desejar(page, 'uma melancia');
    await expect(page.locator('#captcha')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#captcha')).toBeHidden();
    await expect(acompanhado(page)).toHaveText(chamado('relógio'));
    provedor.terminar();
    await esperarCriado(page);
  });
});

test.describe('num celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('um toque no objeto o acompanha, sem deixar o nome solto na tela', async ({ page }) => {
    await comVizinhos(page);
    await chegar(page);
    const { x, y } = await apontarPara(page, 'melancia'), raio = await ladoDaMira(page) / 2 - 8; // a mira fica a 8 px do objeto
    await page.mouse.move(2, 2);
    await expect(mira(page)).toBeHidden();
    await page.locator('#conteudo').dispatchEvent('pointermove', { pointerType: 'touch', clientX: x, clientY: y }); // o dedo rolando a página
    await expect(mira(page)).toBeHidden();
    await page.touchscreen.tap(x + raio + 12, y); // ao lado do objeto: o dedo não é a ponta de uma seta
    await expect(acompanhado(page)).toHaveText(chamado('melancia'));
    await expect(mira(page)).toBeHidden();
    await expect(painel(page)).toBeInViewport({ ratio: 1 });
    await botao(page, 'proximo').tap();
    await expect(acompanhado(page)).toHaveText(chamado('farol'));
    await botao(page, 'soltar').tap();
    await expect(botao(page, 'ver')).toBeVisible();
  });
});

test('de um objeto a outro, a câmera viaja: não salta', async ({ page, servidor }) => {
  await guardarDesenho(page);
  await comVizinhos(page);
  await page.context().addCookies([{ name: 'sp_objeto', value: 'corpo3', url: servidor.url }]);
  await chegar(page);
  await acomodar(page);
  const antes = await contornoDoMeu(page);
  await page.evaluate(() => new Promise((pronto) => { document.querySelector('#orbita-proximo').click(); requestAnimationFrame(pronto); }));
  const depois = await contornoDoMeu(page);
  expect(depois, 'o meu ainda está na tela').not.toBeNull();
  expect(Math.hypot(depois[0] - antes[0], depois[1] - antes[1]), 'e quase no mesmo lugar').toBeLessThan(400); // uns 30 px. Com um salto, passa de 800
});

test('o painel não deixa um retângulo vazio na cena', async ({ page, browserName }) => { // o Chromium 158 deixava. O 153, não
  test.skip(browserName !== 'chromium', 'mede pixels: um motor basta');
  const nomes = ['lobo', 'farol', 'violão', 'relógio', 'melancia']; // só acontecia com alguns comprimentos: dependia da fração de pixel em que o painel começa
  await comVizinhos(page, nomes.map((pt, i) => ({ ...VIZINHOS[0], id: `corpo${i}`, rotulos: { ...VIZINHOS[0].rotulos, pt } })));
  await chegar(page);
  await page.evaluate(() => {
    document.documentElement.classList.add('sem-blur'); // como numa máquina lenta: com o desfoque, o navegador desenha a cena inteira de qualquer jeito
    document.querySelector('#cena').style.backgroundColor = '#0f0'; // atrás da cena, só aparece onde ela falta
  });
  await botao(page, 'ver').click();
  const vistos = [];
  while (vistos.length < nomes.length) {
    vistos.push(await acompanhado(page).textContent());
    expect(await verdeNaTela(page, await page.screenshot()), vistos.at(-1)).toBe(0);
    await botao(page, 'proximo').click();
  }
  expect(vistos.sort()).toEqual(nomes.map((quem) => chamado(quem)).sort());
});

// ── com a cena andando ───────────────────────────────────────────────────
test.describe('com a cena andando', () => {
  test.use({ movimento: 'ligado' });
  for (const [width, height, tela] of [[1280, 720, '#que-haja'], [844, 390, '#sistema'], [360, 640, '#sistema']]) {
    test(`o objeto acompanhado fica inteiro à vista, no meio do espaço que o texto deixa: ${tela} em ${width}×${height}`, async ({ page, servidor }) => {
      const [,, meu] = VIZINHOS; // este anda na direção do texto: com a câmera um pouco atrasada, passaria o tempo todo atrás dele
      await page.setViewportSize({ width, height });
      await guardarDesenho(page);
      await comVizinhos(page, [meu]);
      await page.context().addCookies([{ name: 'sp_objeto', value: meu.id, url: servidor.url }]); // só o da pessoa é carmesim: dá para achá-lo no desenho
      await chegar(page); // a câmera vai sozinha até ele
      await page.locator(tela).evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
      for (const segundos of [5, 1, 1, 1]) { // a viagem, e depois dela
        await andar(page, segundos);
        const livre = await page.evaluate((tela) => {
          const bloco = [...document.querySelectorAll(`${tela} [data-zona]`)].find((e) => e.checkVisibility()), texto = [...bloco.children].map((f) => f.getBoundingClientRect()).filter((r) => r.height); // sem o que está escondido
          return innerWidth > innerHeight ? [Math.max(...texto.map((r) => r.right)), 0, innerWidth, document.querySelector('#barra').getBoundingClientRect().top]
            : [0, document.querySelector('#orbita-painel').getBoundingClientRect().bottom, innerWidth, Math.min(...texto.map((r) => r.top))];
        }, tela);
        const objeto = await contornoDoMeu(page);
        expect(objeto, 'na cor cheia').not.toBeNull();
        const [esquerda, alto, direita, baixo] = objeto.map((v, i) => (i < 2 ? v - livre[i] : livre[i] - v)); // o que sobra de cada lado
        expect(Math.min(esquerda, alto, direita, baixo), `sobra ${[esquerda, alto, direita, baixo]}`).toBeGreaterThan(0);
        expect(Math.abs(esquerda - direita)).toBeLessThan(40);
        expect(Math.abs(alto - baixo)).toBeLessThan(40);
      }
    });
  }

  test('numa máquina lenta, que mostra só os 40 mais novos, o acompanhado continua lá', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await cadaQuadroLeva(page, 30);
    await comVizinhos(page, Array.from({ length: 45 }, (_, i) => ({ ...VIZINHOS[0], id: `corpo${i}`, rotulos: { ...VIZINHOS[0].rotulos, pt: `objeto ${i}` }, criadoEm: i })));
    await chegar(page);
    await botao(page, 'ver').click();
    await expect(acompanhado(page)).toHaveText(chamado('objeto 44'));
    for (let i = 0; i < 6; i++) await botao(page, 'anterior').click(); // dá a volta: os cinco sólidos, e o mais antigo
    await expect(acompanhado(page)).toHaveText(chamado('objeto 0'));
    await andar(page, 12); // desce um degrau a cada 3 s; o terceiro é o que esconde
    await botao(page, 'anterior').click();
    await expect(acompanhado(page), 'os do meio estão escondidos, e ele não').toHaveText(chamado('objeto 5'));
  });
});

// ── o ritual de quem nasce ───────────────────────────────────────────────
test.describe('o ritual', () => {
  const ritual = (page) => page.locator('#ritual'), fase = (page) => page.locator('#ritual-fase'), seguir = (page) => page.locator('#ritual-seguir');
  test.describe('com a cena andando', () => {
    test.use({ movimento: 'ligado' });
    test('o objeto surge, se apresenta, vai até a órbita e a página volta sozinha', async ({ page }) => {
      await chegar(page);
      await desejar(page, 'uma melancia');
      await responder(page);
      await expect(ritual(page)).toBeVisible();
      await expect(fase(page)).toHaveText(pt.ritual.surgindo);
      await expect(seguir(page)).toBeFocused();
      await expect(page.locator('#ritual-nome')).toHaveText(`melancia${pt.ponto}`);
      await expect(page.locator('#ritual-orbita')).toHaveText(/\d/);
      await expect(fase(page)).toHaveText(pt.ritual.existe, { timeout: 30_000 });
      await expect(fase(page)).toHaveText(pt.ritual.caminho, { timeout: 30_000 });
      await expect(seguir(page)).toHaveText(pt.ritual.voltar);
      await expect(ritual(page)).toBeHidden({ timeout: 30_000 });
      await esperarCriado(page, { ritual: false });
      await expect(acompanhado(page)).toHaveText(chamado(`melancia · ${pt.seuObjeto}`));
    });

    test('Escape adianta: primeiro para a órbita, depois para a página', async ({ page }) => {
      await chegar(page);
      await desejar(page, 'uma melancia');
      await responder(page);
      await expect(ritual(page)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(fase(page)).toHaveText(pt.ritual.caminho);
      await expect(ritual(page)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(ritual(page)).toBeHidden();
      await esperarCriado(page, { ritual: false });
    });
  });

  test('com a cena parada, o objeto já aparece pronto e espera o clique', async ({ page }) => {
    await chegar(page);
    await desejar(page, 'uma melancia');
    await responder(page);
    await expect(fase(page)).toHaveText(pt.ritual.existe);
    await seguir(page).click();
    await expect(ritual(page)).toBeHidden();
    await esperarCriado(page, { ritual: false });
  });

  for (const [width, height] of [[1280, 720], [390, 844], [844, 390], [320, 568]]) {
    test(`em ${width}×${height}, o nome e o botão cabem na tela`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await chegar(page);
      await desejar(page, 'uma melancia');
      await responder(page);
      await expect(ritual(page)).toBeVisible();
      for (const s of ['#ritual-nome', '#ritual-orbita', '#ritual-seguir']) await expect(page.locator(s)).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }
});

// ── o mesmo sistema para todos ───────────────────────────────────────────
test.describe('cada um olha de um lugar', () => {
  test.use({ pontoFixo: false });
  test('dois visitantes veem o mesmo sistema de lados diferentes', async ({ visitante }) => {
    const lugares = [];
    for (let i = 0; i < 2; i++) {
      const page = await visitante({ viewport: { width: 1280, height: 720 } });
      await comVizinhos(page);
      await chegar(page);
      await acomodar(page);
      await page.locator('.sistema__texto').evaluate((e) => { e.style.display = 'none'; });
      lugares.push(JSON.stringify([await procurar(page, 'melancia'), await procurar(page, 'farol'), await procurar(page, 'relógio')]));
    }
    expect(lugares[0]).not.toBe(lugares[1]);
  });
});

test('do mesmo lugar e na mesma hora, todos veem cada objeto no mesmo ponto', async ({ visitante }) => {
  const lugares = [];
  for (let i = 0; i < 2; i++) {
    const page = await visitante({ viewport: { width: 1280, height: 720 } });
    await comVizinhos(page);
    await chegar(page);
    lugares.push(await procurar(page, 'melancia'));
  }
  expect(Math.hypot(lugares[0].x - lugares[1].x, lugares[0].y - lugares[1].y)).toBeLessThan(6);
});

// ── o objeto de quem olha ────────────────────────────────────────────────
test('quem cria já acompanha o que criou, e volta a ele quando quiser', async ({ page, servidor }) => {
  await servidor.criar('um foguete');
  await chegar(page);
  await desejar(page, 'uma melancia');
  await responder(page);
  await esperarCriado(page);
  const meu = chamado(`melancia · ${pt.seuObjeto}`);
  await expect(acompanhado(page)).toHaveText(meu);
  await expect(page.locator('#propaganda-texto'), 'o foco fica na mensagem').toBeFocused();
  await botao(page, 'proximo').click();
  await expect(acompanhado(page)).toHaveText(chamado('foguete'));
  await page.locator('#status-sessao').click();
  await expect(acompanhado(page)).toHaveText(meu);
  await botao(page, 'soltar').click();
  await botao(page, 'ver').click();
  await expect(acompanhado(page), 'a volta começa pelo dela').toHaveText(meu);
});

test('se o objeto acompanhado sai de órbita, a câmera solta e o foco não se perde', async ({ page }) => {
  await page.addInitScript(() => { const original = setInterval; window.setInterval = (f, ms, ...a) => original(f, ms === 60_000 ? 500 : ms, ...a); }); // o site confere as órbitas a cada minuto
  let vivos = VIZINHOS;
  await page.route('**/api/universo', (r) => r.fulfill(universoCom(vivos)));
  await chegar(page);
  await botao(page, 'ver').click();
  await expect(acompanhado(page)).toHaveText(chamado('relógio'));
  vivos = VIZINHOS.slice(0, 2);
  await expect(painel(page)).toBeHidden();
  await expect(botao(page, 'ver')).toBeFocused();
  await botao(page, 'ver').click();
  await expect(acompanhado(page)).toHaveText(chamado('melancia'));
});

test('acompanhar o objeto de outra pessoa não é interrompido quando o meu some', async ({ page, servidor }) => {
  await page.addInitScript(() => { const original = setInterval; window.setInterval = (f, ms, ...a) => original(f, ms === 60_000 ? 500 : ms, ...a); });
  let vivos = VIZINHOS;
  await page.route('**/api/universo', (r) => r.fulfill(universoCom(vivos)));
  await page.context().addCookies([{ name: 'sp_objeto', value: 'corpo3', url: servidor.url }]);
  await chegar(page);
  await expect(acompanhado(page)).toHaveText(chamado(`relógio · ${pt.seuObjeto}`));
  await expect(page.locator('body'), 'a câmera vai sozinha até ele, mas o foco da pessoa não sai do lugar').toBeFocused();
  await botao(page, 'proximo').click();
  await expect(acompanhado(page)).toHaveText(chamado('melancia'));
  vivos = VIZINHOS.slice(0, 2);
  await expect(page.locator('#status-sessao')).toBeHidden();
  await expect(acompanhado(page)).toHaveText(chamado('melancia'));
});

// ── tela ─────────────────────────────────────────────────────────────────
for (const [width, height] of [[1280, 720], [390, 844], [844, 390], [640, 360], [320, 256]]) {
  test(`em ${width}×${height} os controles não cobrem o texto nem ficam debaixo dele`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await comVizinhos(page);
    await chegar(page);
    const encosta = (a, b) => page.evaluate(([a, b]) => {
      const [r, s] = [a, b].map((q) => document.querySelector(q).getBoundingClientRect());
      return Math.min(r.right, s.right) - Math.max(r.left, s.left) > 1 && Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 1;
    }, [a, b]);
    const porCima = (q) => page.locator(q).evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
    expect(await encosta('#orbita-ver', '#saudacao')).toBe(false);
    expect(await porCima('#orbita-ver')).toBe(true);
    await botao(page, 'ver').click();
    await expect(painel(page)).toBeInViewport({ ratio: 1 });
    expect(await encosta('#orbita-painel', '#saudacao')).toBe(false);
    for (const b of ['anterior', 'proximo', 'soltar']) expect(await porCima(`#orbita-${b}`), b).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
}

test('na prévia do dono, os controles ficam embaixo do aviso', async ({ page }) => {
  await abrir(page, '/?previa');
  await expect(page.locator('#cena canvas')).toBeVisible();
  const aviso = await page.locator('.previa').boundingBox(), ver = await botao(page, 'ver').boundingBox();
  expect(ver.y).toBeGreaterThanOrEqual(aviso.y + aviso.height);
});

test('quem volta com o Tab não para debaixo dos controles', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'no Safari, o Tab só passa pelos links se a pessoa ligar a opção');
  await page.setViewportSize({ width: 390, height: 700 });
  await comVizinhos(page);
  await chegar(page);
  await botao(page, 'ver').click();
  await page.locator('#lista-projetos').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  await page.locator('#contato-links a').first().focus();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Shift+Tab');
    const coberto = await page.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(), p = document.querySelector('#orbita-painel').getBoundingClientRect(); return `${e.id}: ${r.top < p.bottom && r.bottom > p.top && r.left < p.right}`; });
    expect(coberto).toMatch(/false$/);
  }
});

/** O site acha que cada quadro leva esse tempo, em ms, seja a máquina rápida ou lenta. Antes de abrir a página. */
const cadaQuadroLeva = (page, ms) => page.addInitScript((ms) => {
  const pedir = window.requestAnimationFrame;
  let agora = 0;
  performance.now = () => agora;
  window.requestAnimationFrame = (f) => pedir(() => f(agora));
  pedir(function quadro() { agora += ms; pedir(quadro); });
}, ms);

/** Com o mouse parado em cima do objeto, deixa a cena andar até ele ficar `px` fora do alcance, e a para de novo. O nome ainda está na tela? */
const deixarFugir = (page, { x, y }, px) => page.evaluate(({ x, y, px }) => new Promise((pronto) => {
  const movimento = document.querySelector('#movimento'), mira = document.querySelector('#mira'), moldura = document.querySelector('#mira-moldura');
  document.elementFromPoint(x, y).dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse', bubbles: true })); // o mouse parou agora
  movimento.click(); // sem tirar o mouse do lugar
  requestAnimationFrame(function quadro() {
    const r = moldura.getBoundingClientRect();
    if (!mira.hidden && Math.hypot(r.x + r.width / 2 - x, r.y + r.height / 2 - y) < r.width / 2 + px) return requestAnimationFrame(quadro);
    movimento.click();
    pronto(!mira.hidden);
  });
}), { x, y, px });

/** Leva o mouse até ali devagar. O nome ficou na tela o caminho todo? */
async function semPerderONome(page, x, y) {
  await page.evaluate(() => {
    const mira = document.querySelector('#mira');
    window.sumiu = mira.hidden;
    new MutationObserver(() => { window.sumiu ||= mira.hidden; }).observe(mira, { attributeFilter: ['hidden'] });
  });
  await page.mouse.move(x, y, { steps: 20 });
  return page.evaluate(() => !window.sumiu);
}

/** Deixa a cena andar esse tempo, contado por ela: num quadro demorado, ela não anda mais que 0,1 s. */
const andar = (page, segundos) => page.evaluate((falta) => new Promise((pronto) => {
  let antes = performance.now();
  requestAnimationFrame(function quadro(agora) {
    falta -= Math.min((agora - antes) / 1000, 0.1); antes = agora;
    if (falta > 0) requestAnimationFrame(quadro); else pronto();
  });
}), segundos);

/** [esquerda, alto, direita, baixo] das linhas do objeto da pessoa, ou null se nenhuma está na cor cheia. Pede `guardarDesenho`. */
const contornoDoMeu = (page) => page.evaluate(() => {
  const cena = document.querySelector('#cena canvas'), tela = new OffscreenCanvas(cena.width, cena.height).getContext('2d', { willReadFrequently: true });
  tela.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--sinal').trim();
  tela.fillRect(0, 0, 1, 1);
  const cor = tela.getImageData(0, 0, 1, 1).data, xs = [], ys = [];
  tela.drawImage(cena, 0, 0);
  const { data } = tela.getImageData(0, 0, cena.width, cena.height);
  for (let i = 0; i < data.length; i += 4) if ([0, 1, 2].every((c) => Math.abs(data[i + c] - cor[c]) < 7)) { xs.push((i / 4) % cena.width); ys.push(Math.floor(i / 4 / cena.width)); } // a luz da singularidade e a poeira não chegam a essa cor
  return xs.length > 40 ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((v) => v * cena.clientWidth / cena.width) : null;
});

/** De ponta a ponta, quantos pixels ocupa o que não é fundo escuro nem aura: as linhas claras do objeto. */
const larguraNaTela = (page, foto) => page.evaluate(async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  const { width: w, height: h } = img, tela = new OffscreenCanvas(w, h).getContext('2d');
  tela.drawImage(img, 0, 0);
  const { data } = tela.getImageData(0, 0, w, h), colunas = [];
  for (let i = 0; i < data.length; i += 4) if (data[i] > 130 && data[i + 1] > 95 && data[i + 2] > 200) colunas.push((i / 4) % w);
  return colunas.length && Math.max(...colunas) - Math.min(...colunas);
}, `data:image/png;base64,${foto.toString('base64')}`);

/** Quantos pixels da foto são do verde posto atrás da cena. */
const verdeNaTela = (page, foto) => page.evaluate(async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  const tela = new OffscreenCanvas(img.width, img.height).getContext('2d');
  tela.drawImage(img, 0, 0);
  const { data } = tela.getImageData(0, 0, img.width, img.height);
  let verdes = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 1] - Math.max(data[i], data[i + 2]) > 100) verdes++;
  return verdes;
}, `data:image/png;base64,${foto.toString('base64')}`);
