// Do campo "Que haja…" ao objeto em órbita, e cada jeito de não dar certo.
import { ErroLLM } from '../../server/llm/cliente.js';
import { CAIXA, DIA, provedorFalso } from '../../server/testes/apoio.js';
import { chegar, cookies, desejar, esperarCriado, expect, pt, recarregar, responder, test } from './apoio.js';

const mensagem = (page) => page.locator('#propaganda-texto');
const ajuda = (page) => page.locator('#desejo-ajuda');

test('o desejo vira objeto em órbita, e continua lá ao recarregar', async ({ page, context, servidor }) => {
  await chegar(page);
  await desejar(page, 'uma melancia');
  await responder(page);
  await esperarCriado(page);
  await expect(mensagem(page)).toBeFocused();
  await expect(page.locator('#status-sessao')).toHaveText(`${pt.emOrbita} · melancia`);
  await expect(page.locator('#criar')).toBeHidden();

  const [objeto] = servidor.vivos();
  const cookie = (await context.cookies()).find((c) => c.name === 'sp_objeto');
  expect(cookie).toMatchObject({ value: objeto.id, sameSite: 'Lax' });
  expect((cookie.expires - Date.now() / 1000) / 86400).toBeCloseTo(7, 1);

  await recarregar(page);
  await expect(page.locator('#status-sessao')).toHaveText(`${pt.emOrbita} · melancia`);
  await esperarCriado(page, { ritual: false });
  await expect(page.locator('#criar')).toBeHidden();
});

test('o que já existe vem do cache e pula o CAPTCHA, mesmo pedido em outra língua', async ({ page, visitante, servidor }) => {
  await servidor.criar('uma melancia');
  await chegar(page);
  await desejar(page, 'melancia');
  await expect(mensagem(page)).toHaveText(pt.propaganda.cache);

  const outra = await visitante({ locale: 'en-US' });
  await chegar(outra);
  await expect(outra.locator('#status-sessao')).toBeHidden();
  await desejar(outra, 'a watermelon');
  await expect(outra.locator('#status-sessao')).toHaveText('in orbit · watermelon');
  expect(servidor.vivos()).toHaveLength(1);
});

for (const [texto, caso] of [['asdfgh', 'gibberish'], ['um emprego pra mim', 'meta'], ['pornô', 'obsceno']]) {
  test(`"${texto}" recebe a resposta do caso ${caso} e nada é criado`, async ({ page, context, servidor }) => {
    await chegar(page);
    await desejar(page, texto);
    await expect(mensagem(page)).toHaveText(pt.propaganda[caso]);
    await expect(mensagem(page)).toBeFocused();
    await expect(page.locator('#captcha')).toBeHidden();
    expect(servidor.vivos()).toEqual([]);
    expect(await cookies(context)).not.toHaveProperty('sp_objeto');
  });
}

test('quem cria pode criar outro: os dois são seus, e cada CAPTCHA é diferente', async ({ page, context, servidor }) => {
  await chegar(page);
  await page.evaluate(() => { Math.random = () => 0; }); // o sorteio insistiria no mesmo
  const perguntas = [];
  for (const texto of ['uma melancia', 'um foguete']) {
    servidor.relogio.t += 1000;
    await desejar(page, texto);
    await expect(page.locator('#captcha')).toBeVisible();
    perguntas.push(await page.locator('#captcha .alv-card__cabecalho').textContent());
    await responder(page);
    await esperarCriado(page);
    if (texto === 'uma melancia') {
      await expect(page.locator('#criar-outro')).toHaveText(pt.criarOutro);
      await page.locator('#criar-outro').click();
      await expect(page.locator('#desejo')).toBeFocused();
      await expect(page.locator('#desejo')).toHaveValue('');
    }
  }
  expect(perguntas[0]).not.toBe(perguntas[1]);
  await expect(page.locator('#status-sessao')).toHaveText(`${pt.emOrbita} · foguete +1`);
  const ids = Object.fromEntries(servidor.vivos().map((o) => [o.rotulos.pt, o.id]));
  expect((await cookies(context)).sp_objeto).toBe(`${ids.foguete}.${ids.melancia}`);

  await recarregar(page);
  await expect(page.locator('#orbita-nome')).toHaveText(`${pt.orbita.acompanhando} · foguete · ${pt.seuObjeto}`);
  await page.locator('#orbita-proximo').click();
  await expect(page.locator('#orbita-nome'), 'o outro também é dela').toHaveText(`${pt.orbita.acompanhando} · melancia · ${pt.seuObjeto}`);
});

