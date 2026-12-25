// npm run test:navegador: o site montado (dist/) e o servidor de verdade, em três motores.
// Cada teste sobe o próprio servidor, sem LLM e com o banco em memória (ver testes/navegador/apoio.js).
import { defineConfig } from '@playwright/test';

const ci = !!process.env.CI;

/**
 * No GitHub, cada Firefox tem a própria tela: as duas são criadas em .github/workflows/ci.yml. Na mesma tela, a janela de um cobria a do outro, e o Firefox
 * trata a página coberta como fora de vista: desfaz o arraste no meio.
 */
const tela = ci ? { DISPLAY: `${process.env.DISPLAY}.${process.env.TEST_PARALLEL_INDEX}` } : {};

export default defineConfig({
  testDir: 'testes/navegador',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  workers: 2, // sem placa de vídeo, o processador desenha a cena: com mais testes juntos, um atrasa o outro
  timeout: 120_000, // com 2 processadores, que é o que o GitHub dá a repositório fechado, o teste mais demorado leva 46 s
  expect: { timeout: 10_000 },
  reporter: ci ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    locale: 'pt-BR',
    viewport: { width: 1280, height: 720 },
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },
  projects: [
    // WebGL por software, para o resultado ser o mesmo com ou sem placa de vídeo
    { name: 'chromium', use: { browserName: 'chromium', launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } } },
    // sem janela, o Firefox para Linux não tem WebGL: numa máquina sem monitor, rode com xvfb-run
    { name: 'firefox', use: { browserName: 'firefox', headless: false, launchOptions: { env: { ...process.env, ...tela }, firefoxUserPrefs: { 'webgl.force-enabled': true } } } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
});
