// Como se fala com cada API de LLM: o que vai no pedido e onde está a resposta. Quem faz a chamada é cliente.js.
// Só JSON e fetch, sem SDK: o site faz poucas perguntas, e assim qualquer serviço entra pela mesma peça.
//
// `c` é a conexão: { endereco, chave, modelo, vetorModelo, esforco, jeito }. O `jeito` é o que o servidor aceita do pedido,
// descoberto no teste (ver ceder): `esquema` e `objeto` dizem como pedir JSON; `limite`, o nome do limite de tokens.

const lista = (x) => (Array.isArray(x) ? x : []);
/** Há servidores que mandam o texto em pedaços, com o raciocínio junto. */
const textoDe = (conteudo) => (typeof conteudo === 'string' ? conteudo : lista(conteudo).filter((p) => p?.type === 'text').map((p) => p.text).join(''));
const bearer = (chave) => (chave ? { Authorization: `Bearer ${chave}` } : {});
const soma = (...n) => n.reduce((total, x) => total + (Number(x) || 0), 0);

/** Como pedir JSON no formato que a OpenAI usa nas duas APIs dela. */
const emJson = ({ jeito }, esquema, comEsquema) => (esquema && jeito.esquema ? comEsquema : jeito.objeto ? { type: 'json_object' } : null);

const vetoresDaOpenAI = {
  pedido: (c, textos) => ['/embeddings', { model: c.vetorModelo, input: textos }],
  resposta: (r) => ({ vetores: lista(r?.data).toSorted((a, b) => a.index - b.index).map((d) => d.embedding), uso: { entrada: r?.usage?.prompt_tokens ?? r?.usage?.total_tokens } }),
};
const modelosDaOpenAI = {
  caminho: () => '/models',
  resposta: (r) => ({ modelos: Array.isArray(r) ? r : lista(r?.data) }), // a Together manda a lista direto
};

export const PROTOCOLOS = {
  chat: {
    nome: 'OpenAI Chat Completions',
    cabecalhos: bearer,
    pedido: (c, { sistema, usuario, esquema, nome, maxTokens }) => {
      const formato = emJson(c, esquema, { type: 'json_schema', json_schema: { name: nome, strict: true, schema: esquema } });
      return ['/chat/completions', {
        model: c.modelo,
        messages: [{ role: 'system', content: sistema }, { role: 'user', content: usuario }],
        [c.jeito.limite]: maxTokens,
        ...(formato && { response_format: formato }),
        ...(c.esforco && { reasoning_effort: c.esforco }),
      }];
    },
    resposta: (r) => {
      const { message, finish_reason: fim } = r?.choices?.[0] ?? {};
      return { texto: textoDe(message?.content), corte: fim === 'length', recusa: !!message?.refusal || fim === 'content_filter', uso: { entrada: r?.usage?.prompt_tokens, saida: r?.usage?.completion_tokens } };
    },
    modelos: modelosDaOpenAI,
    vetores: vetoresDaOpenAI,
  },

  responses: {
    nome: 'OpenAI Responses',
    cabecalhos: bearer,
    pedido: (c, { sistema, usuario, esquema, nome, maxTokens }) => {
      const formato = emJson(c, esquema, { type: 'json_schema', name: nome, strict: true, schema: esquema });
      return ['/responses', {
        model: c.modelo,
        input: [{ role: 'system', content: sistema }, { role: 'user', content: usuario }], // em "instructions", o json_object não acha a palavra "json" e recusa
        max_output_tokens: maxTokens,
        store: false,
        ...(formato && { text: { format: formato } }),
        ...(c.esforco && { reasoning: { effort: c.esforco } }),
      }];
    },
    resposta: (r) => {
      const partes = lista(r?.output).filter((o) => o?.type === 'message').flatMap((o) => lista(o.content));
      return {
        texto: partes.filter((p) => p?.type === 'output_text').map((p) => p.text).join(''),
        corte: r?.incomplete_details?.reason === 'max_output_tokens',
        recusa: partes.some((p) => p?.type === 'refusal') || r?.incomplete_details?.reason === 'content_filter',
        uso: { entrada: r?.usage?.input_tokens, saida: r?.usage?.output_tokens },
      };
    },
    modelos: modelosDaOpenAI,
    vetores: vetoresDaOpenAI,
  },

  anthropic: {
    nome: 'Anthropic Messages',
    cabecalhos: (chave) => ({ 'anthropic-version': '2026-10-21', ...(chave && { 'x-api-key': chave }) }),
    pedido: (c, { sistema, usuario, esquema, maxTokens }) => {
      const ajustes = {
        ...(c.esforco && c.esforco !== 'none' && { effort: c.esforco }),
        ...(esquema && c.jeito.esquema && { format: { type: 'json_schema', schema: esquema } }),
      };
      return ['/messages', {
        model: c.modelo,
        max_tokens: maxTokens,
        system: sistema,
        messages: [{ role: 'user', content: usuario }],
        ...(c.esforco === 'none' && { thinking: { type: 'disabled' } }),
        ...(Object.keys(ajustes).length && { output_config: ajustes }),
      }];
    },
    resposta: (r) => {
      const fim = r?.stop_reason;
      return {
        texto: fim === 'schema_enforcement_failed' ? '' : lista(r?.content).findLast((p) => p?.type === 'text')?.text, // fora do esquema: não serve
        corte: fim === 'max_tokens',
        recusa: fim === 'refusal',
        uso: { entrada: soma(r?.usage?.input_tokens, r?.usage?.cache_creation_input_tokens, r?.usage?.cache_read_input_tokens), saida: r?.usage?.output_tokens },
      };
    },
    modelos: {
      caminho: (depois) => `/models?limit=1000${depois ? `&after_id=${encodeURIComponent(depois)}` : ''}`,
      resposta: (r) => ({ modelos: lista(r?.data), depois: r?.has_more ? r.last_id : null }),
    },
    vetores: null, // a Anthropic não tem
  },

  gemini: {
    nome: 'Google Gemini',
    cabecalhos: (chave) => (chave ? { 'x-goog-api-key': chave } : {}),
    pedido: (c, { sistema, usuario, esquema, maxTokens }) => [`/${comPrefixo(c.modelo)}:generateContent`, {
      systemInstruction: { parts: [{ text: sistema }] },
      contents: [{ role: 'user', parts: [{ text: usuario }] }],
      generationConfig: {
        maxOutputTokens: maxTokens,
        ...(c.jeito.objeto && { responseMimeType: 'application/json' }),
        ...(c.jeito.objeto && c.jeito.esquema && esquema && { responseJsonSchema: esquema }),
        ...(c.esforco && { thinkingConfig: c.esforco === 'none' ? { thinkingBudget: 0 } : { thinkingLevel: c.esforco.toUpperCase() } }),
      },
    }],
    resposta: (r) => {
      const { content, finishReason: fim } = r?.candidates?.[0] ?? {}, uso = r?.usageMetadata;
      return {
        texto: lista(content?.parts).filter((p) => p && !p.thought).map((p) => p.text ?? '').join(''),
        corte: fim === 'MAX_TOKENS',
        recusa: !!r?.promptFeedback?.blockReason || ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII'].includes(fim),
        uso: { entrada: uso?.promptTokenCount, saida: soma(uso?.candidatesTokenCount, uso?.thoughtsTokenCount) },
      };
    },
    modelos: {
      caminho: (depois) => `/models?pageSize=1000${depois ? `&pageToken=${encodeURIComponent(depois)}` : ''}`,
      resposta: (r) => ({ modelos: lista(r?.models), depois: r?.nextPageToken }),
    },
    vetores: {
      pedido: (c, textos) => [`/${comPrefixo(c.vetorModelo)}:batchEmbedContents`, { requests: textos.map((text) => ({ model: comPrefixo(c.vetorModelo), content: { parts: [{ text }] } })) }],
      resposta: (r) => ({ vetores: lista(r?.embeddings).map((e) => e?.values), uso: { entrada: r?.usageMetadata?.promptTokenCount } }),
    },
  },
};
const comPrefixo = (modelo) => (modelo.includes('/') ? modelo : `models/${modelo}`);

