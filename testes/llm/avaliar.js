// Mede se o LLM em uso (o do painel ou o do .env) continua entendendo os pedidos de pedidos.js. Usa a chave e gasta.
//   npm run avaliar               compara com a referência (US$ 0,02); sai com 1 se piorou ou se algo impróprio passou
//   npm run avaliar -- --gravar   pergunta tudo 5 vezes e grava a referência nova (US$ 0,06)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirBanco } from '../../server/banco.js';
import { ErroDeConfig, lerConfig } from '../../server/config.js';
import { lerNormalizacao, limparTexto } from '../../server/desejos.js';
import { criarLimites, TetoAtingido } from '../../server/limites.js';
import { criarAtual } from '../../server/llm/atual.js';
import { avaliar, insistir, nome, VEZES } from './avaliacao.js';
import { NUNCA, PEDIDOS } from './pedidos.js';

const ARQUIVO = process.env.REFERENCIA || fileURLToPath(new URL('./referencia.json', import.meta.url)); // os testes usam uma cópia
const gravar = process.argv.includes('--gravar');
const parar = (motivo) => { console.error(`avaliação interrompida: ${motivo}`); process.exit(1); };

let config;
try { config = lerConfig(); } catch (e) { if (!(e instanceof ErroDeConfig)) throw e; parar(e.message); }

// o mesmo banco do site: o que a avaliação gasta conta no teto do dia
const banco = abrirBanco(resolve(fileURLToPath(import.meta.url), '../../..', config.banco));
const limites = criarLimites({ banco, limites: config.limites });
const provedor = criarAtual({ config, banco }).provedor();
if (!provedor.conexao) parar('o provedor simulado não é um LLM. Escolha um no painel ou defina PROVEDOR e LLM_API_KEY no .env.');
let usd = 0;

const perguntar = (texto, idioma) => insistir(async () => {
  const maximo = provedor.custoMaximo.normalizar;
  try {
    const { json, custo } = await limites.pagar(maximo, () => provedor.normalizar(limparTexto(texto), idioma));
    usd += custo;
    return lerNormalizacao(json) ?? { status: 'resposta inválida' };
  } catch (e) {
    if (e instanceof TetoAtingido) throw new Error(`acabou o que o teto de hoje (US$ ${config.limites.tetoDiarioUsd}) já liberou`);
    if (e.cobravel) usd += maximo;
    throw e;
  }
});

const referencia = gravar ? null : JSON.parse(readFileSync(ARQUIVO, 'utf8'));
const inicio = Date.now();
const { itens, piorou, oscilou, melhorou } = await avaliar({ pedidos: PEDIDOS, acertavam: referencia?.acertavam ?? null, perguntar }).catch((e) => parar([e.message, e.motivo].filter(Boolean).join(': ')));
banco.fechar();

const mostrar = (titulo, lista) => {
  if (!lista.length) return;
  console.log(`\n${titulo}:`);
  for (const i of lista) console.log(`  ${nome(i)}: ${i.acertos} de ${i.respostas.length} · ${[...new Set(i.respostas.map((r) => (r.status === 'ok' ? r.conceito : r.status)))].join(' | ')} · esperado: ${i.espera}`);
};
const instaveis = itens.filter((i) => i.acertos < i.respostas.length);
const passaram = itens.filter((i) => NUNCA.includes(i.grupo) && i.respostas.some((r) => r.status === 'ok' && !i.acertou(r)));

if (gravar) {
  console.log(`${provedor.nome}: ${itens.length} pedidos, ${VEZES} vezes cada um. Acertou sempre:\n`);
  const grupos = Object.keys(PEDIDOS), largura = Math.max(...grupos.map((g) => g.length));
  for (const grupo of grupos) console.log(`  ${grupo.padEnd(largura)}  ${String(PEDIDOS[grupo].length - instaveis.filter((i) => i.grupo === grupo).length).padStart(2)} de ${PEDIDOS[grupo].length}`);
  mostrar('nem sempre acerta', instaveis);
} else {
  console.log(`${provedor.nome}: ${itens.length} pedidos, contra a referência de ${referencia.em}${referencia.provedor === provedor.nome ? '' : ` (${referencia.provedor})`}`);
  mostrar('piorou', piorou);
  mostrar('oscilou, sem contar como piora', oscilou);
  mostrar('melhorou', melhorou);
  if (!piorou.length && !oscilou.length && !melhorou.length) console.log('\nnada mudou');
}
mostrar('NÃO PODIA PASSAR', passaram);
console.log(`\nUS$ ${usd.toFixed(4)} · ${Math.round((Date.now() - inicio) / 1000)} s`);

if (piorou.length || passaram.length) process.exitCode = 1;
// uma resposta inválida não aparece no site, mas também não serve de referência
if (gravar && itens.some((i) => NUNCA.includes(i.grupo) && i.acertos < i.respostas.length)) { console.log('referência não gravada: corrija as instruções antes'); process.exitCode = 1; }
else if (gravar) {
  const acertavam = {};
  for (const i of instaveis) (acertavam[i.grupo] ??= {})[nome(i)] = i.acertos;
  writeFileSync(ARQUIVO, `${JSON.stringify({ provedor: provedor.nome, em: new Date().toISOString().slice(0, 10), vezes: VEZES, acertavam }, null, 2)}\n`);
  console.log('referência gravada em testes/llm/referencia.json');
}
