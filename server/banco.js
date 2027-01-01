// SQLite (node:sqlite): um arquivo só, síncrono, num processo só. Sem corrida entre consultas.
import { DatabaseSync } from 'node:sqlite';
import { chmodSync, existsSync, mkdirSync } from 'node:fs';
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
  // o painel do dono (server/painel/)
  `ALTER TABLE objetos ADD COLUMN fixado INTEGER NOT NULL DEFAULT 0; -- fica em órbita sem prazo
   CREATE TABLE sessoes (            -- quem está dentro do painel
     id TEXT PRIMARY KEY,            -- resumo do cookie, nunca o cookie
     criada_em INTEGER NOT NULL
   ) STRICT;
   CREATE TABLE paginas (            -- cada publicação dos textos, projetos e contatos; a última está no ar
     versao INTEGER PRIMARY KEY,
     mudancas TEXT NOT NULL,         -- {"tagline.pt": "…"}: só o que difere do código
     criada_em INTEGER NOT NULL
   ) STRICT;`,
  // quem já veio ao site (server/visitantes.js)
  `CREATE TABLE visitantes (
     id TEXT PRIMARY KEY,            -- HMAC do código que fica no cookie, nunca o código
     visitas INTEGER NOT NULL,
     visto_em INTEGER NOT NULL,
     conceito TEXT                   -- o último objeto que criou
   ) STRICT;
   CREATE INDEX visitantes_por_visitas ON visitantes(visitas);`,
  // o painel já teve senha. Agora quem o protege é a rede (server/painel/porteiro.js)
  "DROP TABLE sessoes; DELETE FROM ajustes WHERE nome = 'senha';",
  // cada pessoa pode ter mais de um objeto: uma lista em JSON, do mais novo ao mais antigo
  'ALTER TABLE visitantes RENAME COLUMN conceito TO conceitos; UPDATE visitantes SET conceitos = json_array(conceitos) WHERE conceitos IS NOT NULL;',
];
const PAGINAS_GUARDADAS = 50;

const paraVetor = (blob) => new Float32Array(blob.buffer.slice(blob.byteOffset, blob.byteOffset + blob.byteLength));
const paraBlob = (v) => new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
/** O arquivo pode guardar a chave do LLM: só quem roda o servidor lê. O SQLite dá aos arquivos auxiliares a permissão do principal. */
function trancar(caminho) {
  try { for (const parte of ['', '-wal', '-shm']) if (existsSync(caminho + parte)) chmodSync(caminho + parte, 0o600); } catch { /* o arquivo é de outro usuário, ou o sistema não tem isso */ }
}
/** Para buscar sem ligar para acento nem maiúscula. */
const simples = (t) => t.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

const DOS_ITENS = 'FROM modelos m LEFT JOIN objetos o ON o.modelo_id = m.id';
const COM_A_BUSCA = "(:busca = '' OR tem(m.conceito, m.rotulos, :busca))";
const SITUACAO = "CASE WHEN m.bloqueado = 1 THEN 'bloqueado' WHEN o.id IS NULL THEN 'guardado' ELSE 'orbita' END";
const ITEM = `SELECT m.conceito, m.rotulos, m.geometria, m.criado_em, o.criado_em AS entrou_em, o.fixado, ${SITUACAO} AS situacao ${DOS_ITENS}`;

