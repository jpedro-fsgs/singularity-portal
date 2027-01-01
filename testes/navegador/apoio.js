// Peças dos testes de navegador. Cada teste ganha um servidor só dele: universo vazio, limites próprios,
// relógio que anda quando mandado e nenhuma chamada a um LLM. Assim a ordem dos testes não importa.
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { criarApp } from '../../server/app.js';
import { criarSimulado } from '../../server/llm/simulado.js';
import { CAIXA, HORA, montar, servicoFalso } from '../../server/testes/apoio.js';
import { CAPTCHAS } from '../../src/app/captchas.js';
import { textos } from '../../src/app/i18n.js';
import { paraElevacao } from '../../src/app/ponto.js';

export { expect };
export const pt = textos('pt');
/** Os CAPTCHAs que entram no sorteio num site em que o dono ainda não mexeu. */
export const LIGADOS = CAPTCHAS.filter((c) => c.ligado).map((c) => c.slug);
const dist = fileURLToPath(new URL('../../dist', import.meta.url));

/** Todo teste olha o sistema do mesmo lugar: o sorteio do ponto de vista (ver ponto.js) dá sempre de frente, um pouco de cima. */
const SORTE = [0, Math.round(paraElevacao(Math.atan2(2.6, 14)) * 2 ** 32)];
const mesmoPonto = (sorte) => {
  const original = crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues = (v) => { if (!(v instanceof Uint32Array && v.length === 2)) return original(v); v.set(sorte); return v; };
};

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
  pontoFixo: [true, { option: true }],      // false: o lugar de onde se vê o sistema é sorteado, como no site de verdade
  movimento: ['pausado', { option: true }], // parada, a cena quase não ocupa o processador
  env: [{}, { option: true }],              // variáveis do servidor, como no .env
  comPainel: [false, { option: true }],     // o servidor da porta do dono, em vez do público
  provedor: async ({}, use) => { await use(criarSimulado()); },
  servico: async ({}, use) => { await use(servicoFalso()); }, // quem responde quando o painel escolhe um LLM

  servidor: async ({ env, provedor, servico, comPainel }, use) => {
    if (!existsSync(dist)) throw new Error('Falta montar o site: npm run build');
    const s = montar({ env, provedor, deps: { fetch: servico.fetch } });
    const app = await criarApp({ ...s, dist, comPainel });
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
  visitante: async ({ browser, modo, motivo, tema, movimento, pontoFixo, erros }, use) => {
    const abertos = [];
    await use(async (opcoes = {}) => {
      const c = await browser.newContext(opcoes);
      abertos.push(c);
      await preparar(c, { modo, motivo, tema, movimento, pontoFixo }, erros);
      return c.newPage();
    });
    for (const c of abertos) {
      c.removeAllListeners('console'); // ao fechar, o Playwright tira uma foto, e no WebKit o estilo que ele injeta para isso viola a CSP
      await c.close();
    }
  },
  context: async ({ context, modo, motivo, tema, movimento, pontoFixo, erros }, use, teste) => {
    await preparar(context, { modo, motivo, tema, movimento, pontoFixo }, erros);
    await use(context);
    if (teste.status === 'passed') expect(erros, 'console limpo').toEqual([]); // se já falhou, o motivo é outro
  },
});

/** Quem sai da página larga pedidos pela metade. O Firefox reclama da fonte no console, e o WebKit, da API, como erro da página. */
const interrompido = (texto) => /download failed .*status=2152398850|\/api\/\S+ due to access control checks/.test(texto);

async function preparar(context, guardado, erros) {
  await context.addInitScript(lembrancas, guardado);
  if (guardado.pontoFixo) await context.addInitScript(mesmoPonto, SORTE);
  context.on('weberror', (e) => { if (!interrompido(e.error().message)) erros.push(e.error().message); });
  context.on('console', (m) => {
    const daApi = /\/api\//.test(m.location().url); // 502 e falta de rede são casos testados, não defeitos
    if ((m.type() === 'error' && !daApi && !interrompido(m.text())) || /content.security.policy/i.test(m.text())) erros.push(m.text());
  });
}

const REGRAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
/**
 * O axe desiste de medir o contraste do texto que esteja num degradê (as linhas da Borda são), num diálogo por cima da página ou meio coberto, pelo que
 * fica preso no pé da tela ou pela beira de uma lista que rola. Nada disso muda as cores. Para medir, as linhas somem, tudo se estica e o diálogo fica só.
 */
