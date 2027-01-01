// Cada CAPTCHA, respondido como uma pessoa responderia: clique, tecla, arraste e texto.
import { ErroLLM } from '../../server/llm/cliente.js';
import { provedorFalso } from '../../server/testes/apoio.js';
import { SLUGS } from '../../src/app/captchas.js';
import { IDIOMAS, textos } from '../../src/app/i18n.js';
import { chegar, demorado, desejar, esperarCriado, expect, pt, LIGADOS, recarregar, responder, sortear, test } from './apoio.js';

async function marcarLadrilhos(captcha) {
  const ladrilhos = captcha.locator('.captcha__ladrilho');
  await expect(ladrilhos).toHaveCount(9);
  await ladrilhos.nth(1).click();
  await ladrilhos.nth(4).press('Space');
  await expect(captcha.locator('[aria-pressed="true"]')).toHaveCount(2);
}
async function escolherOpcao(captcha) {
  await captcha.locator('.captcha__opcao').last().click();
  await expect(captcha.locator('input:checked')).toHaveCount(1);
}
const escrever = (texto) => async (captcha) => { await captcha.locator('#captcha-resposta').fill(texto); };
/** Leva o controle até essa fração da barra, arrastando. Devolve o número em que parou. */
async function arrastar(captcha, page, ate) {
  await captcha.evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished))); // enquanto o diálogo entra, a barra ainda se mexe
  const barra = captcha.locator('input[type=range]'), { x, y, width, height } = await barra.boundingBox(), antes = await barra.inputValue();
  const de = Number(antes) / Number(await barra.getAttribute('max'));
  await page.mouse.move(x + 8 + (width - 16) * de, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width * ate, y + height / 2, { steps: 6 });
  await page.mouse.up();
  expect(await barra.inputValue()).not.toBe(antes);
  return Number(await barra.inputValue());
}
const g = pt.gestos;
const GESTOS = {
  checkbox: escolherOpcao, sonho: escolherOpcao, quarto: escolherOpcao, berkeley: escolherOpcao,
  teseu: marcarLadrilhos, russell: marcarLadrilhos, babel: marcarLadrilhos, ovelhas: marcarLadrilhos,
  async qualia(captcha) {
    await marcarLadrilhos(captcha);
    await expect(captcha.locator('[aria-pressed="true"]'), 'outra cor entra no lugar da que foi escolhida').toHaveCount(0);
  },
  palavra: escrever('nada'), morcego: escrever('escuro e com eco'),
  async encaixe(captcha, page) {
    const n = await arrastar(captcha, page, 0.6);
    await expect(captcha.locator('output')).toHaveText(`${n}%`);
  },
  async prumo(captcha, page) {
    const n = await arrastar(captcha, page, 0.8);
    await expect(captcha.locator('output')).toHaveText(`${n}°`);
  },
  async sorites(captcha, page) {
    const graos = await arrastar(captcha, page, 0.3);
    expect(graos).toBeGreaterThan(200);
    expect(graos).toBeLessThan(400);
    await expect(captcha.locator('output')).toHaveText(pt.graos(graos));
  },
  async ordem(captcha) {
    const itens = captcha.locator('.captcha__item');
    await itens.nth(2).click();
    await itens.nth(0).press('Enter');
    await expect(itens.nth(2)).toContainText('[1]');
    await expect(itens.nth(0)).toContainText('[2]');
    await captcha.getByRole('button', { name: g.outraVez }).click();
    await expect(captcha.locator('.alv-ativo')).toHaveCount(0);
    await itens.nth(1).click();
  },
  async silencio(captcha) {
    await captcha.getByRole('button', { name: g.ouvir }).click();
    await expect(captcha.getByRole('button', { name: g.ouvindo })).toBeVisible();
    await expect(captcha.getByRole('button', { name: g.ouvir })).toBeVisible();
    await captcha.locator('#captcha-resposta').fill('nada');
  },
  pontuacao: (captcha) => expect(captcha.locator('.captcha__saida')).toHaveText(`${g.humanidade}: 0,5`),
  async instante(captcha, page) { // segurar e soltar antes da hora não conta; segurar até o fim responde sozinho
    const botao = captcha.locator('.captcha__agir'), { x, y, width, height } = await botao.boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.waitForTimeout(600);
    await page.mouse.up();
    await expect(captcha.locator('.captcha__comentario')).toBeEmpty();
    await page.mouse.down();
    await expect(captcha.locator('.captcha__comentario')).not.toBeEmpty();
    await page.mouse.up();
  },
  async voight(captcha) { // a pupila se abre com a resposta
    const largura = () => captcha.locator('.captcha__pupila').evaluate((p) => p.getBBox().width), antes = await largura();
    await escolherOpcao(captcha);
    await expect.poll(largura).toBeGreaterThan(antes * 1.3);
  },
  async baseline(captcha) {
    const [palavra, ...perguntas] = pt.captcha.baseline.opcoes, botao = captcha.getByRole('button', { name: palavra });
    for (const [n, pergunta] of perguntas.entries()) {
      await expect(captcha.locator('.captcha__dita')).toHaveText(pergunta);
      if (n % 2) await botao.press('Enter'); else await botao.click();
      await expect(captcha.locator('.captcha__saida')).toHaveText(new RegExp(`^${n + 1}/${perguntas.length} · \\d+ ms$`));
    }
  },
  porta: async () => {},
  async colher(captcha, page) {
    const n = await arrastar(captcha, page, 0.1);
    await expect(captcha.locator('output')).toHaveText(`${n}°`);
  },
  async resposta(captcha, page) {
    const n = await arrastar(captcha, page, 0.1);
    await expect(captcha.locator('output')).toHaveText(`${n} ${pt.captcha.resposta.opcoes[0]}`);
  },
  async leis(captcha) {
    for (const n of [2, 0, 1]) await captcha.locator('.captcha__item').nth(n).click();
    await expect(captcha.locator('.captcha__item').nth(1)).toContainText('[3]');
  },
  bonde: (captcha) => expect(captcha.locator('.captcha__vagao-rotulo')).toHaveText('melancia'), // o vagão leva o objeto pedido
};