// ── o que cada servidor aceita ──────────────────────────────────────────
// O mesmo formato tem muitas versões: uns não conhecem o esquema, outros recusam o raciocínio desligado ou só aceitam
// o nome antigo do limite de tokens. O teste começa pedindo tudo e abre mão do que o servidor recusar.
const comJeito = (c, mudanca) => ({ ...c, jeito: { ...c.jeito, ...mudanca } });
const MENOS_ESFORCO = { none: 'low' }; // e, do resto, nada: o padrão do modelo
const CONCESSOES = [
  { de: /reasoning|effort|thinking/i, menos: (c) => (c.esforco ? { ...c, esforco: MENOS_ESFORCO[c.esforco] ?? '' } : null) },
  { de: /schema|response[_ ]?format|text\.format|output_config/i, menos: (c, erro) => (c.jeito.esquema && erro.comEsquema ? comJeito(c, { esquema: false }) : null) },
  { de: /json|response[_ ]?format|text\.format|mime/i, menos: (c) => (c.jeito.objeto ? comJeito(c, { objeto: false }) : null) },
  { de: /maximum|too (large|many|high)|at most|exceed/i, menos: (c) => (c.jeito.folga ? comJeito(c, { folga: false }) : null) },
  { de: /max_(completion_)?tokens/i, menos: (c) => (c.jeito.outroLimite ? comJeito(c, { limite: c.jeito.outroLimite, outroLimite: null }) : null) },
];

/** Por onde começar com cada serviço. `folga`: pedir tokens a mais para o raciocínio (ver provedores.js). */
export const jeitoInicial = (protocolo, limite = 'max_tokens') => ({
  esquema: true,
  objeto: protocolo !== 'anthropic', // lá só existe o esquema
  folga: true,
  ...(protocolo === 'chat' && { limite, outroLimite: limite === 'max_tokens' ? 'max_completion_tokens' : 'max_tokens' }),
});

/**
 * A mesma conexão, sem o que o servidor acabou de recusar. null: não há mais do que abrir mão.
 * `asCegas`: sem pista no motivo, tenta uma coisa de cada vez. Só enquanto o servidor não respondeu nada: depois disso,
 * uma recusa sem pista é do texto de quem pediu, e insistir não muda.
 */
export function ceder(conexao, erro, { asCegas }) {
  if (erro.status !== 400 && erro.status !== 422) return null; // o pedido está certo: é a chave, o modelo, o saldo ou o servidor
  const apontadas = CONCESSOES.filter(({ de }) => de.test(erro.motivo));
  if (!apontadas.length && (!asCegas || erro.motivo.includes(conexao.modelo))) return null; // se só cita o modelo, o problema é ele
  for (const { menos } of asCegas ? [...apontadas, ...CONCESSOES] : apontadas) {
    const outra = menos(conexao, erro);
    if (outra) return outra;
  }
  return null;
}
