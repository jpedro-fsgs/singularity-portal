// Cria a senha do painel (/admin), com o servidor no ar: npm run senha
// Rodar de novo troca a senha e fecha as sessões abertas. É também o que fazer quando ela se perde.
// No Docker: docker compose exec portal node server/senha.js
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirBanco } from './banco.js';
import { lerConfig } from './config.js';
import { criarAcesso } from './painel/acesso.js';

const banco = abrirBanco(resolve(fileURLToPath(import.meta.url), '../..', lerConfig().banco));
const acesso = criarAcesso({ banco }), trocou = acesso.temSenha();
console.log(`Senha do painel (/admin). Ela aparece só esta vez: guarde no gerenciador de senhas.\n\n  ${acesso.trocarSenha()}\n`);
if (trocou) console.log('A senha anterior deixou de valer, e quem estava no painel precisa entrar de novo.');
banco.fechar();
