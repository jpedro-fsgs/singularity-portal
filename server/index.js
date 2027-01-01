// Sobe o servidor: node server/index.js (ver package.json e .env.example)
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarApp } from './app.js';
import { abrirBanco } from './banco.js';
import { ErroDeConfig, lerConfig } from './config.js';
import { criarCopias } from './copias.js';
import { criarDesejos } from './desejos.js';
import { criarLimites } from './limites.js';
import { criarAtual } from './llm/atual.js';
import { criarPainel } from './painel/index.js';
import { criarVigia } from './vigia.js';
import { criarVisitantes } from './visitantes.js';

let config;
try { config = lerConfig(); } catch (e) {
  if (!(e instanceof ErroDeConfig)) throw e;
  console.error(`Configuração: ${e.message}`);
  process.exit(1);
}

const raiz = resolve(fileURLToPath(import.meta.url), '../..');
const caminho = resolve(raiz, config.banco);
const banco = abrirBanco(caminho);
const limites = criarLimites({ banco, limites: config.limites });

const repasse = {}; // o log só existe depois do Fastify
const log = Object.fromEntries(['info', 'warn', 'error'].map((nivel) => [nivel, (...a) => repasse.log?.[nivel](...a)]));
const llm = criarAtual({ config, banco, log }), { provedor } = llm;
const desejos = criarDesejos({ config, banco, limites, provedor, log });
const visitantes = criarVisitantes({ banco, limites, desejos, maximo: config.limites.objetosPorPessoa });
const copias = criarCopias({ banco, caminho });
const vigia = criarVigia({ desejos, limites, visitantes, provedor, copias, provar: config.producao, log });
const painel = criarPainel({ config, banco, limites, desejos, visitantes, vigia, copias, llm, log });
const pecas = { config, llm, desejos, visitantes, vigia, painel, dist: resolve(raiz, 'dist'), logger: { level: config.nivelLog } };
const app = await criarApp(pecas), doDono = await criarApp({ ...pecas, comPainel: true }); // o site, para todos, e o painel, que não pode ficar público
repasse.log = app.log;

if (config.aviso && llm.origem() !== 'painel') app.log.warn(config.aviso);
app.log.info({ llm: provedor().nome, escolhidoEm: llm.origem(), banco: config.banco, tetoDiarioUsd: config.limites.tetoDiarioUsd, gastoHojeUsd: Number(limites.gastoHoje().toFixed(4)) }, 'singularity portal');

const rondas = setInterval(vigia.ronda, 15 * 60 * 1000);
rondas.unref();

let saindo = false;
for (const sinal of ['SIGTERM', 'SIGINT']) {
  process.on(sinal, async () => {
    if (saindo) return;
    saindo = true;
    clearInterval(rondas);
    await Promise.all([app.close(), doDono.close()]);
    await desejos.pendentes(); // geração já paga termina e vai para o cache
    banco.fechar();
    process.exit(0);
  });
}

await app.listen({ port: config.porta, host: config.endereco });
try { await doDono.listen({ port: config.painel.porta, host: config.painel.endereco }); } catch (e) { // porta ocupada, ou um endereço que esta máquina não tem: o site não cai por isso
  app.log.error({ erro: e.message }, 'o painel não abriu: confira PAINEL_PORTA e PAINEL_ENDERECO e reinicie');
}
vigia.ronda();
