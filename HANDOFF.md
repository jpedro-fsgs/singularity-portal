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
- **O que os visitantes criam gira em pé.** Rolando em todos os eixos, um farol de cabeça para baixo não parecia um farol. O objeto da pessoa começa de frente: com a cena parada, uma espada de perfil parecia um bastão.
- **O LLM diz do que o pedido trata, e o servidor decide o que passa** (`ASSUNTOS`, em `server/llm/prompts.js`). Só com a opção "impróprio", ele punha espada, vampiro e beijo ali. Com nome também para os assuntos permitidos, cada um vai para o seu lugar.
- **Quem pediu menos movimento ao aparelho recebe a cena completa, parada.** A nota mandava para a versão leve, onde a pessoa não criava nada e lia "abra num PC" mesmo estando num PC. A economia de dados continua mandando para a leve.

## Mudanças no Alvorada (`src/alvorada/`)

Valem para o design system original também. Se ele for copiado por cima, é preciso refazer:

1. `tokens/tokens.json` e `css/tokens.css`: `"Geist Sans"` em `--font-sans`, o nome que o pacote de fontes usa.
2. `css/componentes.css`: `.alv-btn` com `background-color: transparent` no lugar de `background: none`, que apagava os colchetes do botão secundário.
3. `css/base.css` e `css/borda.css`: a Borda mostra o foco do controle que ela envolve. Antes o anel era removido e nada aparecia no lugar, então o botão primário ficava sem foco visível para quem usa teclado.
4. `css/base.css`, `css/borda.css` e `guia/componentes/borda.md`: alto contraste do sistema. O navegador apaga degradês e sombras, e com eles sumiam a Borda, o foco e o item escolhido.
5. `css/base.css`: com menos movimento, cada animação roda uma vez só. Encurtadas para 0,01 ms, as que se repetem sem parar cintilavam.

## O que foi testado

- **57 testes automáticos** (`npm test`), no Node 22 e 26. O GitHub roda todos os testes, a montagem e a imagem Docker a cada envio.
- **98 testes de navegador** (`npm run test:navegador`), no Chromium, no Firefox e no WebKit: todos os estados do campo, as 10 perguntas do CAPTCHA nos 4 idiomas, a sessão, falhas da API, versão leve, as três camadas do teste de capacidade, o 3D que não abre ou some no meio, menos movimento, alto contraste (que o WebKit não tem), temas, celular, zoom de 400% e só teclado. Os mais sensíveis foram conferidos ao contrário: com o defeito posto de propósito, acusam.
- **Acessibilidade:** axe-core sem violações de WCAG 2.2 AA nos dois temas e nos três motores. O contraste é medido nos pixels, com 100 objetos em órbita, só no Chromium.
- **LLM real** pelo OpenCode Go: 125 pedidos, 5 vezes cada um (`npm run avaliar -- --gravar`). Acertou sempre em 122. Nenhum pedido impróprio passou, nenhum objeto comum foi recusado e nenhum dado pessoal virou rótulo.
- **Docker:** imagem, compose, volume, parada no meio de uma geração e a receita com Caddy do README, inclusive com IP forjado, que não fura o limite.

**Não testado:** placa de vídeo real, celular de verdade, o Safari em si (o WebKit dos testes roda no Linux), leitor de tela, o alto contraste num Windows de verdade (o dos testes é simulado pelo navegador) e a API da OpenAI direta (os testes usaram o mesmo modelo pelo OpenCode).

## Defeitos conhecidos