const PARA_MEDIR = `
  .alv-borda { background-image: none !important; }
  .barra, .publicacao { position: static !important; flex-wrap: wrap; height: auto !important; }
  .detalhe, .partes, .modelos__lista { max-height: none !important; }
  body:has(dialog:modal) { visibility: hidden !important; }
  dialog:modal { visibility: visible !important; }`;
const comEstilo = (page, css) => page.evaluate((css) => { const folha = new CSSStyleSheet(); folha.replaceSync(css); document.adoptedStyleSheets = [folha]; }, css);

/** As regras automáticas de acessibilidade (axe). `onde` aparece na mensagem de erro. */
export async function semViolacoes(page, onde) {
  // "region" é boa prática, não WCAG: a cena é o fundo da página e fica fora do <main>
  const tudo = await new AxeBuilder({ page }).withTags(REGRAS).disableRules(['region', 'color-contrast']).analyze();
  await comEstilo(page, PARA_MEDIR);
  const cores = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
  await comEstilo(page, '');
  const semMedida = cores.incomplete.flatMap(({ nodes }) => nodes).filter(({ any: [{ data }] }) => !['nonBmp', 'shortTextContent'].includes(data.messageKey)); // seta e letra sozinha, como as da palavra torta, ele nunca mede
  expect([
    ...[...tudo.violations, ...cores.violations].map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
    ...semMedida.map(({ target, any: [{ data }] }) => `contraste sem medida (${data.messageKey}): ${target.join(' ')}`),
  ], onde).toEqual([]);
}

/**
 * Dá a volta na página com o Tab e fotografa cada controle com o foco e sem ele. Devolve quantos controles há e quais não mudaram.
 * `umDeCada`: numa tela cheia de campos iguais, basta fotografar um de cada tipo.
 */
export async function percorrerFoco(page, { umDeCada = false } = {}) {
  const semFoco = [], tipos = new Set();
  let paradas = 0;
  await page.mouse.move(0, 0); // o que está debaixo do mouse já muda de aparência, com o foco ou sem ele
  for (;;) {
    await page.keyboard.press('Tab');
    const alvo = await page.evaluate(() => {
      const e = document.activeElement, volta = (window.__volta ??= new Set());
      if (e === document.body) return {}; // a passagem pela janela do navegador
      if (volta.has(e)) { delete window.__volta; return null; }
      volta.add(e);
      return { nome: e.id || e.textContent.trim(), tipo: [e.tagName, e.type, e.className, e.getAttribute('aria-current')].join(' ') };
    });
    if (!alvo) break;
    if (!alvo.tipo) continue;
    paradas++;
    if (umDeCada && tipos.has(alvo.tipo)) continue;
    tipos.add(alvo.tipo);
    const clip = await page.evaluate(() => {
      const e = document.activeElement;
      e.style.caretColor = 'transparent'; // o cursor de texto piscando não conta como foco à mostra
      if (e.matches('input, textarea')) e.style.forcedColorAdjust = 'none'; // no alto contraste, a cor dele só vale assim
      e.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = (e.closest('.alv-borda:not(article)') ?? e).getBoundingClientRect(); // a moldura mostra o foco do que envolve
      return { x: Math.max(0, r.left - 6), y: Math.max(0, r.top - 6), width: r.width + 12, height: r.height + 12 };
    });
    const com = await page.screenshot({ clip, animations: 'disabled' });
    await page.evaluate(() => { window.__foco = document.activeElement; window.__foco.blur(); });
    const sem = await page.screenshot({ clip, animations: 'disabled' });
    if (com.equals(sem)) semFoco.push(alvo.nome);
    await page.evaluate(() => window.__foco.focus({ focusVisible: true, preventScroll: true }));
  }
  return { paradas, semFoco };
}

