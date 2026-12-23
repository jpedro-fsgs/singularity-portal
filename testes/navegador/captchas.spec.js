// As 10 perguntas do CAPTCHA, respondidas como uma pessoa responderia: clique, tecla, arraste e texto.
import { ErroLLM } from '../../server/llm/cliente.js';
import { criarSimulado } from '../../server/llm/simulado.js';
import { provedorFalso } from '../../server/testes/apoio.js';
import { IDIOMAS, TIPOS_CAPTCHA, textos } from '../../src/app/i18n.js';
import { chegar, desejar, esperarCriado, expect, pt, responder, sortear, test } from './apoio.js';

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
const GESTOS = {
  qualia: marcarLadrilhos, teseu: marcarLadrilhos, russell: marcarLadrilhos,
  checkbox: escolherOpcao, sonho: escolherOpcao, quarto: escolherOpcao, berkeley: escolherOpcao,
  morcego: (captcha) => captcha.locator('textarea').fill('escuro e com eco'),
  async sorites(captcha, page) {
    const barra = captcha.locator('input[type=range]'), { x, y, width, height } = await barra.boundingBox();
    await page.mouse.move(x + width - 4, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width * 0.3, y + height / 2, { steps: 6 });
    await page.mouse.up();
    const graos = Number(await barra.inputValue());
    expect(graos).toBeGreaterThan(200);
    expect(graos).toBeLessThan(400);
    await expect(captcha.locator('output')).toHaveText(pt.graos(graos));
  },
  bonde: (captcha) => expect(captcha.locator('.captcha__vagao-rotulo')).toHaveText('melancia'), // o vagão leva o objeto pedido
};

TIPOS_CAPTCHA.forEach((tipo, i) => {
  test(`${i + 1} de 10, ${tipo}: responde, lê o comentário e o objeto nasce`, async ({ page, servidor }) => {
    await chegar(page);
    await sortear(page, tipo);
    await desejar(page, 'uma melancia');
    const captcha = page.getByRole('dialog', { name: pt.captchaTitulo });
    await expect(captcha).toContainText(`[${i + 1}/10]`);
    await expect(captcha).toContainText(pt.captcha[i].pergunta);
    await GESTOS[tipo](captcha, page);
    await responder(page);
    await expect(captcha.locator('.captcha__comentario')).toHaveText(pt.captcha[i].comentario);
    await esperarCriado(page);
    await expect(captcha).toBeHidden();
    expect(servidor.vivos()).toHaveLength(1);
  });
});

test.describe('modelo demorado', () => {
  test.use({
    provedor: async ({}, use) => {
      const simulado = criarSimulado();
      let terminar;
      const demora = new Promise((f) => { terminar = f; });
      await use({ ...simulado, terminar, gerar: async (...pedido) => { await demora; return simulado.gerar(...pedido); } });
      terminar(); // se o teste parou no meio, o servidor ainda precisa conseguir fechar
    },
  });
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

// O desenho falha sempre: depois do Escape a página volta ao campo, e dá para abrir as 10 na mesma visita.
test.describe('cabem na tela', () => {
  const nunca = () => { throw new ErroLLM('HTTP 500', { status: 500 }); };
  test.use({ provedor: async ({}, use) => { await use(provedorFalso({ gerar: nunca })); } });

  for (const [largura, altura] of [[1280, 720], [360, 640]]) {
    for (const idioma of IDIOMAS) {
      test(`as 10 em ${idioma}, em ${largura}×${altura}`, async ({ page }) => {
        const t = textos(idioma);
        await page.setViewportSize({ width: largura, height: altura });
        await chegar(page, `/?lang=${idioma}`);
        for (const [i, tipo] of TIPOS_CAPTCHA.entries()) {
          await sortear(page, tipo);
          await desejar(page, 'farol');
          const captcha = page.getByRole('dialog', { name: t.captchaTitulo });
          await expect(captcha).toContainText(t.captcha[i].pergunta);
          await expect(captcha).not.toContainText(/undefined|null|NaN/);
          const medidas = await captcha.evaluate((d) => {
            const r = d.getBoundingClientRect();
            return { dentro: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sobraDeLado: d.scrollWidth - d.clientWidth, comFoco: d.contains(document.activeElement) };
          });
          expect(medidas, tipo).toEqual({ dentro: true, sobraDeLado: 0, comFoco: true });
          await page.keyboard.press('Escape');
          await expect(page.locator('#desejo-ajuda')).toHaveText(t.erroFalha);
        }
      });
    }
  }
});
