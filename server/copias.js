// Cópia diária do banco, com o servidor no ar, em dados/copias/. O README diz como levar para fora e restaurar.
// Vão os objetos, os bloqueios e os gastos. Nada sobre visitantes: nem os HMACs, nem a chave deles (o servidor cria outra).
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const GUARDAR = 7;

/** @param {{ banco: object, caminho: string, agora?: () => number }} o caminho: o arquivo do banco no ar */
export function criarCopias({ banco, caminho, agora = Date.now }) {
  const pasta = join(dirname(caminho), 'copias'), nome = basename(caminho, '.db');
  const doDia = () => join(pasta, `${nome}-${new Date(agora()).toISOString().slice(0, 10)}.db`);
  const guardadas = () => readdirSync(pasta).filter((f) => f.startsWith(nome) && /^-\d{4}-\d\d-\d\d\.db$/.test(f.slice(nome.length))).sort();

  return {
    emDia: () => existsSync(doDia()),

    /** Faz a cópia de hoje, confere e só então apaga as que passam de 7. Devolve o arquivo. */
    copiar() {
      const nova = join(pasta, `${nome}.nova`), pronta = doDia();
      mkdirSync(pasta, { recursive: true });
      rmSync(nova, { force: true }); // o que sobrou de uma cópia interrompida
      try {
        banco.copiarPara(nova);
        const copia = new DatabaseSync(nova);
        try {
          // secure_delete: o que sai é zerado no arquivo, não só marcado como livre
          copia.exec("PRAGMA secure_delete = ON; DELETE FROM memoria; DELETE FROM eventos_ip; DELETE FROM ajustes WHERE nome = 'segredo';");
          const { integrity_check: estado } = copia.prepare('PRAGMA integrity_check').get();
          if (estado !== 'ok') throw new Error(`a cópia saiu com defeito: ${estado}`);
        } finally { copia.close(); }
        renameSync(nova, pronta);
      } finally { rmSync(nova, { force: true }); }
      for (const antiga of guardadas().slice(0, -GUARDAR)) rmSync(join(pasta, antiga));
      return pronta;
    },
  };
}