export function abrirBanco(caminho) {
  if (caminho !== ':memory:') mkdirSync(dirname(caminho), { recursive: true });
  const db = new DatabaseSync(caminho);
  if (caminho !== ':memory:') trancar(caminho);
  // secure_delete: uma chave trocada, ou o rastro de um visitante, é zerado no arquivo, não só marcado como livre
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000; PRAGMA secure_delete = ON;');

  const emTransacao = (f) => {
    db.exec('BEGIN IMMEDIATE');
    try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
  };

  const versao = db.prepare('PRAGMA user_version').get().user_version;
  if (versao > MIGRACOES.length) throw new Error(`o banco ${caminho} é de uma versão mais nova do servidor`);
  MIGRACOES.slice(versao).forEach((sql, i) => emTransacao(() => { db.exec(sql); db.exec(`PRAGMA user_version = ${versao + i + 1}`); }));

  db.function('tem', { deterministic: true }, (conceito, rotulos, busca) => Number([conceito, ...Object.values(JSON.parse(rotulos))].some((nome) => simples(nome).includes(busca))));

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
    expirar: db.prepare('DELETE FROM objetos WHERE criado_em <= ? AND fixado = 0'),
    primeiroAVencer: db.prepare('SELECT MIN(criado_em) AS em FROM objetos WHERE fixado = 0'),
    cortarFila: db.prepare('DELETE FROM objetos WHERE rowid IN (SELECT rowid FROM objetos ORDER BY fixado DESC, criado_em DESC, rowid DESC LIMIT -1 OFFSET ?)'),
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

    item: db.prepare(`${ITEM} WHERE m.conceito = ?`),
    itens: db.prepare(`SELECT * FROM (${ITEM} WHERE ${COM_A_BUSCA})
      WHERE (:situacao = '' OR situacao = :situacao OR (:situacao = 'fixado' AND fixado = 1))
        AND (:em IS NULL OR (COALESCE(entrou_em, criado_em), conceito) < (:em, :conceito))
      ORDER BY COALESCE(entrou_em, criado_em) DESC, conceito DESC LIMIT :limite`),
    contagem: db.prepare(`SELECT ${SITUACAO} AS situacao, COUNT(*) AS n, COALESCE(SUM(o.fixado), 0) AS fixados ${DOS_ITENS} WHERE ${COM_A_BUSCA} GROUP BY 1`),
    fixar: db.prepare('UPDATE objetos SET fixado = 1 WHERE modelo_id = ?'),
    soltar: db.prepare('UPDATE objetos SET fixado = 0, criado_em = ? WHERE modelo_id = ? AND fixado = 1'),
    renomear: db.prepare('UPDATE modelos SET rotulos = ? WHERE conceito = ?'),
    objetosDoModelo: db.prepare('SELECT id, criado_em, fixado FROM objetos WHERE modelo_id = ?'),
    devolverModelo: db.prepare(`INSERT INTO modelos (conceito, rotulos, geometria, vetor, vetor_modelo, origem, criado_em, bloqueado)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`),
    devolverObjeto: db.prepare('INSERT INTO objetos (id, modelo_id, criado_em, fixado) VALUES (?, ?, ?, ?)'),

    llm: db.prepare("SELECT valor FROM ajustes WHERE nome = 'llm'"),
    trocarLlm: db.prepare("INSERT OR REPLACE INTO ajustes (nome, valor) VALUES ('llm', ?)"),
    esquecerLlm: db.prepare("DELETE FROM ajustes WHERE nome = 'llm'"),
    ia: db.prepare("SELECT valor FROM ajustes WHERE nome = 'ia'"),
    trocarIa: db.prepare("INSERT OR REPLACE INTO ajustes (nome, valor) VALUES ('ia', ?)"),
    esquecerIa: db.prepare("DELETE FROM ajustes WHERE nome = 'ia'"),
    apagarDeOrigem: db.prepare('DELETE FROM modelos WHERE origem = ? AND bloqueado = 0'),

    visitar: db.prepare('UPDATE visitantes SET visitas = visitas + (visto_em <= :saiuAte), visto_em = :agora WHERE id = :id RETURNING visitas, conceitos'),
    chegar: db.prepare('INSERT INTO visitantes (id, visitas, visto_em) VALUES (?, 1, ?) RETURNING visitas, conceitos'),
    visitante: db.prepare('SELECT visitas, visto_em AS vistoEm, conceitos FROM visitantes WHERE id = ?'),
    criou: db.prepare('UPDATE visitantes SET conceitos = ? WHERE id = ?'),
    vieramMais: db.prepare('SELECT COUNT(*) AS n FROM visitantes WHERE visitas > ?'),
    visitantes: db.prepare('SELECT COUNT(*) AS todos, COALESCE(SUM(visitas > 1), 0) AS voltaram FROM visitantes'),
    esquecerVisitante: db.prepare('DELETE FROM visitantes WHERE id = ?'),
    limparVisitantes: db.prepare('DELETE FROM visitantes WHERE visto_em <= ?'),
    cortarVisitantes: db.prepare('DELETE FROM visitantes WHERE id IN (SELECT id FROM visitantes ORDER BY visitas > 1 DESC, visto_em DESC LIMIT -1 OFFSET ?)'),

    paginas: db.prepare('SELECT versao, mudancas, criada_em FROM paginas ORDER BY versao DESC LIMIT ?'),
    publicar: db.prepare('INSERT INTO paginas (mudancas, criada_em) VALUES (?, ?) RETURNING versao'),
    cortarPaginas: db.prepare(`DELETE FROM paginas WHERE versao <= ? - ${PAGINAS_GUARDADAS}`),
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
  const trazerModelo = (modelo, prazo) => {
    q.expirar.run(prazo.agora - prazo.vidaMs);
    const vivo = q.vivoDoModelo.get(modelo.id);
    return vivo ? { objeto: montarObjeto({ ...modelo, ...vivo }), novo: false } : { objeto: colocarEmOrbita(modelo, prazo), novo: true };
  };
  const montarItem = (l) => ({ conceito: l.conceito, rotulos: JSON.parse(l.rotulos), geometria: JSON.parse(l.geometria), situacao: l.situacao, fixado: l.fixado === 1, criadoEm: l.criado_em, entrouEm: l.entrou_em });
  const montarPagina = (l) => ({ versao: l.versao, mudancas: JSON.parse(l.mudancas), criadaEm: l.criada_em });

  return {
    segredo: q.segredo.get().valor,

    // ── universo ──
    /** Objetos vivos, do mais antigo ao mais novo; apaga os vencidos. */
    universo({ agora, vidaMs }) {
      q.expirar.run(agora - vidaMs);
      return q.vivos.all().map(montarObjeto);
    },
    /** Quando entrou em órbita o próximo objeto a vencer; null se nenhum tem prazo. */
    primeiroAVencer: () => q.primeiroAVencer.get().em,
    /** { id, rotulos } do objeto de um conceito, com id null se ele não está em órbita. null se o conceito não existe ou está bloqueado. */
    ondeEsta(conceito, { agora, vidaMs }) {
      q.expirar.run(agora - vidaMs);
      const modelo = q.modeloPorConceito.get(conceito);
      return modelo && !modelo.bloqueado ? { id: q.vivoDoModelo.get(modelo.id)?.id ?? null, rotulos: JSON.parse(modelo.rotulos) } : null;
    },
    /** O objeto deste modelo que já está em órbita ou, se não houver, um novo com a geometria guardada. */
    trazerModelo: (modelo, prazo) => emTransacao(() => trazerModelo(modelo, prazo)),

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

    // ── visitantes ──
    /** Mais uma visita, se a anterior acabou até `saiuAte`. { visitas, conceitos }, ou null se o banco não conhece este id. */
    visitar: (id, { agora, saiuAte }) => q.visitar.get({ id, agora, saiuAte }) ?? null,
    chegar: (id, agora) => q.chegar.get(id, agora),
    /** O que se sabe de um visitante, sem contar visita: { visitas, vistoEm, conceitos }, ou null. */
    visitante: (id) => q.visitante.get(id) ?? null,
    /** `conceitos`: os que a pessoa criou, do mais novo ao mais antigo. */
    criou: (id, conceitos) => { q.criou.run(JSON.stringify(conceitos), id); },
    vieramMais: (visitas) => q.vieramMais.get(visitas).n,
    esquecerVisitante: (id) => { q.esquecerVisitante.run(id); },
    /** Quantos o banco conhece, e quantos deles vieram mais de uma vez. */
    contarVisitantes: () => ({ ...q.visitantes.get() }),
    /** Passando de `maximo`, saem primeiro os que só vieram uma vez, dos mais antigos aos mais novos. */
    faxinaDeVisitantes({ vistosAte, maximo }) { q.limparVisitantes.run(vistosAte); q.cortarVisitantes.run(maximo); },

    // ── moderação ──
    /** Muda quando outro processo (server/moderar.js) altera o banco. */
    versaoExterna: () => q.versaoExterna.get().data_version,
    listarModelos: () => q.listar.all().map((l) => ({ conceito: l.conceito, rotulos: JSON.parse(l.rotulos), partes: JSON.parse(l.geometria).partes.length, bloqueado: !!l.bloqueado, emOrbita: l.em_orbita > 0, criadoEm: l.criado_em })),
    /** Tira de órbita e recusa daqui em diante, mesmo que o conceito ainda não exista. */
    bloquear: (conceito, agora) => emTransacao(() => { q.bloquear.run(conceito, agora); q.tirarDeOrbita.run(conceito); }),
    liberar: (conceito) => emTransacao(() => { const n = q.liberar.run(conceito).changes; q.apagarVazio.run(conceito); return n > 0; }),
    /** Apaga o modelo: quem pedir de novo recebe um recém-gerado. */
    apagar: (conceito) => q.apagar.run(conceito).changes > 0,

    // ── painel: órbitas ──
    /** Um conceito guardado, com a situação dele: 'orbita', 'guardado' ou 'bloqueado'. */
    item(conceito, { agora, vidaMs }) {
      q.expirar.run(agora - vidaMs);
      const l = q.item.get(conceito);
      return l ? montarItem(l) : null;
    },
    /** Do mais novo ao mais antigo, a partir do que vem depois de `antes` ({ em, conceito }). */
    itens({ busca, situacao, antes, limite }) {
      return q.itens.all({ busca: simples(busca), situacao, em: antes?.em ?? null, conceito: antes?.conceito ?? null, limite }).map(montarItem);
    },
    contagem({ busca, agora, vidaMs }) {
      q.expirar.run(agora - vidaMs);
      const n = { orbita: 0, guardado: 0, bloqueado: 0, fixado: 0 };
      for (const l of q.contagem.all({ busca: simples(busca) })) { n[l.situacao] = l.n; n.fixado += l.fixados; }
      return n;
    },
    tirar: (conceito) => { q.tirarDeOrbita.run(conceito); },
    fixar: (modelo, prazo) => emTransacao(() => { trazerModelo(modelo, prazo); q.fixar.run(modelo.id); }),
    /** Volta a ter prazo, contado de agora: senão, o que é antigo sumiria no mesmo instante. */
    soltar: (modelo, agora) => { q.soltar.run(agora, modelo.id); },
    renomear: (conceito, rotulos) => { q.renomear.run(JSON.stringify(rotulos), conceito); },
    /** Tudo sobre um conceito, para poder voltar atrás. */
    retrato(conceito) {
      const modelo = q.modeloPorConceito.get(conceito);
      return modelo ? { modelo, objetos: q.objetosDoModelo.all(modelo.id) } : null;
    },
    /** O conceito volta a ser o do retrato. O que mudou nele desde então se perde. */
    restaurar: ({ modelo: m, objetos }) => emTransacao(() => {
      q.apagar.run(m.conceito);
      const { id } = q.devolverModelo.get(m.conceito, m.rotulos, m.geometria, m.vetor, m.vetor_modelo, m.origem, m.criado_em, m.bloqueado); // o id antigo já pode ser de outro
      for (const o of objetos) q.devolverObjeto.run(o.id, id, o.criado_em, o.fixado);
    }),

    // ── painel: LLM ──
    /** A conexão que o dono escolheu no painel, com a chave (ver llm/atual.js), ou null: vale o .env. */
    llm: () => JSON.parse(q.llm.get()?.valor ?? 'null'),
    trocarLlm(conexao) {
      if (conexao) q.trocarLlm.run(JSON.stringify(conexao)); else q.esquecerLlm.run();
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); // a chave de antes não fica esquecida no -wal
    },
    /** O mesmo para a IA do próprio painel (ver painel/ia.js): { chave?, modelo, precos } ou null. */
    ia: () => JSON.parse(q.ia.get()?.valor ?? 'null'),
    trocarIa(conexao) {
      if (conexao) q.trocarIa.run(JSON.stringify(conexao)); else q.esquecerIa.run();
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    },
    /** Apaga o que um provedor desenhou, menos o que o dono bloqueou. Devolve quantos modelos eram. */
    apagarDeOrigem: (origem) => q.apagarDeOrigem.run(origem).changes,

    // ── painel: página ──
    /** As últimas publicações, da mais nova à mais antiga. A primeira está no ar. */
    paginas: (quantas = PAGINAS_GUARDADAS) => q.paginas.all(quantas).map(montarPagina),
    publicar: (mudancas, agora) => emTransacao(() => {
      const { versao } = q.publicar.get(JSON.stringify(mudancas), agora);
      q.cortarPaginas.run(versao);
      return versao;
    }),

    faxina({ ipsAte, memoriaAte }) { q.limparIps.run(ipsAte); q.esquecer.run(memoriaAte); },
    /** Retrato completo num arquivo novo, com o servidor no ar (ver copias.js). */
    copiarPara: (destino) => { copia.run(destino); },
    fechar: () => db.close(),
  };
}
