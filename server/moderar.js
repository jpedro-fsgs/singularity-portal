// Moderação pelo terminal, com o servidor no ar:
//   npm run moderar                        lista os conceitos guardados
//   npm run moderar -- bloquear "conceito"  tira de órbita e recusa daqui em diante
//   npm run moderar -- liberar "conceito"   desfaz o bloqueio
//   npm run moderar -- apagar "conceito"    apaga o modelo; quem pedir de novo recebe outro
// No Docker: docker compose exec portal node server/moderar.js
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirBanco } from './banco.js';
import { lerConfig } from './config.js';
import { limparConceito } from './desejos.js';

const [acao = 'listar', ...resto] = process.argv.slice(2);
const conceito = limparConceito(resto.join(' '));
const banco = abrirBanco(resolve(fileURLToPath(import.meta.url), '../..', lerConfig().banco));
const naoAchei = () => { console.error(`"${conceito}" não está na lista. O conceito é o nome em inglês que aparece em "listar".`); process.exitCode = 1; };

const acoes = {
  listar() {
    const modelos = banco.listarModelos();
    if (modelos.length) console.table(Object.fromEntries(modelos.map((m) => [m.conceito, { 'em português': m.rotulos.pt ?? '', partes: m.partes, situação: m.bloqueado ? 'bloqueado' : m.emOrbita ? 'em órbita' : 'guardado', 'criado em': new Date(m.criadoEm).toISOString().slice(0, 16).replace('T', ' ') }])));
    console.log(`${modelos.length} conceito${modelos.length === 1 ? '' : 's'}, ${modelos.filter((m) => m.emOrbita).length} em órbita`);
  },
  bloquear() { banco.bloquear(conceito, Date.now()); console.log(`"${conceito}" bloqueado e fora de órbita`); },
  liberar() { if (banco.liberar(conceito)) console.log(`"${conceito}" liberado`); else naoAchei(); },
  apagar() { if (banco.apagar(conceito)) console.log(`"${conceito}" apagado`); else naoAchei(); },
};

if (!Object.hasOwn(acoes, acao) || (acao !== 'listar' && !conceito)) {
  console.error('uso: moderar [listar | bloquear <conceito> | liberar <conceito> | apagar <conceito>]');
  process.exitCode = 1;
} else acoes[acao]();
banco.fechar();
