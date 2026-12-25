// npm run gravar-leve: grava o vídeo em loop da versão leve e a imagem de prévia de links (og:image).
// Só é preciso rodar de novo se o visual da cena mudar: o resultado fica em public/ e vai para o git.
// Pede ffmpeg (com libx264 e libwebp) e o Chromium do Playwright (npx playwright install chromium).
//   node scripts/gravar-leve.js                 tudo
//   node scripts/gravar-leve.js --amostra pasta só o quadro 0 de cada versão, em PNG
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const raiz = resolve(fileURLToPath(import.meta.url), '../..');
const { chromium } = createRequire(import.meta.url)('playwright');

const SEGUNDOS = 12, FPS = 30, QUADROS = SEGUNDOS * FPS;
// centro = onde a singularidade fica (src/app/leve.js conta com isso); texto = o canto em que o site escreve, à esquerda
// e abaixo desse ponto: ali os sólidos somem aos poucos. O vídeo usa object-fit: cover
const FORMATOS = {
  paisagem: { largura: 1280, altura: 720, centro: [0.7, 0.46], texto: { x: 0.7, y: 0.3 } },
  retrato: { largura: 720, altura: 1280, centro: [0.5, 0.31], texto: { x: 1.2, y: 0.35 } },
};
const versoes = ['noite', 'dia'].flatMap((tema) => Object.entries(FORMATOS).map(([formato, f]) => ({ nome: `${tema}-${formato}`, tema, ...f })));

function ffmpeg(...args) {
  const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['pipe', 'inherit', 'inherit'] });
  p.fim = once(p, 'exit').then(([codigo]) => { if (codigo) throw new Error(`ffmpeg saiu com ${codigo}`); });
  return p;
}
const png = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
const COR = ['-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];

const amostra = process.argv.includes('--amostra') ? process.argv[process.argv.indexOf('--amostra') + 1] : null;
const saida = amostra || join(raiz, 'public/leve'), temporaria = mkdtempSync(join(tmpdir(), 'leve-'));
mkdirSync(saida, { recursive: true });

const vite = await createServer({ configFile: false, root: raiz, logLevel: 'error', server: { port: 0, hmr: false, watch: null } });
await vite.listen();
const pagina = `${vite.resolvedUrls.local[0]}scripts/leve/index.html`;
const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function abrir(versao) {
  const p = await navegador.newPage({ viewport: { width: versao.largura, height: versao.altura } });
  p.on('pageerror', (e) => { throw e; });
  await p.goto(pagina);
  await p.waitForFunction(() => window.gravacao);
  await p.evaluate((v) => window.gravacao.montar(v), versao);
  return p;
}

async function gravar(versao) {
  const p = await abrir(versao), quadro = async (f) => png(await p.evaluate((x) => window.gravacao.quadro(x), f));
  const primeiro = join(temporaria, `${versao.nome}.png`);
  writeFileSync(primeiro, await quadro(0));
  if (amostra) { writeFileSync(join(saida, `${versao.nome}.png`), await quadro(0)); return; }

  const bruto = join(temporaria, `${versao.nome}.mkv`);
  const e = ffmpeg('-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-c:v', 'libx264rgb', '-qp', '0', '-preset', 'ultrafast', bruto);
  for (let i = 0; i < QUADROS; i++) if (!e.stdin.write(await quadro(i / QUADROS))) await once(e.stdin, 'drain');
  e.stdin.end(); await e.fim; await p.close();

  const arquivo = (ext) => join(saida, `${versao.nome}.${ext}`);
  await Promise.all([
    ffmpeg('-i', bruto, ...COR, '-c:v', 'libx264', '-preset', 'slower', '-profile:v', 'high', '-crf', '30', '-movflags', '+faststart', arquivo('mp4')).fim,
    ffmpeg('-i', primeiro, '-c:v', 'libwebp', '-quality', '82', arquivo('webp')).fim,
  ]);
  console.log('gravado', versao.nome);
}

async function previa() {
  const p = await abrir({ tema: 'noite', largura: 1200, altura: 630, centro: [0.76, 0.48], texto: { x: 0.52, y: -1 } });
  await p.evaluate(() => { document.body.classList.add('com-cartao'); window.gravacao.desenhar(0.04); });
  await p.waitForFunction(() => document.querySelector('.cartao img').complete);
  const destino = amostra ? join(saida, 'previa.jpg') : join(raiz, 'public/og/singularity-portal.jpg');
  await p.screenshot({ path: destino, type: 'jpeg', quality: 90 });
  await p.close();
}

try { await Promise.all([...versoes.map(gravar), previa()]); }
finally { await navegador.close(); await vite.close(); rmSync(temporaria, { recursive: true, force: true }); }
