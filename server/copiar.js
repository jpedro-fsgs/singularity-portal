// Cópia do banco na hora, com o servidor no ar: npm run copiar. A diária é automática (server/vigia.js).
// No Docker: docker compose exec portal node server/copiar.js
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirBanco } from './banco.js';
import { lerConfig } from './config.js';
import { criarCopias } from './copias.js';

const caminho = resolve(fileURLToPath(import.meta.url), '../..', lerConfig().banco);
const banco = abrirBanco(caminho);
const copia = criarCopias({ banco, caminho }).copiar();
const n = banco.listarModelos().length;
console.log(`copiado e conferido: ${relative(process.cwd(), copia)} (${n} conceito${n === 1 ? '' : 's'})`);
banco.fechar();
