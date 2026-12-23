// Sobe o servidor: node server/index.js (ver package.json e .env.example)
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarApp } from './app.js';
import { abrirBanco } from './banco.js';
import { ErroDeConfig, lerConfig } from './config.js';
import { criarDesejos } from './desejos.js';
import { criarLimites } from './limites.js';
import { criarProvedor } from './llm/provedores.js';

let config;
try { config = lerConfig(); } catch (e) {
  if (!(e instanceof ErroDeConfig)) throw e;
  console.error(`Configuração: ${e.message}`);
  process.exit(1);
}

const raiz = resolve(fileURLToPath(import.meta.url), '../..');
const banco = abrirBanco(resolve(raiz, config.banco));
const limites = criarLimites({ banco, limites: config.limites });
const provedor = criarProvedor(config);

const repasse = {}; // o log só existe depois do Fastify
const desejos = criarDesejos({ config, banco, limites, provedor, log: { info: (...a) => repasse.log?.info(...a), warn: (...a) => repasse.log?.warn(...a) } });
const app = await criarApp({ config, desejos, dist: resolve(raiz, 'dist'), logger: { level: config.nivelLog } });
repasse.log = app.log;

if (config.aviso) app.log.warn(config.aviso);
app.log.info({ provedor: provedor.nome, banco: config.banco, tetoDiarioUsd: config.limites.tetoDiarioUsd, gastoHojeUsd: Number(limites.gastoHoje().toFixed(4)) }, 'singularity portal');

const faxina = setInterval(() => desejos.faxina(), 15 * 60 * 1000);
faxina.unref();

let saindo = false;
for (const sinal of ['SIGTERM', 'SIGINT']) {
  process.on(sinal, async () => {
    if (saindo) return;
    saindo = true;
    clearInterval(faxina);
    await app.close();
    await desejos.pendentes(); // geração já paga termina e vai para o cache
    banco.fechar();
    process.exit(0);
  });
}

await app.listen({ port: config.porta, host: config.endereco });
