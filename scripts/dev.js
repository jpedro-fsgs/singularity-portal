// npm run dev: a API (reinicia ao salvar) e o Vite, juntos. O Vite repassa /api para a API.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const node = process.execPath;
const filhos = [
  spawn(node, ['--env-file-if-exists=.env', '--disable-warning=ExperimentalWarning', '--watch-path=server', '--watch-path=src/app/geometria.js', 'server/index.js'],
    { stdio: 'inherit', env: { ENDERECO: '127.0.0.1', ...process.env } }),
  spawn(node, [resolve('node_modules/vite/bin/vite.js'), ...process.argv.slice(2)], { stdio: 'inherit' }),
];
const encerrar = () => filhos.forEach((f) => f.kill('SIGTERM'));
for (const sinal of ['SIGINT', 'SIGTERM']) process.on(sinal, encerrar);
for (const f of filhos) f.on('exit', (codigo) => { encerrar(); process.exitCode ||= codigo ?? 0; });
