// SQLite (node:sqlite): um arquivo só, síncrono, num processo só. Sem corrida entre consultas.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes } from 'node:crypto';

const MIGRACOES = [
  `CREATE TABLE modelos (            -- cache: a geometria de um conceito é gerada uma vez só
     id INTEGER PRIMARY KEY,
     conceito TEXT NOT NULL UNIQUE,  -- em inglês, no singular
     rotulos TEXT NOT NULL,          -- {"pt","en","es","zh-Hans"}
     geometria TEXT NOT NULL,        -- {"partes":[...]} já validada
     vetor BLOB,                     -- Float32Array de norma 1
     vetor_modelo TEXT,              -- vetores de modelos diferentes não se comparam
     origem TEXT NOT NULL,
     criado_em INTEGER NOT NULL
   ) STRICT;
   CREATE TABLE objetos (            -- o que está em órbita agora
     id TEXT PRIMARY KEY,
     modelo_id INTEGER NOT NULL REFERENCES modelos(id) ON DELETE CASCADE,
     criado_em INTEGER NOT NULL
   ) STRICT;
   CREATE INDEX objetos_por_data ON objetos(criado_em);
   CREATE TABLE memoria (            -- desejo já normalizado: repetir não custa nada
     chave TEXT PRIMARY KEY,         -- HMAC do texto, nunca o texto
     status TEXT NOT NULL,
     conceito TEXT,
     rotulos TEXT,
     criado_em INTEGER NOT NULL
   ) STRICT;
   CREATE TABLE eventos_ip (
     id INTEGER PRIMARY KEY,
     ip TEXT NOT NULL,               -- HMAC do endereço, nunca o endereço
     tipo TEXT NOT NULL,
     em INTEGER NOT NULL
   ) STRICT;
   CREATE INDEX eventos_por_ip ON eventos_ip(ip, tipo, em);
   CREATE TABLE gastos (dia TEXT PRIMARY KEY, usd REAL NOT NULL, chamadas INTEGER NOT NULL) STRICT;
   CREATE TABLE ajustes (nome TEXT PRIMARY KEY, valor TEXT NOT NULL) STRICT;`,
  // conceito bloqueado pelo dono do site (server/moderar.js): nunca entra em órbita
  'ALTER TABLE modelos ADD COLUMN bloqueado INTEGER NOT NULL DEFAULT 0;',
];

const paraVetor = (blob) => new Float32Array(blob.buffer.slice(blob.byteOffset, blob.byteOffset + blob.byteLength));
const paraBlob = (v) => new Uint8Array(v.buffer, v.byteOffset, v.byteLength);