/** Liga todos no painel, inclusive os que o site traz desligados. */
const ligarTodos = ({ painel }) => expect(painel.pagina.publicar({ base: 0, mudancas: { captchas: SLUGS.map((slug) => ({ slug, visivel: true })) } }).erros).toBeUndefined();

for (const slug of SLUGS) {
  test(`${slug}: responde, lê o comentário e o objeto nasce`, async ({ page, servidor }) => {
    const ligados = LIGADOS.includes(slug) ? LIGADOS : SLUGS;
    if (ligados === SLUGS) ligarTodos(servidor);
    await chegar(page);
    await sortear(page, slug, ligados);
    await desejar(page, 'uma melancia');
    const captcha = page.getByRole('dialog', { name: pt.captchaTitulo });
    await expect(captcha).toContainText(`[${ligados.indexOf(slug) + 1}/${ligados.length}]`);
    await expect(captcha).toContainText(pt.captcha[slug].pergunta);
    await GESTOS[slug](captcha, page);
    if (!['instante', 'baseline'].includes(slug)) await responder(page); // estes o gesto já respondeu
    await expect(captcha.locator('.captcha__comentario')).toHaveText(pt.captcha[slug].comentario);
    await esperarCriado(page);
    await expect(captcha).toBeHidden();
    expect(servidor.vivos()).toHaveLength(1);
  });
}