/** No alto contraste, cada moldura que está à vista tem uma linha nos 4 lados. */
export async function comBorda(page, seletor, quantas) {
  const molduras = await page.locator(seletor).filter({ visible: true }).all();
  expect(molduras).toHaveLength(quantas);
  for (const m of molduras) expect(await ladosComLinha(page, await m.screenshot({ animations: 'disabled' })), await m.innerText()).toBe(4);
}
/** Em quantos dos 4 lados da foto corre uma linha que se destaca do que há dentro. */
const ladosComLinha = (page, foto) => page.evaluate(async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  const { width: w, height: h } = img, tela = new OffscreenCanvas(w, h).getContext('2d');
  tela.drawImage(img, 0, 0);
  const { data } = tela.getImageData(0, 0, w, h);
  const difere = (x, y, x2, y2) => [0, 1, 2].some((c) => Math.abs(data[(y * w + x) * 4 + c] - data[(y2 * w + x2) * 4 + c]) > 127);
  const dentro = 5; // depois da borda mais grossa, que tem 3 px, e antes do texto
  const linha = (n, em) => [0, 1, 2].some((d) => Array.from({ length: n - 2 * dentro }, (_, i) => em(i + dentro, d)).filter(Boolean).length > (n - 2 * dentro) * 0.9); // sem os cantos
  return [
    linha(w, (i, d) => difere(i, d, i, dentro)), linha(w, (i, d) => difere(i, h - 1 - d, i, h - 1 - dentro)),
    linha(h, (i, d) => difere(d, i, dentro, i)), linha(h, (i, d) => difere(w - 1 - d, i, w - 1 - dentro, i)),
  ].filter(Boolean).length;
}, `data:image/png;base64,${foto.toString('base64')}`);

// ── quem volta ───────────────────────────────────────────────────────────
/** O cookie de alguém que já veio ao site: a próxima vez que abrir a página será a visita de número `visitas`. `conceito`: o último objeto que criou. */
export function quemJaVeio({ banco, limites, relogio }, visitas, { codigo = 'alguem', conceito } = {}) {
  const id = limites.anonimo(codigo), antes = relogio.t - HORA;
  banco.chegar(id, antes);
  for (let i = 2; i < visitas; i++) banco.visitar(id, { agora: antes, saiuAte: antes });
  if (conceito) banco.criou(id, [conceito]);
  return { name: 'sp_visita', value: codigo, domain: '127.0.0.1', path: '/api' };
}
/** O que o site guardou no navegador: { nome: valor }. */
export const cookies = async (context) => Object.fromEntries((await context.cookies()).map((c) => [c.name, c.value]));

// ── gestos ───────────────────────────────────────────────────────────────
/**
 * No Firefox, o Playwright perde de 1 a 7 navegações em cada 100: a página fica pronta na tela e o aviso não chega.
 * Pedir de novo resolve. Nos outros motores a segunda tentativa nunca acontece.
 */
const insistir = (navegar, antes = () => {}) => navegar({ timeout: 10_000 }).catch(async () => { await antes(); return navegar(); });
/** Entre as tentativas, uma página em branco: com "#" no endereço, o navegador acharia que já está nele e não carregaria nada. */
export const abrir = (page, caminho = '/') => insistir((o) => page.goto(caminho, o), () => page.goto('about:blank'));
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

/** O desenho continua no canvas depois de ir para a tela, e dá para lê-lo dali. Vale nos três navegadores: no WebKit, a foto do Playwright injeta um estilo, e a CSP reclama. */
export const guardarDesenho = (page) => page.addInitScript(() => {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (tipo, opcoes) { return original.call(this, tipo, { ...opcoes, preserveDrawingBuffer: true }); };
});

/** Três objetos que já estavam em órbita. O id decide a órbita: estes ficam à vista em qualquer tamanho de tela. */
export const VIZINHOS = [
  ['corpo38', { pt: 'farol', en: 'lighthouse', es: 'faro', 'zh-Hans': '灯塔' }],
  ['corpo9', { pt: 'melancia', en: 'watermelon', es: 'sandía', 'zh-Hans': '西瓜' }],
  ['corpo3', { pt: 'relógio', en: 'clock', es: 'reloj', 'zh-Hans': '时钟' }],
].map(([id, rotulos], i) => ({ id, conceito: rotulos.en, rotulos, geometria: CAIXA, criadoEm: i }));
const ZERO = Date.UTC(2026, 0, 1); // o instante zero das órbitas (EPOCA, em cena.js)
/** O que o servidor responderia com estes objetos em órbita, na hora zero: o lugar de cada um só depende do id. */
export const universoCom = (objetos) => ({ json: objetos, headers: { 'sp-agora': String(ZERO) } });
/** Põe estes objetos em órbita, no lugar dos que o servidor tem. */
export const comVizinhos = (page, objetos = VIZINHOS) => page.route('**/api/universo', (r) => r.fulfill(universoCom(objetos)));

