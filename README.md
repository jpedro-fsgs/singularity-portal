# Singularity Portal

Portfólio de **joão pedro gonçalves.**: um sistema 3D com uma singularidade carmesim no centro e sólidos em wireframe em órbita. O visitante completa a frase **"Que haja…"**, responde a um CAPTCHA existencial (que é o loading disfarçado) e o objeto pedido entra em órbita. A identidade visual é o design system **Alvorada** (`src/alvorada/`).

## Rodar

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

`predev`/`prebuild` copiam os benchmarks do `detect-gpu` para `public/benchmarks`, para o site servir os próprios (sem CDN).

## Estrutura

```
index.html              as três telas: sistema · "Que haja…" · janela da nave
src/main.js             orquestra textos, modos (completa/leve), sessão, fluxo de criação e scroll
src/app/
  i18n.js               textos pt · en · es · zh-Hans (detecção pelo navegador; ?lang=xx força)
  cena.js               cena three.js: singularidade, sólidos, objetos dos visitantes, câmera, medição e degraus
  geometria.js          valida o JSON declarativo e monta UMA geometria de linhas mesclada por objeto
  captcha.js            as 10 perguntas do CAPTCHA + animação de espera
  capacidade.js         teste de capacidade em 3 camadas e limiares
  api.js                cliente da API (real com VITE_API_URL, senão simulado)
  simulado.js           backend simulado no localStorage (para desenvolver sem servidor)
  sessao.js             cookie do objeto da sessão (7 dias)
  glitch.js             glitch multilíngue da saudação
  config.js             links de contato e dos projetos
  estilo.css            layout da página, só com tokens do Alvorada
src/alvorada/           design system (tokens, Borda, componentes, logos, guia)
```

## Como cada decisão da nota virou código

- **Três telas** num scroll só. A cena fica fixa atrás; a 2ª tela aproxima um pouco a câmera; na 3ª, um vidro fosco (`.vidro`, com a moldura da Borda) entra conforme o scroll e a câmera recua.
- **Saudação**: "Oi, sou" passa por vários idiomas (glitch) e fixa no idioma do navegador. "João Pedro" fica fixo. Com `prefers-reduced-motion`, sem glitch.
- **Geração**: o JSON só tem números e nomes de primitivas (`caixa`, `esfera`, `cilindro`, `cone`, `toro`, `lathe`, `extrusao`), até 30 partes. `geometria.js` limita tudo de novo no cliente. Nada vindo do LLM é executado.
- **Render**: cada objeto vira uma geometria de linhas mesclada (`EdgesGeometry` de todas as partes) + os vértices. Até 100 objetos (FIFO).
- **Só o objeto da sessão ganha cor de destaque** (`--sinal`, com uma órbita própria). Ele passa a ser o único sólido com vértices em carmesim, como pede o guia da Singularidade.
- **CAPTCHA**: uma pergunta sorteada, nenhuma resposta errada. Se a resposta vier antes do modelo, entra "colapsando a função de onda…". Cache hit pula o CAPTCHA. Escape fecha; o objeto aparece mesmo assim.
- **Sessão**: cookie `sp_objeto` de 7 dias com id e rótulo. Se o objeto sumiu do universo, a câmera volta à visão aberta e o campo reaparece.
- **Dispositivos lentos**: porteiro (WebGL2 com `failIfMajorPerformanceCaveat`, `prefers-reduced-motion`, `saveData`) → `getGPUTier` (tier 0–1 leve, 2 completa com ajustes, 3 completa) → medição real durante o glitch (descarta 15 frames, mede 60, mediana < 30 fps → leve). Depois, monitoramento: média < 45 fps em 3 janelas seguidas desce um degrau (DPR → blur do vidro → 40 objetos visíveis e sem vértices); no último degrau, < 24 fps → leve. O resultado fica no `localStorage` (`sp:capacidade`).
- **Versão leve**: imagem estática da singularidade (`assets/singularidade-*.svg`) + "Que haja…" que responde só com a propaganda da versão leve, sem chamar a API. Botão "carregar mesmo assim" na 1ª tela.

## API (para o backend)

Sem `VITE_API_URL`, o site usa `src/app/simulado.js`, que imita o contrato abaixo com um dicionário de sinônimos e receitas prontas (melancia, carro, casa, árvore, foguete, xícara, cadeira, luz, violão, livro, estrela, planeta, coração). Conceitos desconhecidos viram uma composição determinística de primitivas.

```
GET  {base}/universo                    → Objeto[]           objetos vivos (≤ 100, ≤ 7 dias)
GET  {base}/objeto/:id                  → Objeto | 404
POST {base}/normalizar {texto, idioma}  → { status, conceito?, rotulo?, objeto? }
     status: ok | cache | gibberish | meta | obsceno | limite_ip | teto_diario
     cache → objeto já existe no espaço ou voltou do cache (vem em `objeto`)
POST {base}/gerar {conceito, rotulo}    → Objeto             ~2–5 s
Objeto = { id, conceito, rotulo, geometria: { partes: [...] }, criadoEm }
```

O esquema de `partes` está no topo de `src/app/geometria.js`. Um 429 em qualquer rota é tratado como `limite_ip`. O servidor deve validar o mesmo esquema, aplicar 3 criações por IP/hora e o teto global de US$ 2/dia, e deduplicar com `text-embedding-3-small`.

## Pendências

- [ ] Backend real (normalização com OpenAI mini, embeddings, cache, limites). O front já fala o contrato acima.
- [ ] Confirmar projetos e links de contato em `src/app/config.js` (e-mail e LinkedIn estão vazios e não aparecem).
- [ ] Vídeo curto em loop da órbita para a versão leve (hoje é a imagem estática).
- [ ] Revisão do chinês pelas amigas de Guangzhou, incluindo os textos marcados como *extra* em `i18n.js` (tagline, botões, ajuda, erros, seções da 3ª tela), que não estavam na nota de textos.
- [ ] og:image em PNG (`public/og/` tem o SVG, que muitas redes não leem).
- [ ] Calibrar os limiares em aparelhos reais.