test('quem não consegue segurar o botão responde com um toque, pelo mouse ou pelo teclado', async ({ page }) => {
  await chegar(page);
  for (const [texto, tocar] of [['uma melancia', (b) => b.click()], ['um foguete', (b) => b.press('Enter')]]) {
    await sortear(page, 'instante');
    await desejar(page, texto);
    await tocar(page.locator('#captcha .captcha__agir'));
    await expect(page.locator('.captcha__comentario')).toHaveText(pt.captcha.instante.comentario);
    await esperarCriado(page);
    await recarregar(page);
    await page.locator('#criar-outro').click();
  }
});

test('só saem os que o dono deixou ligados, e os que a IA criou valem como os outros', async ({ page, servidor }) => {
  const em = (valor) => ({ pt: valor, en: valor, es: valor, 'zh-Hans': valor });
  const novo = { slug: 'sisifo', visivel: true, gesto: 'ordem', titulo: em('sisifo'), pergunta: em('Ponha em ordem.'), opcoes: em(['subir', 'cair', '<b>subir</b>']), comentario: em('De novo.') };
  expect(servidor.painel.pagina.publicar({ base: 0, mudancas: { captchas: [...SLUGS.map((slug) => ({ slug, visivel: false })), novo] } }).erros).toBeUndefined();
  await chegar(page);
  await desejar(page, 'uma melancia');
  const captcha = page.locator('#captcha');
  await expect(captcha).toContainText('~/verificacao/sisifo');
  await expect(captcha).toContainText('[1/1]');
  await expect(captcha.locator('.captcha__item').nth(2), 'o que a IA escreve é texto, nunca HTML').toContainText('<b>subir</b>');
  await responder(page);
  await expect(captcha.locator('.captcha__comentario')).toHaveText('De novo.');
  await esperarCriado(page);
});

test.describe('modelo demorado', () => {
  test.use({ provedor: demorado('gerar') });
  test('quem responde antes do modelo ficar pronto vê a animação de espera', async ({ page, provedor }) => {
    await chegar(page);
    await desejar(page, 'uma melancia');
    await responder(page);
    const espera = page.locator('.captcha__espera');
    await expect(espera).toBeVisible();
    expect(pt.espera).toContain(await espera.locator('.alv-prompt__comando').textContent());
    provedor.terminar();
    await esperarCriado(page);
  });
});

// O desenho falha sempre: depois do Escape a página volta ao campo, e dá para abrir todos na mesma visita.
test.describe('cabem na tela', () => {
  const nunca = () => { throw new ErroLLM('HTTP 500', { status: 500 }); };
  test.use({ provedor: async ({}, use) => { await use(provedorFalso({ gerar: nunca })); } });

  for (const [largura, altura] of [[1280, 720], [360, 640]]) {
    for (const idioma of IDIOMAS) {
      for (const [parte, slugs] of [['os primeiros', SLUGS.slice(0, 9)], ['os do meio', SLUGS.slice(9, 17)], ['os últimos', SLUGS.slice(17)]]) test(`${parte}, em ${idioma}, em ${largura}×${altura}`, async ({ page, servidor }) => {
        ligarTodos(servidor);
        const t = textos(idioma);
        await page.setViewportSize({ width: largura, height: altura });
        await chegar(page, `/?lang=${idioma}`);
        for (const slug of slugs) {
          await sortear(page, slug, SLUGS);
          await desejar(page, 'farol');
          const captcha = page.getByRole('dialog', { name: t.captchaTitulo });
          await expect(captcha).toContainText(t.captcha[slug].pergunta);
          await expect(captcha).not.toContainText(/undefined|null|NaN/);
          const medidas = await captcha.evaluate((d) => {
            const r = d.getBoundingClientRect();
            return { dentro: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sobraDeLado: d.scrollWidth - d.clientWidth, comFoco: d.contains(document.activeElement) };
          });
          expect(medidas, slug).toEqual({ dentro: true, sobraDeLado: 0, comFoco: true });
          await page.keyboard.press('Escape');
          await expect(page.locator('#desejo-ajuda')).toHaveText(t.erroFalha);
        }
      });
    }
  }
});