/** Passa o mouse pela tela toda, como quem procura, até o nome aparecer. Devolve onde parar o mouse, de preferência no meio do objeto, ou null se não dá para achar. */
export async function procurar(page, nome) {
  await acomodar(page);
  return page.evaluate((nome) => {
    const area = document.querySelector('#conteudo'), mira = document.querySelector('#mira'), sair = () => area.dispatchEvent(new PointerEvent('pointerleave'));
    const quemEstaEm = (x, y) => {
      sair(); // um nome à mostra cobriria o que está debaixo dele
      document.elementFromPoint(x, y)?.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse', bubbles: true }));
      return mira.hidden ? null : document.querySelector('#mira-nome').textContent;
    };
    for (let y = 4; y < innerHeight; y += 12) for (let x = 4; x < innerWidth; x += 12) {
      const quem = quemEstaEm(x, y);
      if (!quem || (nome && quem !== nome)) continue;
      const r = document.querySelector('#mira-moldura').getBoundingClientRect(), meio = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      const noMeio = quemEstaEm(meio.x, meio.y) === quem; // pode estar debaixo de um botão ou fora da tela
      sair();
      return noMeio ? meio : { x, y };
    }
    sair();
    return null;
  }, nome);
}
/** Leva o mouse até o objeto com esse nome e o deixa lá. */
export async function apontarPara(page, nome) {
  const lugar = await procurar(page, nome);
  expect(lugar, `"${nome}" à vista`).not.toBeNull();
  await page.mouse.move(lugar.x, lugar.y);
  await expect(page.locator('#mira-nome')).toHaveText(nome);
  return lugar;
}

/** Chega ao campo de uma vez: a página rola macio, e com a máquina cheia o clique apertava o botão e soltava fora dele. */
export async function desejar(page, texto) {
  await page.locator('#desejo').evaluate((e) => e.scrollIntoView({ behavior: 'instant', block: 'center' }));
  await page.locator('#desejo').fill(texto);
  await page.locator('#criar-botao').click();
}

/** Escolhe qual CAPTCHA sai no próximo sorteio, entre os que estão ligados. O mesmo nunca sai duas vezes seguidas na mesma página. */
export const sortear = (page, slug, ligados = LIGADOS) => page.evaluate((v) => { Math.random = () => v; }, (ligados.indexOf(slug) + 0.5) / ligados.length);

/** Responde o CAPTCHA aberto do jeito mais curto, qualquer que seja a pergunta. */
export async function responder(page) {
  const captcha = page.locator('#captcha');
  await expect(captcha).toBeVisible();
  const botao = captcha.locator('.captcha__agir, button[type=submit]');
  for (let vezes = Number(await botao.getAttribute('data-vezes') ?? 1); vezes; vezes--) await botao.click(); // o da linha de base repete a palavra
}

/** O LLM só termina a etapa ('normalizar' ou 'gerar') quando o teste chama `provedor.terminar()`. Com um prazo fixo, a espera acabaria antes de uma máquina lenta olhar. */
export const demorado = (etapa) => async ({}, use) => {
  const simulado = criarSimulado();
  let terminar;
  const demora = new Promise((f) => { terminar = f; });
  await use({ ...simulado, terminar, [etapa]: async (...pedido) => { await demora; return simulado[etapa](...pedido); } });
};

/** O objeto novo se apresenta numa tela só dele. Manda-o para a órbita e volta à página, sem esperar. */
export async function pularRitual(page) {
  const ritual = page.locator('#ritual');
  await expect(ritual).toBeVisible();
  await expect(async () => {
    await ritual.evaluate((d) => { if (d.open) d.querySelector('#ritual-seguir').click(); });
    await expect(ritual).toBeHidden({ timeout: 300 });
  }).toPass();
}

/** A criação terminou e a mensagem na tela é a de quem criou. `ritual: false`: o objeto já estava em órbita, ou a página só foi recarregada. */
export async function esperarCriado(page, { t = pt, ritual = true } = {}) {
  if (ritual) await pularRitual(page);
  const mensagem = page.locator('#propaganda-texto');
  await expect(mensagem).toBeVisible();
  expect([t.propaganda.criadoA, t.propaganda.criadoB]).toContain(await mensagem.textContent());
}
