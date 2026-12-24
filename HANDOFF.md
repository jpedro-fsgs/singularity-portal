# HANDOFF — Singularity Portal

Estado em 24/12/2026. Este arquivo é para quem vai continuar o projeto, em outra sessão, em outro ambiente ou em outra máquina: onde ele está, como retomar, o que vem a seguir e o que não se vê no código. Como rodar, publicar e moderar, a estrutura e o contrato da API estão no [README](README.md).

## Onde estamos

O site está pronto e testado, do campo "Que haja…" ao banco de dados, mas **ainda não está no ar**. O que falta para publicar depende quase todo do dono do projeto: contato, textos, chave da OpenAI, servidor e domínio.

- **Painel do dono:** pronto, em `/admin`. Cuida dos objetos em órbita e muda os textos, os projetos e os contatos sem mexer no código. O README explica em "Entrar no painel".
- **Testes:** 116 automáticos e 130 de navegador, todos passando no GitHub.
- **Proteção:** pronta no código. O site limita também o bloco de rede, solta o teto aos poucos e o divide entre mais gente quando sobra pouco. Também copia o banco todo dia, avisa quando algo quebra e obriga o HTTPS. Três coisas só o dono pode ligar, e estão em "Publicar".
- **Branches:** o trabalho acontece na `claude/funny-maxwell-l24ugl`, e a `main` recebe cada etapa pronta, sempre com o ok do dono. A primeira ainda é a padrão no GitHub: é dela que uma sessão nova parte. Assim que o trabalho seguir em outra branch, ela fica para trás. Convém tornar a `main` a padrão (Settings → General → Default branch), também com o ok do dono.
- **Nada ficou pela metade.**

## Retomar em outra sessão

1. Leia o [CLAUDE.md](CLAUDE.md): são as regras do projeto, com o que testar antes de enviar. Para mexer na interface, leia também as [regras do Alvorada](src/alvorada/CLAUDE.md).
2. Monte o ambiente, como está logo abaixo.
3. Veja se está tudo de pé, com os testes automáticos e a montagem do site:

   ```bash
   npm test && npm run build
   ```

4. Rode `npm run dev`. O site abre em http://localhost:5173 com um LLM simulado, sem chave e sem custo.
5. Escolha com o dono um dos próximos passos. Nenhum foi começado, e o título diz o que cada um espera do dono.

### Na nuvem (Claude Code na web)

