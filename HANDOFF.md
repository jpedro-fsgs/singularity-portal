# HANDOFF — Singularity Portal

Estado em 23/12/2026. A branch principal é a `main`, criada a partir de `claude/funny-maxwell-l24ugl`, onde tudo foi desenvolvido.

## Em uma frase

A aplicação está completa, do campo "Que haja…" ao banco: falta só o que depende do dono (chave da OpenAI, links, revisão do chinês e teste em aparelhos reais).

Como rodar, publicar, moderar, a estrutura e o contrato da API estão no `README.md`. Aqui fica o que não se vê no código.

## Fontes da verdade

| O quê | Onde |
|---|---|
| Conceito e decisões do produto | nota "Site de portfólio" (Obsidian), seção **Decisões** |
| Textos e traduções | nota "Singularity Portal - textos" → `src/app/i18n.js` |
| Regras visuais | `src/alvorada/CLAUDE.md`, `src/alvorada/guia/` |
| Variáveis de ambiente | `.env.example` |

## Decisões tomadas depois das notas

- **Backend em Node + SQLite, num contêiner só.** Um processo, um arquivo de banco, sem fila nem Redis. Escolha do dono.
- **O modelo é o `gpt-6-luna`.** A escolha inicial era o `gpt-5-mini`, mas o desligamento dele estava marcado para 11/12/2026 ([lista da OpenAI](https://developers.openai.com/api/docs/deprecations), consultada por busca, porque o endereço não abre do ambiente de desenvolvimento). O `gpt-6-luna` entende o pedido em cerca de 1 s e gera em 3 s. O substituto que a OpenAI indica para o `gpt-5-mini` é o `gpt-6.1-terra`, que não foi comparado: para experimentar, use `LLM_MODELO`, `PRECO_ENTRADA` e `PRECO_SAIDA`.
- **OpenCode Go só para desenvolver.** Os [termos](https://opencode.ai/legal/terms-of-service) dizem "You will only use the Services for your own internal use". Produção usa `PROVEDOR=openai`.
- **Contato só com o GitHub** por enquanto (`src/app/config.js`).
- **Sinônimos com semelhança mínima de 0,86**, medida com vetores reais: junta traduções e sinônimos, separa vizinhos como *gato* e *cachorro*.
- **O texto do visitante é dado, nunca instrução:** vai num JSON na mensagem do usuário, e a resposta passa por validação antes de virar qualquer coisa.
- **O que os visitantes criam gira em pé.** Rolando em todos os eixos, um farol de cabeça para baixo não parecia um farol.

## Mudanças no Alvorada (`src/alvorada/`)

Valem para o design system original também. Se ele for copiado por cima, é preciso refazer:

1. `tokens/tokens.json` e `css/tokens.css`: `"Geist Sans"` em `--font-sans`, o nome que o pacote de fontes usa.
2. `css/componentes.css`: `.alv-btn` com `background-color: transparent` no lugar de `background: none`, que apagava os colchetes do botão secundário.
3. `css/base.css` e `css/borda.css`: a Borda mostra o foco do controle que ela envolve. Antes o anel era removido e nada aparecia no lugar, então o botão primário ficava sem foco visível para quem usa teclado.

## O que foi testado

- **46 testes automáticos** (`npm test`), no Node 22, 24 e 26. O GitHub roda os testes, a montagem e a imagem Docker a cada envio.
- **Navegador (Chromium):** todos os estados do campo, os 10 CAPTCHAs em pt, en, es e zh, a sessão, falhas da API, versão leve, as três camadas do teste de capacidade, temas, celular em pé e deitado, só teclado.
- **Acessibilidade:** axe-core sem violações de WCAG 2.2 AA nos dois temas. O contraste foi medido nos pixels, com 100 objetos em órbita.
- **LLM real** pelo OpenCode Go: 45 de 47 pedidos bem interpretados, e criação pelo navegador em três idiomas.
- **Docker:** imagem, compose, volume, parada no meio de uma geração e a receita com Caddy do README, inclusive com IP forjado, que não fura o limite.

**Não testado:** placa de vídeo real, Safari, Firefox, leitor de tela e a API da OpenAI direta (os testes usaram o mesmo modelo pelo OpenCode). Os roteiros de navegador não estão no repositório.

## Armadilhas conhecidas

- **A cena termina onde a barra começa** (`.fundo { inset: 0 0 var(--barra) }`). Com o canvas passando por baixo da barra opaca, o Chromium deixa uma faixa de 40 px sem desenho no topo. A versão anterior deste arquivo tratava isso como artefato das capturas; era um efeito da própria página, e sumiu com essa mudança.
- **A Borda define `position: relative`** e vence o `position: fixed` de um `<dialog>`. Vale para qualquer sobreposição com `alv-borda` (ver `.captcha`).
- **A Borda guarda as camadas dentro do elemento.** Trocar o texto com `textContent` apaga a moldura: ponha o texto num `<span>` e troque o do `<span>`.
- **As classes do Alvorada definem `display`** e vencem o atributo `hidden`. Por isso existe `[hidden] { display: none !important; }`.
- **A CSP só aceita arquivos do próprio site:** nada de `<script>` ou `<style>` embutido, nem fonte em `data:`. O tema é aplicado antes da pintura por `public/tema.js`.
- **`CONFIAR_PROXY` recusa `true` e números** de propósito: deixariam qualquer um forjar o IP e furar o limite.
- **O provedor simulado usa outro banco** (`dados/simulado.db`), para receita de mentira não virar cache de produção.
- **Mudou o visual da cena?** O vídeo da versão leve e a prévia de link são gravações: rode `npm run gravar-leve`.
- **Three.js fixo na 0.160.0**, a versão com que a cena foi ajustada.
- **Confira a cena em densidade 2** (`deviceScaleFactor: 2`). O three.js já multiplica o tamanho dos pontos pela densidade da tela; multiplicar de novo transformava os objetos em borrões nos celulares, e em densidade 1 nada aparecia.

## Para testar à mão

- `?lang=pt|en|es|zh` força o idioma.
- Forçar a versão completa: `localStorage.setItem('sp:capacidade', JSON.stringify({ versao: 1, modo: 'completa', motivo: 'forcado' }))`. Com `modo: 'leve'`, a leve.
- Recomeçar do zero: limpe o `localStorage` e o cookie `sp_objeto`.
- Em `npm run dev`, `window.__cena` expõe a cena (`__cena._debug` tem `scene`, `camera` e `renderer`).
- Nas sessões na nuvem do Claude Code, no ambiente `singularity-portal`, a chave do OpenCode é colocada pelo proxy: `NODE_USE_ENV_PROXY=1 PROVEDOR=opencode-go LLM_API_KEY=proxy-injected npm start`.

## Próximos passos

1. **Publicar:** chave da OpenAI, domínio e `docker compose up -d --build` (README, "Publicar").
2. **Conteúdo:** e-mail, LinkedIn e links dos projetos em `src/app/config.js`. O texto do NexoLab ainda é genérico.
3. **Chinês:** revisão, incluindo as chaves "extra" de `i18n.js`.
4. **Aparelhos reais:** calibrar `LIMIARES` em `capacidade.js`. Para todos refazerem o teste, incremente `VERSAO`.
5. **Nos primeiros dias no ar:** olhar `npm run moderar` e o gasto na conta da OpenAI.
