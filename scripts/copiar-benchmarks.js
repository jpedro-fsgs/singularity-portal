// Copia os benchmarks do detect-gpu para public/benchmarks, para o site servir os próprios (sem CDN).
import { cpSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const origem = resolve(raiz, 'node_modules/detect-gpu/dist/benchmarks');
const destino = resolve(raiz, 'public/benchmarks');
mkdirSync(destino, { recursive: true });
cpSync(origem, destino, { recursive: true });
console.log('benchmarks do detect-gpu copiados para public/benchmarks');