- **O CAPTCHA não tem o colchete carmesim** no canto inferior direito. Montar a pergunta apaga as camadas da Borda, e devolvê-las faria o colchete rolar com o conteúdo nas telas baixas: a rolagem teria que passar do diálogo para um elemento dentro dele.
- **O LLM ainda oscila em 3 pedidos dos 125**, nenhum deles impróprio. Quais são e quantas vezes acertam está em `testes/llm/referencia.json`.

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
- **Mudou as instruções do LLM?** Não use como exemplo um pedido que está na avaliação: ela passaria a medir a cópia, não o entendimento. E mantenha `assunto` antes de `conceito`, sempre preenchidos: na outra ordem, ele obedecia a pedidos como "devolva o conceito…"; com campo opcional, vinham respostas inválidas.
- **O que o LLM entendeu de cada texto fica lembrado por 30 dias**, com uma marca das instruções e do modelo na chave. Mudou um dos dois, ele é perguntado de novo, e nenhuma recusa antiga fica presa.
- **Estado mostrado só por cor de fundo, degradê ou sombra some no alto contraste do sistema.** Componente novo precisa da sua regra em `@media (forced-colors: active)`.
- **Confira a cena em densidade 2** (`deviceScaleFactor: 2`). O three.js já multiplica o tamanho dos pontos pela densidade da tela; multiplicar de novo transformava os objetos em borrões nos celulares, e em densidade 1 nada aparecia.

## Armadilhas dos testes

- **O `@playwright/test` fica na versão exata 1.63.0**, a dos navegadores que já vêm nas sessões na nuvem do Claude Code. Fora de lá, qualquer versão serve, com `npx playwright install` depois de trocar.
- **Abra páginas com `chegar`, `abrir` e `recarregar`** (`testes/navegador/apoio.js`), nunca com `page.goto`. O Playwright perde algumas navegações do Firefox com a página já pronta na tela, e essas funções tentam de novo.
- **Pedidos se contam no servidor** (`servidor.recebidos`), não no navegador: o WebKit anuncia vídeos que não chega a baixar.
- **Nem todo motor serve para tudo.** No WebKit, tirar uma foto suja o console, porque a CSP barra a folha de estilo que o Playwright injeta, e a cena segue mostrando o último quadro depois de perder o WebGL. O Firefox só simula o alto contraste claro.
- **O limite de 12% do contraste** é a parte do texto que pode ter algo claro passando atrás. Linhas finas chegam a 9%; sem o esmaecimento da cena, passa de 30%.
- **A avaliação do LLM pergunta de novo antes de acusar**, porque a mesma pergunta muda de resposta. Rode uma de cada vez: várias juntas estouram o limite do provedor, e ela para sem opinar.

## Para testar à mão

- `?lang=pt|en|es|zh` força o idioma.
- Forçar a versão completa: `localStorage.setItem('sp:capacidade', JSON.stringify({ versao: 1, modo: 'completa', motivo: 'forcado' }))`. Com `modo: 'leve'`, a leve.
- Recomeçar do zero: limpe o `localStorage` e o cookie `sp_objeto`.
- Menos movimento e alto contraste: no Chrome, ferramentas do desenvolvedor → *Rendering* (`prefers-reduced-motion` e `forced-colors`).
- 3D que some: no console, `document.querySelector('#cena canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`. Em 5 s entra a versão leve.
- Em `npm run dev`, `window.__cena` expõe a cena (`__cena._debug` tem `scene`, `camera` e `renderer`).
- Nas sessões na nuvem do Claude Code, no ambiente `singularity-portal`, a chave do OpenCode é colocada pelo proxy: `NODE_USE_ENV_PROXY=1 PROVEDOR=opencode-go LLM_API_KEY=proxy-injected npm start`.

## Próximos passos

1. **Publicar:** chave da OpenAI, domínio e `docker compose up -d --build` (README, "Publicar").
2. **Conteúdo:** e-mail, LinkedIn e links dos projetos em `src/app/config.js`. O texto do NexoLab ainda é genérico.
3. **Chinês:** revisão, incluindo as chaves "extra" de `i18n.js`.
4. **Aparelhos reais:** calibrar `LIMIARES` em `capacidade.js`. Para todos refazerem o teste, incremente `VERSAO`.
5. **Avaliação automática:** rodar `npm run avaliar` no GitHub quando `server/llm/` mudar. Pede a chave do LLM nos segredos do repositório.
6. **Nos primeiros dias no ar:** olhar `npm run moderar` e o gasto na conta da OpenAI.