export function abrirBanco(caminho) {
  if (caminho !== ':memory:') mkdirSync(dirname(caminho), { recursive: true });
  const db = new DatabaseSync(caminho);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');

  const emTransacao = (f) => {
    db.exec('BEGIN IMMEDIATE');
    try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
  };

  const versao = db.prepare('PRAGMA user_version').get().user_version;
  if (versao > MIGRACOES.length) throw new Error(`o banco ${caminho} é de uma versão mais nova do servidor`);
  MIGRACOES.slice(versao).forEach((sql, i) => emTransacao(() => { db.exec(sql); db.exec(`PRAGMA user_version = ${versao + i + 1}`); }));

  const q = {
    segredo: db.prepare("SELECT valor FROM ajustes WHERE nome = 'segredo'"),
    gravarSegredo: db.prepare("INSERT INTO ajustes (nome, valor) VALUES ('segredo', ?)"),
    modeloPorConceito: db.prepare('SELECT * FROM modelos WHERE conceito = ?'),
    vetores: db.prepare('SELECT id, conceito, vetor FROM modelos WHERE vetor IS NOT NULL AND vetor_modelo = ?'),
    inserirModelo: db.prepare(`INSERT INTO modelos (conceito, rotulos, geometria, vetor, vetor_modelo, origem, criado_em)
      VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *`),
    vivos: db.prepare(`SELECT o.id, o.criado_em, m.conceito, m.rotulos, m.geometria
      FROM objetos o JOIN modelos m ON m.id = o.modelo_id ORDER BY o.criado_em, o.rowid`),
    vivoDoModelo: db.prepare('SELECT id, criado_em FROM objetos WHERE modelo_id = ? ORDER BY criado_em DESC LIMIT 1'),
    inserirObjeto: db.prepare('INSERT INTO objetos (id, modelo_id, criado_em) VALUES (?, ?, ?)'),
    expirar: db.prepare('DELETE FROM objetos WHERE criado_em <= ?'),
    cortarFila: db.prepare('DELETE FROM objetos WHERE rowid IN (SELECT rowid FROM objetos ORDER BY criado_em DESC, rowid DESC LIMIT -1 OFFSET ?)'),
    lembrar: db.prepare('SELECT status, conceito, rotulos FROM memoria WHERE chave = ? AND criado_em > ?'),
    memorizar: db.prepare('INSERT OR REPLACE INTO memoria (chave, status, conceito, rotulos, criado_em) VALUES (?, ?, ?, ?, ?)'),
    esquecer: db.prepare('DELETE FROM memoria WHERE criado_em <= ?'),
    contarIp: db.prepare('SELECT COUNT(*) AS n FROM eventos_ip WHERE ip = ? AND tipo = ? AND em > ?'),
    registrarIp: db.prepare('INSERT INTO eventos_ip (ip, tipo, em) VALUES (?, ?, ?)'),
    desfazerIp: db.prepare('DELETE FROM eventos_ip WHERE id = ?'),
    limparIps: db.prepare('DELETE FROM eventos_ip WHERE em <= ?'),
    gasto: db.prepare('SELECT usd FROM gastos WHERE dia = ?'),
    somarGasto: db.prepare(`INSERT INTO gastos (dia, usd, chamadas) VALUES (?, ?, 1)
      ON CONFLICT(dia) DO UPDATE SET usd = usd + excluded.usd, chamadas = chamadas + 1`),
    versaoExterna: db.prepare('PRAGMA data_version'),
    listar: db.prepare(`SELECT m.conceito, m.rotulos, m.geometria, m.bloqueado, m.criado_em, COUNT(o.id) AS em_orbita
      FROM modelos m LEFT JOIN objetos o ON o.modelo_id = m.id GROUP BY m.id ORDER BY m.criado_em`),
    bloquear: db.prepare(`INSERT INTO modelos (conceito, rotulos, geometria, origem, criado_em, bloqueado) VALUES (?, '{}', '{"partes":[]}', 'moderação', ?, 1)
      ON CONFLICT(conceito) DO UPDATE SET bloqueado = 1`),
    tirarDeOrbita: db.prepare('DELETE FROM objetos WHERE modelo_id IN (SELECT id FROM modelos WHERE conceito = ?)'),
    liberar: db.prepare('UPDATE modelos SET bloqueado = 0 WHERE conceito = ? AND bloqueado = 1'),
    apagarVazio: db.prepare(`DELETE FROM modelos WHERE conceito = ? AND geometria = '{"partes":[]}'`),
    apagar: db.prepare('DELETE FROM modelos WHERE conceito = ?'),
  };

  const copia = db.prepare('VACUUM INTO ?');

  if (!q.segredo.get()) q.gravarSegredo.run(randomBytes(32).toString('hex'));

  const montarObjeto = (l) => ({ id: l.id, conceito: l.conceito, rotulos: JSON.parse(l.rotulos), geometria: JSON.parse(l.geometria), criadoEm: l.criado_em });
  const colocarEmOrbita = (modelo, { agora, vidaMs, maxObjetos }) => {
    const id = randomBytes(9).toString('base64url');
    q.inserirObjeto.run(id, modelo.id, agora);
    q.expirar.run(agora - vidaMs);
    q.cortarFila.run(maxObjetos); // FIFO: sai o mais antigo
    return montarObjeto({ ...modelo, id, criado_em: agora });
  };

  return {
    segredo: q.segredo.get().valor,

    // ── universo ──
    /** Objetos vivos, do mais antigo ao mais novo; apaga os vencidos. */
    universo({ agora, vidaMs }) {
      q.expirar.run(agora - vidaMs);
      return q.vivos.all().map(montarObjeto);
    },
    /** O objeto deste modelo que já está em órbita ou, se não houver, um novo com a geometria guardada. */
    trazerModelo(modelo, prazo) {
      return emTransacao(() => {
        q.expirar.run(prazo.agora - prazo.vidaMs);
        const vivo = q.vivoDoModelo.get(modelo.id);
        return vivo ? { objeto: montarObjeto({ ...modelo, ...vivo }), novo: false } : { objeto: colocarEmOrbita(modelo, prazo), novo: true };
      });
    },

    // ── modelos ──
    modeloPorConceito: (conceito) => q.modeloPorConceito.get(conceito) ?? null,
    /** O modelo mais parecido com o vetor, se passar da semelhança mínima. */
    modeloParecido(vetor, vetorModelo, minimo) {
      let melhor = null;
      for (const l of q.vetores.iterate(vetorModelo)) {
        const v = paraVetor(l.vetor);
        if (v.length !== vetor.length) continue;
        let cosseno = 0;
        for (let i = 0; i < v.length; i++) cosseno += v[i] * vetor[i];
        if (cosseno >= minimo && cosseno > (melhor?.cosseno ?? -1)) melhor = { conceito: l.conceito, cosseno };
      }
      return melhor && { modelo: q.modeloPorConceito.get(melhor.conceito), cosseno: melhor.cosseno };
    },
    salvarModelo({ conceito, rotulos, geometria, vetor, vetorModelo, origem }, prazo) {
      return emTransacao(() => {
        const modelo = q.inserirModelo.get(conceito, JSON.stringify(rotulos), JSON.stringify(geometria), vetor ? paraBlob(vetor) : null, vetor ? vetorModelo : null, origem, prazo.agora);
        return colocarEmOrbita(modelo, prazo);
      });
    },

    // ── memória de desejos ──
    lembrar(chave, desde) {
      const l = q.lembrar.get(chave, desde);
      return l ? { status: l.status, conceito: l.conceito, rotulos: l.rotulos && JSON.parse(l.rotulos) } : null;
    },
    memorizar: (chave, { status, conceito = null, rotulos = null }, agora) => { q.memorizar.run(chave, status, conceito, rotulos && JSON.stringify(rotulos), agora); },

    // ── limites ──
    contarIp: (ip, tipo, desde) => q.contarIp.get(ip, tipo, desde).n,
    registrarIp: (ip, tipo, agora) => Number(q.registrarIp.run(ip, tipo, agora).lastInsertRowid),
    desfazerIp: (id) => { q.desfazerIp.run(id); },
    gastoDoDia: (dia) => q.gasto.get(dia)?.usd ?? 0,
    somarGasto: (dia, usd) => { q.somarGasto.run(dia, usd); },

    // ── moderação ──
    /** Muda quando outro processo (server/moderar.js) altera o banco. */
    versaoExterna: () => q.versaoExterna.get().data_version,
    listarModelos: () => q.listar.all().map((l) => ({ conceito: l.conceito, rotulos: JSON.parse(l.rotulos), partes: JSON.parse(l.geometria).partes.length, bloqueado: !!l.bloqueado, emOrbita: l.em_orbita > 0, criadoEm: l.criado_em })),
    /** Tira de órbita e recusa daqui em diante, mesmo que o conceito ainda não exista. */
    bloquear: (conceito, agora) => emTransacao(() => { q.bloquear.run(conceito, agora); q.tirarDeOrbita.run(conceito); }),
    liberar: (conceito) => emTransacao(() => { const n = q.liberar.run(conceito).changes; q.apagarVazio.run(conceito); return n > 0; }),
    /** Apaga o modelo: quem pedir de novo recebe um recém-gerado. */
    apagar: (conceito) => q.apagar.run(conceito).changes > 0,

    faxina({ ipsAte, memoriaAte }) { q.limparIps.run(ipsAte); q.esquecer.run(memoriaAte); },
    /** Retrato completo num arquivo novo, com o servidor no ar (ver copias.js). */
    copiarPara: (destino) => { copia.run(destino); },
    fechar: () => db.close(),
  };
}