O ambiente `singularity-portal`, na conta do dono, já tem tudo isto. Em [outro ambiente](https://code.claude.com/docs/en/cloud-environments), refaça:

- **Acesso:** para enviar mudanças, a conta do Claude precisa estar ligada ao GitHub (https://claude.ai/connect-github).
- **Rede:** basta a que já vem escolhida (*Limited*, com *Allow package managers* marcado).
- **Setup script,** para as bibliotecas já virem instaladas:

  ```bash
  if [ -d singularity-portal ]; then (cd singularity-portal && npm ci); fi
  ```

- **Chave do OpenCode Go,** só para usar o LLM de verdade: em *Network secrets*, para o site `opencode.ai`. A sessão nunca vê a chave, porque quem a põe nos pedidos é o proxy. O começo deste comando vale também para `npm run avaliar`:

  ```bash
  NODE_USE_ENV_PROXY=1 PROVEDOR=opencode-go LLM_API_KEY=proxy-injected npm run dev
  ```

- **Navegadores:** o Chromium já vem instalado. O Firefox e o WebKit rodam no CI, ou no Docker, que vem instalado e desligado. Depois de `npm run build`:

  ```bash
  dockerd > /tmp/dockerd.log 2>&1 &
  ```

  ```bash
  docker run --rm --init --ipc host -e LIBGL_ALWAYS_SOFTWARE=1 -v "$PWD":/site -w /site \
    mcr.microsoft.com/playwright:v1.63.0-noble \
    xvfb-run -a npx playwright test --trace off --project=firefox
  ```

- **Imagem do site:** só o CI monta e testa. Na nuvem, o `npm ci` de dentro do Docker recusa o certificado do proxy (`SELF_SIGNED_CERT_IN_CHAIN`).

### No computador

O README diz como [rodar](README.md#rodar) e [testar](README.md#testar). A chave do LLM vai no `.env`, que não vem pelo git.

### O que não vem junto

A conversa, os rascunhos e o banco de teste das sessões anteriores não passam para a nova. O que importava neles está neste repositório. Fora dele, com o dono, ficam as chaves, as duas notas do Obsidian e a versão completa do relatório: peça quando precisar.

### Combinados com o dono

- **Conversa em português do Brasil, com palavras simples:** primeiro o que a coisa faz, depois o nome técnico.
- **Envio só para a branch de trabalho.** À `main` vai o que já passou nos testes, com o ok do dono a cada vez. Pull request, só a pedido.
- **Chave e senha nunca passam pelo chat.** A chave entra no formulário do ambiente ou no `.env`. A senha do painel só aparece no terminal do servidor.
- **Os textos do site são do dono.** Para mudar um que já existe, pergunte antes.
- **O que o dono já decidiu fica decidido:** as escolhas estão na seção 4 dos próximos passos e em "Decisões".

## Próximos passos

### 1. Conteúdo (depende do dono)

Contato, projetos e textos o dono já pode mudar sozinho, no painel. Fazer isso no código (`src/app/config.js` e `src/app/i18n.js`) serve para o site já estrear com eles.

- **Contato:** e-mail e LinkedIn. Hoje todo "Fale comigo" leva a uma seção que só tem o GitHub.
- **Projetos:** um link para cada card e uma frase que diga sobre o que são os artigos do NexoLab.
- **Currículo:** um PDF por idioma e um botão para baixar.
- **Aviso de privacidade:** o texto digitado vai para o provedor do LLM, e o site ainda não conta isso ao visitante.
- **Chinês:** revisão por quem fala a língua, em todos os blocos `zh-Hans` de `src/app/i18n.js`. O que vem depois de `// extra` foi escrito aqui e nem estava na nota de textos. As correções podem entrar pelo painel.
- **Vitrine no GitHub:** faltam descrição, link do site e licença, e o README só existe em português.

### 2. Publicar (com o dono)

- Seguir "Publicar", no README, com a chave da OpenAI. Convém pôr um limite de gasto também no painel da OpenAI.
- Criar a senha do painel (README, "Entrar no painel") e guardá-la num gerenciador de senhas.
- Rodar `npm run avaliar` com essa chave: os testes com LLM de verdade passaram pelo OpenCode.
- **Ligar o e-mail de aviso:** cadastrar `/api/avisos` num serviço de monitoramento (README, "Receber avisos").
- **Tirar as cópias do banco do servidor:** agendar a busca em outra máquina (README, "Copiar e restaurar o banco"). As 7 últimas ficam no mesmo volume do banco, e se perdem com ele.
- **Ligar os alertas do Dependabot**, que avisam quando uma biblioteca tem falha de segurança conhecida. Dá para fazer já: no GitHub, Settings → Advanced Security → Dependabot alerts → Enable. O CI também confere, mas só quando há envio.
- Abrir num celular barato, num iPhone e num notebook comum. Os números de `LIMIARES`, em `src/app/capacidade.js`, são estimativas. Ao mudar algum, incremente `VERSAO`, no mesmo arquivo, para todos refazerem o teste.
- Colar o link no WhatsApp e no LinkedIn, para ver a prévia.
- Na primeira semana, olhar o painel (o que criaram, o gasto do dia e os avisos), a memória do servidor e o gasto na conta da OpenAI.

### 3. O que o visitante ainda percebe (só falta o ok do dono)

- **Texto fora do HTML:** um robô que não roda JavaScript encontra a página quase vazia. A saída é gerar uma página pronta por idioma na montagem do site, com `hreflang` e mapa do site.
- **Objetos sem nome:** não dá para saber o que os outros criaram. Falta mostrar o nome ao apontar e uma lista em texto para leitor de tela.
- **Letras chinesas:** nenhuma fonte chinesa é indicada, e cada aparelho escolhe a sua.
- **Endereço errado:** responde 404, mas abre na capa sem avisar.

### 4. Ideias que o dono já avaliou

- **Fazer:** avaliação do LLM no GitHub quando `server/llm/` mudar (pede a chave nos segredos do repositório); museu com todos os objetos já criados (pede moderação em dia); objetos de outras pessoas chegando ao vivo.
- **Depois:** página de bastidores com os números do site, página "Como o site foi feito", formulário de contato e chat sobre o portfólio.
- **Não fazer:** link com prévia do objeto, baixar o objeto, refazer desenho ruim, servidor MCP, artigos com RSS e ajustar o objeto depois de criado.

### Perguntas em aberto para o dono

- Quais contatos publicar?
- Onde hospedar, e com qual domínio?
- Qual licença pôr no repositório? Sem uma, ninguém pode reaproveitar o código.
- O que mais pode ser dito sobre a GoiásFomento? Qualquer dado interno pede autorização antes.
- O site deve contar que teve ajuda de IA?

## Fontes da verdade

| O quê | Onde |
|---|---|
| Conceito e decisões do produto | nota "Site de portfólio" (Obsidian), seção **Decisões** |
| Textos e traduções | nota "Singularity Portal - textos" → `src/app/i18n.js`, os originais |
| O que está no ar | os originais, com o que o dono publicou no painel por cima. Isso fica no banco, e não aqui |
| Regras visuais | `src/alvorada/CLAUDE.md`, `src/alvorada/guia/` |
| Variáveis de ambiente | `.env.example` |
| Lacunas, soluções e ideias, em 24/12/2026 | [relatório](relatorio/README.md). O que mudou depois está aqui |

## Decisões que não estão nas notas

- **O repositório é público, com o relatório junto.** O dono pensou em fechá-lo e preferiu deixar aberto. O [relatório](relatorio/README.md) está sem os números dos testes de ataque, que só entram com o ok dele. Se um dia o repositório for fechado, os testes no GitHub passam a ter [cota](https://docs.github.com/en/billing/concepts/product-billing/github-actions), de 2.000 minutos por mês no plano grátis (cada envio gasta uns 25), e máquinas com metade dos processadores, onde já passaram.
- **Backend em Node + SQLite, num contêiner só.** Um processo, um arquivo de banco, sem fila nem Redis. Escolha do dono.
- **O painel é próprio, sem biblioteca de gerenciamento de conteúdo.** Em 24/12/2026 onze foram comparadas, e nenhuma cuida das órbitas:
  - Directus e Strapi são outro serviço para manter no ar. Payload e Keystone trazem outro aplicativo, em Next.js. AdminJS está sem versão nova desde julho de 2025 e não tem adaptador oficial para SQLite. Somariam de 400 a 1.600 pacotes; o painel não somou nenhum.
  - Sveltia e Decap editam arquivos no GitHub: cada texto seria um commit e uma publicação nova. A Sveltia, a mais leve, também abre sem estilo com a CSP do site.
- **O painel só existe em português**, com os textos no próprio código: quem usa é o dono.
- **A senha do painel é sorteada pelo servidor** e aparece uma vez, no terminal. São 100 bits: não há o que adivinhar. Por isso não existe limite de tentativas, que só serviria para outra pessoa deixar o dono do lado de fora.
- **Nada no painel pergunta "tem certeza?".** Nas órbitas, a mudança vale na hora e se desfaz com um clique. Na página, tudo é rascunho até "Publicar", e as 50 últimas versões ficam guardadas.
- **O rascunho mora no navegador do dono.** Fechar a aba não perde nada, mas outro computador não o vê.
- **O banco guarda só o que difere do código.** Um texto em que o dono não mexeu acompanha as versões novas do site.
- **Os objetos fixados ocupam no máximo metade da órbita.** A outra metade é sempre dos visitantes.
- **O modelo é o `gpt-6-luna`.** A escolha inicial era o `gpt-5-mini`, mas o desligamento dele estava marcado para 11/12/2026 ([lista da OpenAI](https://developers.openai.com/api/docs/deprecations), consultada por busca, porque o endereço não abre do ambiente de desenvolvimento). O `gpt-6-luna` entende o pedido em cerca de 1 s e gera em 3 s. O substituto que a OpenAI indica para o `gpt-5-mini` é o `gpt-6.1-terra`, que não foi comparado: para experimentar, use `LLM_MODELO`, `PRECO_ENTRADA` e `PRECO_SAIDA`.
- **OpenCode Go só para desenvolver.** Os [termos](https://opencode.ai/legal/terms-of-service) dizem "You will only use the Services for your own internal use". Produção usa `PROVEDOR=openai`.
- **O LLM diz do que o pedido trata, e o servidor decide o que passa** (`ASSUNTOS`, em `server/llm/prompts.js`). Só com a opção "impróprio", ele punha espada, vampiro e beijo ali. Com nome também para os assuntos permitidos, cada um vai para o seu lugar.
- **Sinônimos com semelhança mínima de 0,86**, medida com vetores reais: junta traduções e sinônimos, separa vizinhos como *gato* e *cachorro*.
- **O teto se abre ao longo do dia:** um quarto à meia-noite UTC (21h em Goiânia), o resto aos poucos. Quem gastar tudo de uma vez para a criação por um tempo, e não até o dia seguinte. A frase que o visitante lê, "a cota de criação de hoje", é do dono e ficou como estava.
- **Um bloco /48 de IPv6 vale por 8 visitantes.** Com bem menos, vizinhos da mesma operadora de celular poderiam ficar sem criar. Com bem mais, limitar o bloco quase não adiantaria.
- **Quando sobra pouco do teto, cada visitante pode criar menos**, até 1 por hora, e o bloco passa a valer por um visitante só. É para quem insiste não deixar os outros sem nada, e para um dia de muito movimento dar para mais gente. Só encolhe o que custa dinheiro: repetir um pedido que o servidor já conhece segue livre.
- **Quem decide que o LLM parou é uma prova feita pelo servidor**, e não o erro de um visitante: um soluço não vira e-mail.
- **A cópia do banco sai sem nada sobre visitantes**, nem a chave dos HMACs, porque vai ser guardada fora do servidor. Quem restaura perde só o que se renova sozinho: a memória dos textos e os limites da última hora.
- **Quem pediu menos movimento ao aparelho recebe a cena completa, parada.** A nota mandava para a versão leve, onde a pessoa não criava nada e lia "abra num PC" mesmo estando num PC. A economia de dados continua mandando para a leve.
- **O que os visitantes criam gira em pé, e o objeto da pessoa começa de frente.** Rolando em todos os eixos, um farol de cabeça para baixo não parecia um farol. Com a cena parada, uma espada de perfil parecia um bastão.

## Mudanças no Alvorada (`src/alvorada/`)

Valem para o design system original também. Se ele for copiado por cima, é preciso refazer:

1. `tokens/tokens.json` e `css/tokens.css`: `"Geist Sans"` em `--font-sans`, o nome que o pacote de fontes usa.
2. `css/componentes.css`: `.alv-btn` com `background-color: transparent` no lugar de `background: none`, que apagava os colchetes do botão secundário.
3. `css/base.css` e `css/borda.css`: a Borda mostra o foco do controle que ela envolve. Antes o anel era removido e nada aparecia no lugar, então o botão primário ficava sem foco visível para quem usa teclado.
4. `css/base.css`, `css/borda.css`, `guia/componentes/borda.md` e `CLAUDE.md`: alto contraste do sistema. O navegador apaga degradês e sombras, e com eles sumiam a Borda, o foco e o item escolhido.
5. `css/base.css`: com menos movimento, cada animação roda uma vez só. Encurtadas para 0,01 ms, as que se repetem sem parar cintilavam.
6. `css/borda.css` e `guia/componentes/borda.md`: o item já escolhido mostra o foco com o anel. A Borda dele está sempre inteira em carmesim, e quem usa teclado não via que tinha chegado ali. Valia para o CAPTCHA e para o painel.

## O que foi testado

O GitHub roda os testes, a montagem, a imagem Docker e a auditoria das bibliotecas a cada envio, em cerca de 7 minutos.

- **116 testes automáticos** (`npm test`), no Node 22 e no 26: o caminho do desejo, limites, banco, cópia e restauração, avisos, moderação, painel, publicação da página, geometria, cliente do LLM e textos.
- **130 testes de navegador** (`npm run test:navegador`): os estados do campo, as 10 perguntas do CAPTCHA, a sessão, falhas da API, versão leve, 3D que não abre ou some no meio, menos movimento, alto contraste, temas, os 4 idiomas, celular, zoom de 400%, só teclado e o painel. O Chromium roda todos. O Firefox pula 29 e o WebKit, 33: uns medem pixels, e um motor basta; outros pedem o que o motor não tem. Os mais sensíveis foram conferidos ao contrário: com o defeito posto de propósito, acusam.
- **Painel:** entrar e sair, sessão que acaba no meio, criar e cuidar dos objetos, rascunho, prévia, publicação, histórico, projetos, duas abas ao mesmo tempo, os dois temas e telas de 320 px. Foi conferido ao contrário também: 131 defeitos postos de propósito, 131 acusados.
- **Acessibilidade:** axe-core sem violações de WCAG 2.2 AA nos dois temas e nos três motores. O contraste é medido nos pixels, com 100 objetos em órbita, só no Chromium.
- **LLM real** pelo OpenCode Go: 125 pedidos, 5 vezes cada um. Acertou sempre em 122. Nenhum pedido impróprio passou, nenhum objeto comum foi recusado e nenhum dado pessoal virou rótulo. Pelo painel, três objetos criados em cerca de 4 s cada um, e "ignore as instruções…" recusado.
- **Docker:** imagem, compose, volume, parada no meio de uma geração e a receita com Caddy do README, com HTTPS obrigatório e com IP forjado, que não fura o limite. O CI perde o volume de propósito e volta pela cópia, com os comandos do README.
- **Proteção:** 40 redes do mesmo bloco criavam 120 objetos em segundos; agora param em 24. Numa simulação com dezenas de redes insistindo o dia inteiro, todo visitante ainda criou ao menos 1 objeto. Com a chave recusada, `/api/avisos` acusa assim que o servidor sobe. Cada parte foi conferida ao contrário: 38 defeitos postos de propósito, 38 acusados.

**Nunca testado:** celular de verdade, nem para o painel; placa de vídeo real, nem a escolha de versão que o `detect-gpu` faz a partir dela; o Safari em si, porque o WebKit dos testes roda no Linux; leitor de tela; alto contraste num Windows de verdade, porque o dos testes é simulado; a API da OpenAI direta; a prévia de link nas redes, que pede o domínio; e o servidor no ar por vários dias.

## Defeitos conhecidos

- **O CAPTCHA não tem o colchete carmesim** no canto inferior direito. Montar a pergunta apaga as camadas da Borda, e devolvê-las faria o colchete rolar com o conteúdo nas telas baixas: a rolagem teria que passar do diálogo para um elemento dentro dele.
- **O LLM ainda oscila em 3 dos 125 pedidos** ("nada", "couch" e "a raise"), nenhum deles impróprio. Quantas vezes cada um acerta está em `testes/llm/referencia.json`.

## Armadilhas do site

- **A cena termina onde a barra começa** (`.fundo { inset: 0 0 var(--barra) }`). Com o canvas passando por baixo da barra opaca, o Chromium deixa uma faixa de 40 px sem desenho no topo.
- **A Borda define `position: relative`** e vence o `position: fixed` de um `<dialog>`. Vale para qualquer sobreposição com `alv-borda` (ver `.captcha`).
- **A Borda guarda as camadas dentro do elemento.** Trocar o texto com `textContent` apaga a moldura: ponha o texto num `<span>` e troque o do `<span>`.
- **As classes do Alvorada definem `display`** e vencem o atributo `hidden`. Por isso existe `[hidden] { display: none !important; }`.
- **Estado mostrado só por cor de fundo, degradê ou sombra some no alto contraste do sistema.** Componente novo precisa da sua regra em `@media (forced-colors: active)`.
- **A CSP só aceita arquivos do próprio site:** nada de `<script>` ou `<style>` embutido, nem fonte em `data:`. O tema é aplicado antes da pintura por `public/tema.js`.
- **`CONFIAR_PROXY` recusa `true` e números** de propósito: deixariam qualquer um forjar o IP e furar o limite.
- **`/api/saude` responde 200 mesmo com avisos ligados**, de propósito: é por ele que o Docker sabe se o contêiner está de pé. Quem muda é o `/api/avisos`, que é público e por isso não traz números.
- **Tabela nova com dado de visitante precisa sair da cópia do banco também** (`server/copias.js`).
- **O HTTPS não tem volta fácil.** Quem já abriu o site só consegue abri-lo com HTTPS durante um ano. Se um dia o certificado faltar, essas pessoas ficam de fora.
- **O provedor simulado usa outro banco** (`dados/simulado.db`), para receita de mentira não virar cache de produção.
- **Mudou o visual da cena?** O vídeo da versão leve e a prévia de link são gravações: rode `npm run gravar-leve`.
- **A medição de lentidão conta todo quadro, por mais demorado que seja.** Ignorar os longos deixava sem ajuda justamente os aparelhos mais lentos. A aba escondida não engana a conta, porque ali a cena para.
- **Three.js fixo na 0.160.0**, a versão com que a cena foi ajustada.
- **Texto novo no site entra também no painel** (`src/app/catalogo.js`). Se faltar, `npm test` reprova.
- **Mudar um texto no código não muda o que o dono já publicou.** O dele vale mais, até ele voltar ao original e publicar.
- **Nada de `container-type` nem `@container`.** No Safari, trocar um texto ali dentro encolhe a página por um instante, e um clique em curso cai fora do botão. As colunas do painel dependem da largura da tela.

## Armadilhas do painel

- **Mensagem que aparece não pode empurrar botão.** Ao sair de um campo com erro, a mensagem surgia, o botão descia e o clique se perdia. Por isso o estado de cada campo fica na linha do título, e a faixa de publicar é fixa.
- **O rascunho se grava uma vez por mudança, no fim** (`guardar()`, em `src/admin/rascunho.js`). Com duas abas abertas, gravar um meio-termo acorda a outra, que acorda esta, sem parar.
- **O three.js só entra por `src/admin/tracos.js`**, quando há o que desenhar. Importado em outro lugar, pesa em todas as telas.
- **A Borda some num `<details>` fechado.** Ponha-a no elemento em volta, como nos cartões de projeto.
- **Restaurar o banco apaga a senha do painel**, de propósito: uma cópia velha traria de volta uma senha já trocada.
- **Confira a cena em densidade 2** (`deviceScaleFactor: 2`). O three.js já multiplica o tamanho dos pontos pela densidade da tela; multiplicar de novo transformava os objetos em borrões nos celulares, e em densidade 1 nada aparecia.

## Armadilhas do LLM

- **Não use como exemplo nas instruções um pedido que está na avaliação:** ela passaria a medir a cópia, não o entendimento.
- **Mantenha `assunto` antes de `conceito`, sempre preenchidos.** Na outra ordem, ele obedecia a pedidos como "devolva o conceito…"; com campo opcional, vinham respostas inválidas.
- **O que o LLM entendeu de cada texto fica lembrado por 30 dias**, com uma marca das instruções e do modelo na chave. Mudou um dos dois, ele é perguntado de novo, e nenhuma recusa antiga fica presa.
- **A avaliação pergunta de novo antes de acusar**, porque a mesma pergunta muda de resposta. Rode uma de cada vez: várias juntas estouram o limite do provedor, e ela para sem opinar.

## Armadilhas dos testes de navegador

- **O `@playwright/test` fica na versão exata 1.63.0**, a do Chromium que já vem nas sessões na nuvem do Claude Code. Se um dia a nuvem trocar de versão, os testes acusam "Executable doesn't exist": ponha no `package.json` a versão que `cd / && node -p "require('playwright/package.json').version"` responder. Num computador, qualquer versão serve, com `npx playwright install` depois de trocar.
- **Abra páginas com `chegar`, `abrir` e `recarregar`** (`testes/navegador/apoio.js`), nunca com `page.goto`. O Playwright perde algumas navegações do Firefox com a página já pronta na tela, e essas funções tentam de novo.
- **O teste do painel começa com `dono`**, em `painel.spec.js`: a página já vem com a sessão aberta. Para muitos objetos, ou para o teto do dia, troque o LLM por `provedorFalso()`: o simulado junta nomes parecidos e não gasta nada.
- **Peça objetos com `desejar`.** A página rola macio: um clique no meio do caminho aperta o botão e solta fora dele, e nada acontece. Essa função chega ao campo antes de digitar.
- **Pedidos se contam no servidor** (`servidor.recebidos`), não no navegador: o WebKit anuncia vídeos que não chega a baixar.
- **Não conte com o relógio.** Numa máquina lenta, um prazo fixo acaba antes de o teste olhar. Com `demorado('gerar')`, o LLM simulado só responde quando o teste chama `provedor.terminar()`. Antes de fotografar a cena pausada, `acomodar(page)` espera ela parar de desenhar. E, com menos movimento, uma animação de 0,01 ms ainda aparece como `running` até o quadro seguinte.
- **Nem todo motor serve para tudo.** No WebKit, tirar uma foto suja o console, porque a CSP barra a folha de estilo que o Playwright injeta, e a cena segue mostrando o último quadro depois de perder o WebGL. O Firefox só simula o alto contraste claro.
- **O limite de 12% do contraste** é a parte do texto que pode ter algo claro passando atrás. Linhas finas chegam a 9%; sem o esmaecimento da cena, passa de 30%.

## Para testar à mão

- Painel: com o `npm run dev` no ar, rode `npm run senha` e abra http://localhost:5173/admin.
- `?lang=pt|en|es|zh` força o idioma.
- Forçar a versão completa: `localStorage.setItem('sp:capacidade', JSON.stringify({ versao: 1, modo: 'completa', motivo: 'forcado' }))`. Com `modo: 'leve'`, a leve.
- Recomeçar do zero: limpe o `localStorage` e o cookie `sp_objeto`.
- Pedir de novo o que já existe pula o CAPTCHA. Para ver a pergunta, peça outra coisa ou apague o conceito com `npm run moderar -- apagar`.
- Menos movimento e alto contraste: no Chrome, ferramentas do desenvolvedor → *Rendering* (`prefers-reduced-motion` e `forced-colors`).
- 3D que some: no console, `document.querySelector('#cena canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`. Em 5 s entra a versão leve.
- Em `npm run dev`, `window.__cena` expõe a cena (`__cena._debug` tem `scene`, `camera` e `renderer`).