test.describe('limite de objetos por pessoa', () => {
  test.use({ env: { OBJETOS_POR_PESSOA: '1' } });
  test('quem já tem todos os seus em órbita é avisado, e não há outro botão para tentar', async ({ page, servidor }) => {
    await chegar(page);
    await desejar(page, 'uma melancia');
    await responder(page);
    await esperarCriado(page);
    await page.locator('#criar-outro').click();
    await desejar(page, 'um foguete');
    await expect(mensagem(page)).toHaveText(pt.propaganda.limite_objetos);
    await expect(page.locator('#criar-outro')).toBeHidden();
    await expect(page.locator('#captcha')).toBeHidden();
    expect(servidor.vivos()).toHaveLength(1);
  });
});

test('campo vazio avisa, e o aviso some ao digitar', async ({ page }) => {
  await chegar(page);
  const campo = page.locator('#desejo');
  await page.locator('#criar-botao').click();
  await expect(ajuda(page)).toHaveText(pt.erroVazio);
  await expect(campo).toBeFocused();
  await expect(campo).toHaveAttribute('aria-invalid', 'true');
  await campo.fill('x');
  await expect(ajuda(page)).toHaveText(pt.campoAjuda);
  await expect(campo).toHaveAttribute('aria-invalid', 'false');
});

test('"agora não" mostra a propaganda, e recarregar traz o campo de volta', async ({ page }) => {
  await chegar(page);
  await page.locator('#dispensar').click();
  await expect(mensagem(page)).toHaveText(pt.propaganda.dismiss);
  await recarregar(page);
  await expect(page.locator('#criar')).toBeVisible();
});

test.describe('limite por visitante', () => {
  test.use({ env: { CRIACOES_POR_HORA: '1' } });
  test('recusa a criação seguinte, mas o que já existe continua valendo', async ({ page, visitante, servidor }) => {
    await servidor.criar('uma melancia', '127.0.0.1');
    await chegar(page);
    await desejar(page, 'um foguete');
    await expect(mensagem(page)).toHaveText(pt.propaganda.limite_ip);

    const outra = await visitante();
    await chegar(outra);
    await desejar(outra, 'melancia');
    await expect(mensagem(outra)).toHaveText(pt.propaganda.cache);
  });
});

test.describe('teto do dia', () => {
  test.use({ env: { TETO_DIARIO_USD: '0' }, provedor: async ({}, use) => { await use(provedorFalso()); } });
  test('avisa que acabou por hoje e não chama o LLM', async ({ page, servidor }) => {
    await chegar(page);
    await desejar(page, 'um foguete');
    await expect(mensagem(page)).toHaveText(pt.propaganda.teto_diario);
    expect(servidor.provedor.chamadas.normalizar).toEqual([]);
  });
});

test('sem rede, o texto fica no campo e dá para tentar de novo', async ({ page, context }) => {
  await chegar(page);
  const campo = page.locator('#desejo');
  await context.setOffline(true);
  await desejar(page, 'uma melancia');
  await expect(ajuda(page)).toHaveText(pt.erroFalha);
  await expect(campo).toHaveValue('uma melancia');
  await expect(campo).toBeFocused();
  await expect(page.locator('#criar-botao')).toHaveText(pt.criar);

  await context.setOffline(false);
  await campo.press('Enter');
  await responder(page);
  await esperarCriado(page);
});

test.describe('o LLM falha ao desenhar', () => {
  const falhaNaPrimeira = (_conceito, n) => { if (n === 1) throw new ErroLLM('HTTP 500', { status: 500 }); return CAIXA; };
  test.use({ provedor: async ({}, use) => { await use(provedorFalso({ gerar: falhaNaPrimeira })); } });
  test('o CAPTCHA fecha, o campo avisa e a segunda tentativa funciona', async ({ page }) => {
    await chegar(page);
    await desejar(page, 'farol');
    await responder(page);
    await expect(ajuda(page)).toHaveText(pt.erroFalha);
    await expect(page.locator('#captcha')).toBeHidden();
    await expect(page.locator('#desejo')).toHaveValue('farol');
    await expect(page.locator('#desejo')).toBeFocused();

    await page.locator('#criar-botao').click();
    await responder(page);
    await esperarCriado(page);
  });
});

test('Escape fecha o CAPTCHA, e o objeto nasce mesmo assim', async ({ page, servidor }) => {
  await chegar(page);
  await desejar(page, 'uma melancia');
  await expect(page.locator('#captcha')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#captcha')).toBeHidden();
  await esperarCriado(page);
  expect(servidor.vivos()).toHaveLength(1);
});

test('depois de 7 dias o objeto sai de órbita: o campo volta, o cookie some e dá para trazê-lo de volta', async ({ page, context, servidor }) => {
  await chegar(page);
  await desejar(page, 'uma melancia');
  await responder(page);
  await esperarCriado(page);

  servidor.relogio.t += 8 * DIA;
  await recarregar(page);
  await expect(page.locator('#status-sessao')).toHaveText(`${pt.trazerDeVolta} · melancia`);
  await expect(page.locator('#criar')).toBeVisible();
  expect(await cookies(context)).not.toHaveProperty('sp_objeto');
});
