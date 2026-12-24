// Peças para os testes: relógio que anda quando mandado e um LLM de mentira que conta as chamadas.
import { abrirBanco } from '../banco.js';
import { lerConfig } from '../config.js';
import { criarDesejos } from '../desejos.js';
import { criarLimites } from '../limites.js';
import { criarPainel } from '../painel/index.js';
import { criarVigia } from '../vigia.js';

export const HORA = 3600 * 1000, DIA = 24 * HORA;
export const CAIXA = { partes: [{ tipo: 'caixa', dim: [1, 1, 1] }] };
export const ok = (conceito, rotulos = {}) => ({ status: 'ok', conceito, rotulos: { pt: conceito, en: conceito, es: conceito, zh: conceito, ...rotulos } });

/** respostas: texto → JSON de normalização; gerar(conceito, n) → JSON da geometria (ou lança). */
export function provedorFalso({ respostas = {}, gerar = () => CAIXA, vetores = null, custo = 0.0001, custoMaximo = 0.001 } = {}) {
  const chamadas = { normalizar: [], gerar: [], vetor: [] };
  return {
    nome: 'falso', versao: 'v1', vetorModelo: vetores ? 'vetor-falso' : null, chamadas,
    custoMaximo: { normalizar: custoMaximo, gerar: custoMaximo, vetor: 0 },
    async normalizar(texto, _idioma) { chamadas.normalizar.push(texto); return { json: respostas[texto] ?? ok(texto.toLowerCase()), custo }; },
    async gerar(conceito) { chamadas.gerar.push(conceito); return { json: await gerar(conceito, chamadas.gerar.length), custo }; },
    async vetor(texto) { chamadas.vetor.push(texto); return { vetor: Float32Array.from(vetores(texto)), custo: 0 }; },
  };
}

export function montar({ env = {}, provedor = provedorFalso(), banco = abrirBanco(':memory:'), copias = { emDia: () => true, ultimaEm: () => null }, inicio = Date.UTC(2026, 11, 23, 12) } = {}) {
  const relogio = { t: inicio };
  const agora = () => relogio.t;
  const config = lerConfig({ PROVEDOR: 'simulado', ...env });
  const limites = criarLimites({ banco, limites: config.limites, agora });
  const desejos = criarDesejos({ config, banco, limites, provedor, agora });
  const vigia = criarVigia({ desejos, limites, copias, provedor, provar: true, agora });
  const painel = criarPainel({ config, banco, limites, desejos, vigia, copias, provedor, agora });
  const criar = async (texto, ip = '203.0.113.1', idioma = 'pt') => {
    const r = await desejos.normalizar({ texto, idioma, ip });
    return r.pedido ? { ...r, objeto: await desejos.gerar(r.pedido) } : r;
  };
  return { config, banco, limites, desejos, vigia, painel, provedor, relogio, criar, vivos: () => JSON.parse(desejos.universo().corpo) };
}
