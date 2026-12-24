// Peças dos testes de navegador. Cada teste ganha um servidor só dele: universo vazio, limites próprios,
// relógio que anda quando mandado e nenhuma chamada a um LLM. Assim a ordem dos testes não importa.
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { criarApp } from '../../server/app.js';
import { criarSimulado } from '../../server/llm/simulado.js';
import { montar } from '../../server/testes/apoio.js';
import { TIPOS_CAPTCHA, textos } from '../../src/app/i18n.js';

export { expect };
export const pt = textos('pt');
const dist = fileURLToPath(new URL('../../dist', import.meta.url));

/** O que o navegador já teria guardado de uma visita anterior. Só preenche o que falta: recarregar não desfaz nada. */
const lembrancas = ({ modo, motivo, tema, movimento }) => {
  if (location.protocol !== 'http:') return; // a página em branco de antes do site não tem localStorage
  const guardar = (chave, valor) => { if (valor && localStorage.getItem(chave) === null) localStorage.setItem(chave, valor); };
  guardar('sp:capacidade', modo && JSON.stringify({ versao: 1, modo, motivo, em: 1 }));
  guardar('sp:tema', tema);
  guardar('sp:movimento', movimento);
};

export const test = base.extend({
  // o que cada teste pode trocar com test.use({ … })
  modo: ['completa', { option: true }],     // 'completa', 'leve' ou null: o teste de capacidade decide
  motivo: ['forcado', { option: true }],    // por que ficou nesse modo: 'forcado' vence tudo (ver src/app/capacidade.js)
  tema: ['noite', { option: true }],
  movimento: ['pausado', { option: true }], // parada, a cena quase não ocupa o processador
  env: [{}, { option: true }],              // variáveis do servidor, como no .env
  provedor: async ({}, use) => { await use(criarSimulado()); },

  servidor: async ({ env, provedor }, use) => {
    if (!existsSync(dist)) throw new Error('Falta montar o site: npm run build');
    const s = montar({ env, provedor });
    const app = await criarApp({ ...s, dist });
    const recebidos = []; // os endereços pedidos. No navegador não serve: o WebKit anuncia vídeos que nunca chega a baixar
    app.server.on('request', (req) => recebidos.push(req.url));
    await use({ ...s, recebidos, url: await app.listen({ port: 0, host: '127.0.0.1' }) });
    provedor.terminar?.(); // se o teste parou no meio de uma espera, a geração presa não deixaria o servidor fechar
    await app.close();
    await s.desejos.pendentes();
    s.banco.fechar();
  },
  baseURL: async ({ servidor }, use) => { await use(servidor.url); },

  /** Erros de JavaScript, violações da CSP e arquivos que faltaram. No fim do teste, precisa estar vazio. */
  erros: async ({}, use) => { await use([]); },
  /** Outro visitante, com outro navegador e o mesmo servidor. */
  visitante: async ({ browser, modo, motivo, tema, movimento, erros }, use) => {
    const abertos = [];
    await use(async (opcoes = {}) => {
      const c = await browser.newContext(opcoes);
      abertos.push(c);
      await preparar(c, { modo, motivo, tema, movimento }, erros);
      return c.newPage();
    });
    for (const c of abertos) {
      c.removeAllListeners('console'); // ao fechar, o Playwright tira uma foto, e no WebKit o estilo que ele injeta para isso viola a CSP
      await c.close();
    }
  },
  context: async ({ context, modo, motivo, tema, movimento, erros }, use, teste) => {
    await preparar(context, { modo, motivo, tema, movimento }, erros);
    await use(context);
    if (teste.status === 'passed') expect(erros, 'console limpo').toEqual([]); // se já falhou, o motivo é outro
  },
});

async function preparar(context, guardado, erros) {
  await context.addInitScript(lembrancas, guardado);
  context.on('weberror', (e) => erros.push(e.error().message));
  context.on('console', (m) => {
    const daApi = /\/api\//.test(m.location().url); // 502 e falta de rede são casos testados, não defeitos
    if ((m.type() === 'error' && !daApi) || /content.security.policy/i.test(m.text())) erros.push(m.text());
  });
}

const REGRAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
/** As regras automáticas de acessibilidade (axe). `onde` aparece na mensagem de erro. */
export async function semViolacoes(page, onde) {
  // "region" é boa prática, não WCAG: a cena é o fundo da página e fica fora do <main>
  const { violations } = await new AxeBuilder({ page }).withTags(REGRAS).disableRules(['region']).analyze();
  const resumo = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(resumo, onde).toEqual([]);
}

// ── gestos ───────────────────────────────────────────────────────────────
/**
 * No Firefox, o Playwright perde de 1 a 7 navegações em cada 100: a página fica pronta na tela e o aviso não chega.
 * Pedir de novo resolve. Nos outros motores a segunda tentativa nunca acontece.
 */
const insistir = (navegar) => navegar({ timeout: 10_000 }).catch(() => navegar());
export const abrir = (page, caminho = '/') => insistir((o) => page.goto(caminho, o));
export const recarregar = (page) => insistir((o) => page.reload(o));

/** Abre o site e espera a cena (ou o vídeo, na versão leve). */
export async function chegar(page, caminho) {
  await abrir(page, caminho);
  await page.locator('#cena canvas, .leve__video').waitFor();
}

/**
 * Espera a cena pausada parar de desenhar: a câmera chegou ao lugar, e o que passa atrás do texto já esmaeceu.
 * Um prazo fixo não serve: a cena anda por quadro, e uma máquina lenta faz poucos por segundo.
 */
export const acomodar = (page) => page.evaluate(() => new Promise((pronto) => {
  const gl = WebGL2RenderingContext.prototype, original = gl.clear; // o three.js limpa a tela no começo de cada desenho
  let quietos = 0;
  gl.clear = function (...a) { quietos = 0; original.apply(this, a); };
  requestAnimationFrame(function quadro() {
    if (++quietos < 10) return requestAnimationFrame(quadro);
    gl.clear = original;
    pronto();
  });
}));

/** Chega ao campo de uma vez: a página rola macio, e com a máquina cheia o clique apertava o botão e soltava fora dele. */
export async function desejar(page, texto) {
  await page.locator('#desejo').evaluate((e) => e.scrollIntoView({ behavior: 'instant', block: 'center' }));
  await page.locator('#desejo').fill(texto);
  await page.locator('#criar-botao').click();
}

/** Escolhe qual das 10 perguntas sai no próximo sorteio. */
export const sortear = (page, tipo) => page.evaluate((v) => { Math.random = () => v; }, (TIPOS_CAPTCHA.indexOf(tipo) + 0.5) / TIPOS_CAPTCHA.length);

/** Responde o CAPTCHA aberto do jeito mais curto, qualquer que seja a pergunta. */
export async function responder(page) {
  const captcha = page.locator('#captcha');
  await expect(captcha).toBeVisible();
  await captcha.locator('.captcha__bonde button, button[type=submit]').click();
}

/** O LLM só termina a etapa ('normalizar' ou 'gerar') quando o teste chama `provedor.terminar()`. Com um prazo fixo, a espera acabaria antes de uma máquina lenta olhar. */
export const demorado = (etapa) => async ({}, use) => {
  const simulado = criarSimulado();
  let terminar;
  const demora = new Promise((f) => { terminar = f; });
  await use({ ...simulado, terminar, [etapa]: async (...pedido) => { await demora; return simulado[etapa](...pedido); } });
};

/** A criação terminou e a mensagem na tela é a de quem criou. */
export async function esperarCriado(page, t = pt) {
  const mensagem = page.locator('#propaganda-texto');
  await expect(mensagem).toBeVisible();
  expect([t.propaganda.criadoA, t.propaganda.criadoB]).toContain(await mensagem.textContent());
}
