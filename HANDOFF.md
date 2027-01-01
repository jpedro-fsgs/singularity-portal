# HANDOFF — Singularity Portal

Estado em 01/01/2027. Este arquivo é para quem vai continuar o projeto, em outra sessão, em outro ambiente ou em outra máquina: onde ele está, como retomar, o que vem a seguir e o que não se vê no código. Como rodar, publicar e moderar, a estrutura e o contrato da API estão no [README](README.md).

## Onde estamos

O site está pronto e testado, do campo "Que haja…" ao banco de dados, mas **ainda não está no ar**. O que falta para publicar depende quase todo do dono do projeto: contato, textos, chave do LLM, servidor e domínio.

- **Site:** o objeto novo surge numa tela só dele, se apresenta e vai até a órbita. Cada pessoa pode ter até 5 em órbita. Todos veem as mesmas órbitas, cada um de um ponto sorteado. Dá para ver o nome de cada objeto, ir até ele e acompanhar a órbita. Quem volta é recebido conforme o número de visitas, e o site lembra o objeto da pessoa.
- **Painel do dono:** pronto, numa porta só dele, sem senha: só abre na própria máquina e pelo Tailscale. Cuida dos objetos em órbita, escolhe o LLM (serviço, chave e modelo) e muda o nome do dono, os textos, os projetos e os contatos sem mexer no código. Nos textos, a IA sugere o que dizer e traduz para os outros idiomas. Também liga e desliga os CAPTCHAs, e a IA cria outros a partir de uma descrição. Essa IA usa a chave do OpenCode Go, que **falta pôr** (README, "A IA do painel"). O README explica em "Abrir o painel".
- **Aviso de privacidade:** pronto, em `/privacidade`, nos 4 idiomas. Diz o que o site guarda, por quanto tempo e para onde vai, e mostra e apaga o que ele lembra de quem está lendo. No painel, o dono muda os textos e a ordem, esconde seções e cria outras. Falta ele ler e decidir três coisas, listadas em "Conteúdo".
- **Buscadores:** o servidor entrega cada página já escrita, num endereço por idioma (`/`, `/en`, `/es`, `/zh`), com `hreflang`, `robots.txt` e mapa do site. O que o dono publica entra na hora.
- **Testes:** 227 automáticos e 310 de navegador.
- **Proteção:** pronta no código. O site limita também o bloco de rede, solta o teto aos poucos e o divide entre mais gente quando sobra pouco. Também copia o banco todo dia, avisa quando algo quebra e obriga o HTTPS. Três coisas só o dono pode ligar, e estão em "Publicar".
- **Branches:** desde 30/12/2026, o trabalho acontece na `develop`, e a `main` recebe cada etapa pronta, depois que os testes passam no GitHub e com o ok do dono. A `main` é a padrão no GitHub: uma sessão nova parte dela, e precisa trocar para a `develop`. Para começar, e para ver o que ainda não foi à `main`:

  ```bash
  git fetch origin && git switch develop && git pull --ff-only
  ```

  ```bash
  git log --oneline origin/main..origin/develop
  ```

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
  docker run --rm --init --ipc host -e CI=1 -e LIBGL_ALWAYS_SOFTWARE=1 -v "$PWD":/site -w /site \
    mcr.microsoft.com/playwright:v1.63.0-noble \
    xvfb-run -a -s "-screen 0 1280x1024x24 -screen 1 1280x1024x24" \
    npx playwright test --trace off --project=firefox
  ```

  Sem o Docker também dá: na mesma imagem, cada navegador vem numa camada só dele, de uns 110 MB, dentro de `ms-playwright/`. Baixe a camada pela API do registro, extraia e aponte `PLAYWRIGHT_BROWSERS_PATH` para a pasta. O resto do comando é igual. O WebKit ainda pede bibliotecas do sistema (`npx playwright install-deps webkit`).

- **Imagem do site:** só o CI monta e testa. Na nuvem, o `npm ci` de dentro do Docker recusa o certificado do proxy (`SELF_SIGNED_CERT_IN_CHAIN`).

### No computador

O README diz como [rodar](README.md#rodar) e [testar](README.md#testar). A chave do LLM vai no `.env`, que não vem pelo git, ou no painel, que a guarda no banco.

### O que não vem junto

A conversa, os rascunhos e o banco de teste das sessões anteriores não passam para a nova. O que importava neles está neste repositório. Fora dele, com o dono, ficam as chaves, as duas notas do Obsidian e a versão completa do relatório: peça quando precisar.

### Combinados com o dono

- **Conversa em português do Brasil, com palavras simples:** primeiro o que a coisa faz, depois o nome técnico.
- **Envio só para a `develop`.** À `main` vai o que já passou nos testes, com o ok do dono a cada vez. Pull request, só a pedido.
- **Chave nunca passa pelo chat.** Ela entra no formulário do ambiente, no `.env` ou no painel.
- **Os textos do site são do dono.** Para mudar um que já existe, pergunte antes.
- **O que o dono já decidiu fica decidido:** as escolhas estão na seção 4 dos próximos passos e em "Decisões".

## Próximos passos

### 1. Conteúdo (depende do dono)

Nome, contato, projetos e textos o dono já pode mudar sozinho, no painel. Fazer isso no código (`src/app/config.js` e `src/app/i18n.js`) serve para o site já estrear com eles.

- **Contato:** e-mail e LinkedIn. Hoje todo "Fale comigo" leva a uma seção que só tem o GitHub.
- **Projetos:** um link para cada card e uma frase que diga sobre o que são os artigos do NexoLab.
- **Currículo:** um PDF por idioma e um botão para baixar.
- **Aviso de privacidade:** a página existe, e os textos são uma proposta. Ele muda o que quiser em Página → Privacidade, e o que faltar vira uma seção nova, como quem hospeda o site. Três decisões são dele:
  - **Um e-mail de contato.** O aviso manda falar com o dono para tirar um objeto de órbita ou pedir algo sobre os dados. Hoje só há o GitHub, que pede conta. Quem é pequeno pode não ter encarregado de dados, mas precisa de um canal para isso (Resolução CD/ANPD nº 2/2022, art. 11).
  - **Contar as visitas sem pedir antes.** Hoje o cookie nasce na chegada, e quem não quer desliga. O guia de cookies da ANPD aceita isso em alguns casos, com aviso e jeito fácil de recusar. A regra europeia é mais dura e pede permissão antes. Se o dono preferir perguntar, o lugar é a linha do rodapé (`src/app/recepcao.js`).
  - **Mostrar o nome do serviço de LLM.** O aviso diz "Quem lê hoje: OpenAI", por exemplo. O modelo e o endereço não aparecem.
  - Nada disso é parecer jurídico. Os sites do governo não abrem no ambiente de desenvolvimento: a lei e as normas foram lidas por resultados de busca. Antes de publicar, vale conferir na fonte ou com um advogado.
- **Frases de recepção:** as do pedido do dono estão lá, e as que completam cada lista foram escritas aqui. Ele muda em Página → Recepção, com prévia de qualquer visita.
- **CAPTCHAs e ritual:** os textos novos (`CAPTCHA`, `ritual`, `gestos` e a resposta aos proibidos, em `src/app/i18n.js`) foram escritos aqui. O dono pode mudar todos no painel.
- **Chinês:** revisão por quem fala a língua, em todos os blocos `zh-Hans` de `src/app/i18n.js`. O que vem depois de `// extra` foi escrito aqui e nem estava na nota de textos. O aviso de privacidade, inteiro, também foi. As correções podem entrar pelo painel, e o que a IA traduzir lá pede a mesma revisão.
- **Vitrine no GitHub:** faltam descrição, link do site e licença, e o README só existe em português.

### 2. Publicar (com o dono)

- Seguir "Publicar", no README. A chave do LLM entra no `.env` ou, com o site já de pé, pelo painel. O site foi ajustado com o `gpt-6-luna`, da OpenAI. Convém pôr um limite de gasto também no site do serviço.
- Ligar o painel ao Tailscale (README, "Abrir o painel") e conferir de fora da rede que `/admin`, no domínio do site, responde 404. O proxy só aponta para a porta 3000.
- Conferir se o que fica na frente do site (Nginx, Cloudflare) não anota o IP de quem visita, ou contar isso no aviso de privacidade (README, "Publicar"). O Caddy, como está lá, não anota.
- Rodar `npm run avaliar` com essa chave, num computador, porque a imagem do site não leva os testes. Os que já foram feitos com LLM de verdade passaram pelo OpenCode.
- **Ligar o e-mail de aviso:** cadastrar `/api/avisos` num serviço de monitoramento (README, "Receber avisos").
- **Tirar as cópias do banco do servidor:** agendar a busca em outra máquina (README, "Copiar e restaurar o banco"). As 7 últimas ficam no mesmo volume do banco, e se perdem com ele.
- **Ligar os alertas do Dependabot**, que avisam quando uma biblioteca tem falha de segurança conhecida. Dá para fazer já: no GitHub, Settings → Advanced Security → Dependabot alerts → Enable. O CI também confere, mas só quando há envio.
- Abrir num celular barato, num iPhone e num notebook comum. Os números de `LIMIARES`, em `src/app/capacidade.js`, são estimativas. Ao mudar algum, incremente `VERSAO`, no mesmo arquivo, para todos refazerem o teste.
- Cadastrar o domínio no Google Search Console e enviar o `/sitemap.xml` (README, "Publicar").
- Colar o link no WhatsApp e no LinkedIn, para ver a prévia.
- Na primeira semana, olhar o painel (o que criaram, o gasto do dia e os avisos), a memória do servidor e o gasto na conta do serviço de LLM.

### 3. O que o visitante ainda percebe (só falta o ok do dono)

- **Letras chinesas:** nenhuma fonte chinesa é indicada, e cada aparelho escolhe a sua.
- **Endereço errado:** responde 404, mas abre na capa sem avisar.

### 4. Ideias que o dono já avaliou

- **Fazer:** avaliação do LLM no GitHub quando `server/llm/` mudar (pede a chave nos segredos do repositório); museu com todos os objetos já criados (pede moderação em dia); objetos de outras pessoas chegando ao vivo.
- **Depois:** página de bastidores com os números do site, página "Como o site foi feito", formulário de contato e chat sobre o portfólio.
- **Não fazer:** link com prévia do objeto, baixar o objeto, refazer desenho ruim, servidor MCP, artigos com RSS e ajustar o objeto depois de criado.

### Perguntas em aberto para o dono

- Quais contatos publicar?
- As visitas contam sozinhas, como hoje, ou só com permissão?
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

### Do projeto

- **O repositório é público, com o relatório junto.** O dono pensou em fechá-lo e preferiu deixar aberto. O [relatório](relatorio/README.md) está sem os números dos testes de ataque, que só entram com o ok dele. Se um dia o repositório for fechado, os testes no GitHub passam a ter [cota](https://docs.github.com/en/billing/concepts/product-billing/github-actions), de 2.000 minutos por mês no plano grátis (cada envio gasta uns 25), e máquinas com metade dos processadores, onde já passaram.
- **Backend em Node + SQLite, num contêiner só.** Um processo, um arquivo de banco, sem fila nem Redis. Escolha do dono.
- **A cópia do banco sai sem nada sobre visitantes**, nem a chave dos HMACs, nem a chave do LLM, porque vai ser guardada fora do servidor. Quem restaura escolhe o LLM de novo. A contagem das visitas recomeça; o resto se renova sozinho.

### Painel

- **O painel é próprio, sem biblioteca de gerenciamento de conteúdo.** Em 24/12/2026 onze foram comparadas, e nenhuma cuida das órbitas:
  - Directus e Strapi são outro serviço para manter no ar. Payload e Keystone trazem outro aplicativo, em Next.js. AdminJS está sem versão nova desde julho de 2025 e não tem adaptador oficial para SQLite. Somariam de 400 a 1.600 pacotes; o painel não somou nenhum.
  - Sveltia e Decap editam arquivos no GitHub: cada texto seria um commit e uma publicação nova. A Sveltia, a mais leve, também abre sem estilo com a CSP do site.
- **O painel só existe em português**, com os textos no próprio código: quem usa é o dono.
- **O painel não tem senha, por decisão do dono em 30/12/2026.** Quem o protege é a rede: uma porta só dele, que por padrão escuta em `127.0.0.1`, e o Tailscale para os outros aparelhos. A porta pública nem registra as rotas dele. O porteiro (`server/painel/porteiro.js`) é a segunda tranca:
  - confere o IP da conexão, e não o que um cabeçalho diz;
  - confere o nome pelo qual o painel foi chamado. Sem isso, um site qualquer apontaria um domínio dele para `127.0.0.1` e leria o painel pelo navegador do dono (DNS rebinding);
  - recusa o Tailscale Funnel, pelo cabeçalho `Tailscale-Funnel-Request`, que está no código-fonte do Tailscale. Um Funnel de TCP não traz esse cabeçalho e não dá para reconhecer.
- **A porta do painel serve o site também.** A prévia lê o rascunho do navegador, que só existe na mesma origem.
- **O nome do dono é um dado, não um desenho.** A assinatura do site é texto, em Funnel Display 800 e nas proporções dos SVG do Alvorada, que ficaram para as imagens. Só a Lente continua sendo imagem (`lente-*.svg`).
- **Nada no painel pergunta "tem certeza?".** Nas órbitas, a mudança vale na hora e se desfaz com um clique. Na página, tudo é rascunho até "Publicar", e as 50 últimas versões ficam guardadas.
- **O rascunho mora no navegador do dono.** Fechar a aba não perde nada, mas outro computador não o vê.
- **O banco guarda só o que difere do código.** Um texto em que o dono não mexeu acompanha as versões novas do site.
- **Os objetos fixados ocupam no máximo metade da órbita.** A outra metade é sempre dos visitantes.
- **Traduzir é um clique, e não acontece sozinho.** Cada tradução custa, e no meio de uma frase sairia pela metade. A IA só mexe no que ficou para trás: o que o dono escreveu à mão em outro idioma fica como está.
- **Nada que a IA escreve vai ao ar sozinho.** Entra no rascunho, e quem publica é o dono.
- **A tradução promete tanto quanto o português, nem mais nem menos.** Sem uma regra para isso, "não lê o banco" virava "can't read the database" em quase toda tradução, e num aviso de privacidade é promessa demais. A regra (`sistemaDeTraduzir`, em `server/painel/assistente.js`) cita os verbos em português de propósito: das sete redações medidas, só essa acertou nos dois sentidos, 16 vezes em cada uma das 12 frases. Em chinês, "não vê" continua saindo 看不到, que é o jeito natural de dizer.

### LLM

- **O modelo é o `gpt-6-luna`.** A escolha inicial era o `gpt-5-mini`, mas o desligamento dele estava marcado para 11/12/2026 ([lista da OpenAI](https://developers.openai.com/api/docs/deprecations), consultada por busca, porque o endereço não abre do ambiente de desenvolvimento). O `gpt-6-luna` entende o pedido em cerca de 1 s e gera em 3 s. O substituto que a OpenAI indica para o `gpt-5-mini` é o `gpt-6.1-terra`, que não foi comparado: para experimentar, use o painel.
- **O LLM só troca depois de desenhar uma melancia.** Chave errada, modelo que não serve e serviço fora do ar aparecem nesse teste, e não para um visitante. Até lá, vale o de antes.
- **A chave do LLM só vai para o servidor a que pertence.** Mudar o endereço pede a chave de novo. Ela fica no banco, como ficaria no `.env`: quem entra no servidor consegue lê-la, e cifrá-la com outra chave guardada ao lado não mudaria isso.
- **Fora da rede local, só endereço com HTTPS**, para a chave e o pedido do visitante não viajarem abertos.
- **Quatro formatos de API, sem biblioteca** (`server/llm/protocolos.js`): Chat Completions, Responses, Anthropic e Gemini. Com eles entra quase todo serviço que existe. Cada um aceita uma parte diferente do pedido, e o teste descobre qual.
- **OpenCode Go só para desenvolver e para o painel.** Os [termos](https://opencode.ai/legal/terms-of-service) dizem "You will only use the Services for your own internal use". O painel é de uso interno do dono. Quem atende os visitantes é outro serviço, como a OpenAI.
- **A IA do painel nunca usa a chave do site** (`server/painel/ia.js`), por decisão do dono em 31/12/2026: tudo o que a IA faz no painel vai ao OpenCode Go. As exceções são o site que já usa o OpenCode Go e o modo simulado.
- **O LLM diz do que o pedido trata, e o servidor decide o que passa** (`ASSUNTOS`, em `server/llm/prompts.js`). Só com a opção "impróprio", ele punha espada, vampiro e beijo ali. Com nome também para os assuntos permitidos, cada um vai para o seu lugar.
- **Sinônimos com semelhança mínima de 0,86**, medida com vetores reais: junta traduções e sinônimos, separa vizinhos como *gato* e *cachorro*.
- **Quem decide que o LLM parou é uma prova feita pelo servidor**, e não o erro de um visitante: um soluço não vira e-mail.

### Limites

- **O teto se abre ao longo do dia:** um quarto à meia-noite UTC (21h em Goiânia), o resto aos poucos. Quem gastar tudo de uma vez para a criação por um tempo, e não até o dia seguinte. A frase que o visitante lê, "a cota de criação de hoje", é do dono e ficou como estava.
- **Um bloco /48 de IPv6 vale por 8 visitantes.** Com bem menos, vizinhos da mesma operadora de celular poderiam ficar sem criar. Com bem mais, limitar o bloco quase não adiantaria.
- **Quando sobra pouco do teto, cada visitante pode criar menos**, até 1 por hora, e o bloco passa a valer por um visitante só. É para quem insiste não deixar os outros sem nada, e para um dia de muito movimento dar para mais gente. Só encolhe o que custa dinheiro: repetir um pedido que o servidor já conhece segue livre.
- **Trazer de volta o próprio objeto conta como um dos 30 pedidos por hora**, e não como criação: o desenho já está pago.

### Cena e órbitas

- **Quem pediu menos movimento ao aparelho recebe a cena completa, parada.** A nota mandava para a versão leve, onde a pessoa não criava nada e lia "abra num PC" mesmo estando num PC. A economia de dados continua mandando para a leve.
- **O que os visitantes criam gira em pé, e o objeto da pessoa começa de frente.** Rolando em todos os eixos, um farol de cabeça para baixo não parecia um farol. Com a cena parada, uma espada de perfil parecia um bastão.
- **Clicar no vazio não solta o objeto.** Só "soltar" ou Escape: a cena anda, e errar o clique por pouco perderia o que a pessoa acompanhava.
- **Os cinco sólidos de sempre também têm nome**, para o mouse nunca apontar para algo mudo.
- **O nome só some quando o mouse sai de propósito.** Os objetos não param: em 2 segundos de leitura, o objeto já saiu de debaixo do mouse, e o menor tremor da mão fazia o clique cair no vazio. Hoje o nome aguenta 24 px de afastamento, e um vizinho que passe por baixo só toma o lugar depois de 10 px de movimento (`segura()`, em `src/app/acompanhar.js`). Ele também fica pelo menos 3 segundos, por mais longe que o objeto vá: com a câmera acompanhando um, os outros cruzam a tela em 1 segundo. Quando cobre um link, ele sai da frente assim que o mouse chega lá.
- **A câmera anda junto com o objeto acompanhado**, e o deixa no meio do espaço que o texto não ocupa. Só correndo atrás dele, ficava sempre um pouco para trás, e no computador o objeto que a pessoa acabava de criar podia passar o tempo todo apagado atrás do texto. Onde há pouco espaço, ela se afasta, e ele aparece menor.
- **Nos projetos, a câmera se afasta do objeto acompanhado**, que senão passaria grande por trás do texto.
- **A luz da singularidade baixa quando passa atrás do texto.** No vídeo da versão leve isso não dá: ele cresce até ela sair de trás.

- **O lugar de cada objeto é uma conta: órbita (pelo id) e hora do servidor.** Não há nada para sincronizar além do relógio. Se ele ficou para trás, na pausa ou com a aba escondida, a cena alcança aos poucos, ou salta quando passa de 20 s. A rotação do objeto em torno de si é de cada tela, para quem o acompanha ver a frente.
- **O ponto de vista vai de 35° abaixo a 50° acima do plano.** Mais que isso, só se veria o topo dos objetos.
- **No ritual, o resto do sistema quase some,** e o objeto espera fora da última órbita, para nenhum outro passar na frente.
- **Cinco objetos por pessoa**, além das 3 criações por hora. Conta quem tem cookie; quem pediu para não ser contado fica só com o limite por IP.

### CAPTCHAs

- **Um CAPTCHA é um gesto e os textos dele** (`src/app/captchas.js`). A IA escolhe um dos 14 gestos que o site já sabe fazer e escreve o resto, com um desenho de linhas, se couber. Nunca código.
- **Os de só ler e escolher começam desligados** (Teseu, Quarto Chinês, Sonho, Berkeley e Morcego), e os que imitam um CAPTCHA de verdade, ligados.
- **Oito vêm da ficção:** Voight-Kampff (*Blade Runner*), linha de base (*Blade Runner 2049*), porta da nave (*2001*), colher (*Matrix*), 42 (*O Guia do Mochileiro*), leis da robótica (Asimov), Biblioteca de Babel (Borges) e ovelhas elétricas (Philip K. Dick). Os textos são nossos: fazem referência às obras e não copiam falas delas.
- **Todo gesto tem um caminho curto:** quem não consegue segurar o botão responde com um toque, e os controles funcionam pelo teclado.

### Visitas

- **Uma visita nova só conta depois de 30 minutos sem aparecer.** Recarregar a página não aumenta o número nem troca a frase.
- **O topo são as três pessoas que mais vieram, a partir de 10 visitas.** Sem o mínimo, com o site novo, quem voltasse duas vezes já estaria lá. A frase do 42 vale mais que todas.
- **O cookie guarda um código sorteado, por 1 ano**, e o banco, só o HMAC dele. Quem pede para ser esquecido fica com um "não contar" no lugar do código. O banco lembra até 100 mil pessoas. Passou disso, esquece primeiro quem veio uma vez só, para ninguém o encher de visitantes inventados.

### Buscadores e idiomas

- **Quem escreve o HTML é o servidor, não a montagem do site.** O dono publica textos pelo painel, e páginas prontas na montagem ficariam velhas. Cada uma é feita no primeiro pedido e fica na memória até a próxima publicação.
- **Um código só para os dois lados:** `src/app/blocos.js` monta cartões e seções com a `el` que recebe, a do navegador ou a do servidor, que devolve HTML escapado. Um teste compara os dois resultados.
- **O navegador não refaz a página.** O servidor diz no `<html data-idioma>` o idioma que escolheu, e o navegador o segue. Só preenche tudo de novo na prévia do dono e no `npm run dev`.
- **Na raiz vale o idioma do navegador, sem redirecionar.** Ela é o endereço da versão em português, que é a que um robô lê, e indica as outras. Quem a lê em inglês recebe a mesma página de `/en`, com `/en` como endereço oficial.
- **Sem dados estruturados (JSON-LD):** pedem um `<script>` no HTML, que as regras do projeto não aceitam.
- **O `robots.txt` só fecha `/api/`**, para o robô que roda JavaScript não contar visita. O painel nem existe na porta que os robôs veem.

### Aviso de privacidade

- **Ele só diz o que o código faz, e os testes conferem.** `server/testes/privacidade.test.js` compara os textos com os prazos, com o que vai ao LLM, com as colunas do banco e com tudo o que o site guarda no navegador. Tabela, cookie ou prazo novo reprova até alguém reler o aviso.
- **O que muda sozinho vem do servidor:** quem lê os pedidos, quanto um objeto fica em órbita e a data dos textos. Trocar de LLM no painel já troca o nome no aviso.
- **Um serviço só ganha nome quando o endereço é mesmo dele.** Com um endereço escrito à mão, o aviso diz "um serviço de LLM que eu escolhi". Um modelo `:cloud` do Ollama conta como serviço de fora, porque sai do computador do dono.
- **A palavra "anônimo" não aparece.** Um código calculado a partir do IP ou da frase ainda é ligado a uma pessoa enquanto existe, e o aviso o chama do que ele é.
- **Abrir o aviso não conta como visita,** não cria cookie nem adia o esquecimento.
- **As seções que vêm com o site dá para esconder, mas não remover.** Uma delas sem mudança acompanha o código: quando o site passa a guardar outra coisa, o texto muda junto. Removida, não teria como voltar sozinha. As que o dono cria, ele remove.
- **A lista de seções guarda só a ordem e o que aparece,** mais os textos das que o dono criou. Os das seções do código são campos como os outros, para mudar a ordem não congelar o aviso inteiro na versão daquele dia.
- **Quem chega ao campo já sabe que um LLM lê.** A linha abaixo do "Que haja…" some na versão leve, que não manda nada a ninguém.

## Mudanças no Alvorada (`src/alvorada/`)

Valem para o design system original também. Se ele for copiado por cima, é preciso refazer:

1. `tokens/tokens.json` e `css/tokens.css`: `"Geist Sans"` em `--font-sans`, o nome que o pacote de fontes usa.
2. `css/componentes.css`: `.alv-btn` com `background-color: transparent` no lugar de `background: none`, que apagava os colchetes do botão secundário.
3. `css/base.css` e `css/borda.css`: a Borda mostra o foco do controle que ela envolve. Antes o anel era removido e nada aparecia no lugar, então o botão primário ficava sem foco visível para quem usa teclado.
4. `css/base.css`, `css/borda.css`, `guia/componentes/borda.md` e `CLAUDE.md`: alto contraste do sistema. O navegador apaga degradês e sombras, e com eles sumiam a Borda, o foco e o item escolhido.
5. `css/base.css`: com menos movimento, cada animação roda uma vez só. Encurtadas para 0,01 ms, as que se repetem sem parar cintilavam.
6. `css/borda.css` e `guia/componentes/borda.md`: o item já escolhido mostra o foco com o anel. A Borda dele está sempre inteira em carmesim, e quem usa teclado não via que tinha chegado ali. Valia para o CAPTCHA e para o painel.

## O que foi testado

O GitHub roda os testes, a montagem, a imagem Docker e a auditoria das bibliotecas a cada envio, em cerca de 12 minutos.

- **227 testes automáticos** (`npm test`), no Node 22 e no 26: o caminho do desejo, limites, banco, cópia e restauração, avisos, moderação, visitas, painel, escolha do LLM, tradução e sugestão, publicação da página, geometria, os quatro formatos de API, textos, o aviso de privacidade e o que os buscadores leem.
- **310 testes de navegador** (`npm run test:navegador`): os estados do campo, os 25 CAPTCHAs, o ritual, os nomes e a câmera que acompanha um objeto, a recepção, a sessão, falhas da API, versão leve, 3D que não abre ou some no meio, menos movimento, alto contraste, temas, os 4 idiomas, celular, zoom de 400%, só teclado, o aviso de privacidade, o painel e as páginas sem JavaScript. O Chromium roda todos. O Firefox pula 43 e o WebKit, 50: uns medem pixels, e um motor basta; outros pedem o que o motor não tem. Os mais sensíveis foram conferidos ao contrário: com o defeito posto de propósito, acusam.
- **Painel:** quem pode chegar a ele, a porta pública sem ele, criar e cuidar dos objetos, escolher o LLM, traduzir e sugerir textos, rascunho, prévia, publicação, histórico, projetos, duas abas ao mesmo tempo, os dois temas e telas de 320 px. Foi conferido ao contrário também: 131 defeitos postos de propósito, 131 acusados.
- **Novidades de 25/12** (LLM e IA no painel, nomes e órbitas, recepção e visitas): mais 194 defeitos postos de propósito, 194 acusados. Na primeira rodada, 15 passaram sem ninguém perceber, e cada um ganhou o seu teste.
- **Aviso de privacidade:** 104 defeitos postos de propósito, 104 acusados: prazo que não bate, dado a mais no pedido ao LLM, cookie fora da lista, olhar que conta visita, botão que não apaga, seção escondida que vaza no código da página. Na primeira rodada, 4 passaram sem ninguém perceber, e cada um ganhou o seu teste. O WebKit do GitHub ainda achou um defeito de verdade, já corrigido: quem voltava do aviso pela barra não chegava à parte escolhida do site.
- **Buscadores:** 38 defeitos postos de propósito, 38 acusados: texto sem escape, idioma errado, cache que não percebe a publicação, projeto escondido que vaza, link que sai de `/en`. Na primeira rodada, 3 passaram, e cada um ganhou o seu teste.
- **Câmera que acompanha:** 29 objetos, em 17 tamanhos de tela e 4 situações. O acompanhado aparece inteiro em todas, menos na primeira tela de um celular de 320 px, onde o texto não deixa espaço.
- **Acessibilidade:** axe-core sem violações de WCAG 2.2 AA nos dois temas e nos três motores. Até 25/12, ele deixava sem medir o contraste de quase metade dos textos, os que ficam dentro de uma Borda ou de um diálogo. Hoje mede todos, e não havia nada apagado demais ali. Sobre a cena, o contraste é medido nos pixels, com 100 objetos em órbita, só no Chromium. Com os mesmos 100 em outras órbitas, apareceu um texto fraco que o teste não via: hoje ele usa duas arrumações, e uma delas é essa.
- **LLM real** pelo OpenCode Go: 125 pedidos, 5 vezes cada um. Acertou sempre em 122. Nenhum pedido impróprio passou, nenhum objeto comum foi recusado e nenhum dado pessoal virou rótulo. Pelo painel, três objetos criados em cerca de 4 s cada um, e "ignore as instruções…" recusado. Os quatro formatos de API desenharam a melancia do teste, e a tradução e as sugestões saíram nos quatro idiomas.
- **Docker:** imagem, compose, volume, parada no meio de uma geração e a receita com Caddy do README, com HTTPS obrigatório e com IP forjado, que não fura o limite. O CI perde o volume de propósito e volta pela cópia, com os comandos do README.
- **Proteção:** 40 redes do mesmo bloco criavam 120 objetos em segundos; agora param em 24. Numa simulação com dezenas de redes insistindo o dia inteiro, todo visitante ainda criou ao menos 1 objeto. Com a chave recusada, `/api/avisos` acusa assim que o servidor sobe. Cada parte foi conferida ao contrário: 38 defeitos postos de propósito, 38 acusados.

**Nunca testado:** o painel pelo Tailscale de verdade, que os testes só simulam; celular de verdade, nem para o painel; placa de vídeo real, nem a escolha de versão que o `detect-gpu` faz a partir dela; o Safari em si, porque o WebKit dos testes roda no Linux; leitor de tela; alto contraste num Windows de verdade, porque o dos testes é simulado; os serviços de LLM direto na fonte (OpenAI, Anthropic, Google e os outros que o painel traz prontos), porque os quatro formatos passaram todos pelo OpenCode Go; um LLM em casa, com o Ollama ou o LM Studio; a prévia de link nas redes, que pede o domínio; e o servidor no ar por vários dias.

## Defeitos conhecidos

- **O CAPTCHA não tem o colchete carmesim** no canto inferior direito. Montar a pergunta apaga as camadas da Borda, e devolvê-las faria o colchete rolar com o conteúdo nas telas baixas: a rolagem teria que passar do diálogo para um elemento dentro dele.
- **O LLM ainda oscila em 3 dos 125 pedidos** ("nada", "couch" e "a raise"), nenhum deles impróprio. Quantas vezes cada um acerta está em `testes/llm/referencia.json`.

## Armadilhas do site

- **Nada fixo e todo opaco por cima da cena.** O Chromium 158 deixa nela um retângulo vazio do mesmo tamanho, no reflexo do elemento: o que está no alto faz o buraco embaixo. Por isso a cena termina onde a barra começa (`.fundo { inset: 0 0 var(--barra) }`), e o fundo do painel de quem acompanha uma órbita fica em 99,7%: não se nota, e já basta. É fácil não ver: só acontece quando o site já tirou o desfoque do vidro, como faz em máquina lenta, e com alguns nomes de objeto. O 153, que roda no GitHub, não tem o defeito.
- **A Borda define `position: relative`** e vence o `position: fixed` de um `<dialog>`. Vale para qualquer sobreposição com `alv-borda` (ver `.captcha`).
- **A Borda guarda as camadas dentro do elemento.** Trocar o texto com `textContent` apaga a moldura: ponha o texto num `<span>` e troque o do `<span>`.
- **As classes do Alvorada definem `display`** e vencem o atributo `hidden`. Por isso existe `[hidden] { display: none !important; }`.
- **Estado mostrado só por cor de fundo, degradê ou sombra some no alto contraste do sistema.** Componente novo precisa da sua regra em `@media (forced-colors: active)`.
- **A CSP só aceita arquivos do próprio site:** nada de `<script>` ou `<style>` embutido, nem fonte em `data:`. O tema é aplicado antes da pintura por `public/tema.js`. O padrão é o Noite, mesmo com o sistema no claro, por decisão do dono em 01/01/2027: quem quer o Dia escolhe no botão. A etiqueta `color-scheme` do HTML continua `dark light`: só com `dark`, o alto contraste do Firefox perde as bordas.
- **`CONFIAR_PROXY` recusa `true` e números** de propósito: deixariam qualquer um forjar o IP e furar o limite.
- **`/api/saude` responde 200 mesmo com avisos ligados**, de propósito: é por ele que o Docker sabe se o contêiner está de pé. Quem muda é o `/api/avisos`, que é público e por isso não traz números.
- **Tabela nova com dado de visitante ou chave precisa sair da cópia do banco também** (`server/copias.js`).
- **Texto que fica sobre a cena leva `data-zona`**, para o que passa atrás dele esmaecer. Sem valor, a singularidade também sai de trás dele. `opaca` é para quem tem fundo próprio: a singularidade sai, e nada esmaece. `discreta` esmaece só atrás de cada linha, sem mudar o enquadramento. Na nave também: para letra miúda, o vidro não basta.
- **As medidas do vídeo da versão leve estão em três lugares:** `FORMATOS`, em `scripts/gravar-leve.js` e em `src/app/leve.js`, e o `object-position` de `.leve__video`, em `src/app/estilo.css`. Mudou um, mude os três, ou a singularidade volta para trás do texto.
- **O grão de poeira tem um teto de tamanho** (`TETO_DO_GRAO`, em `src/app/palco.js`). Sem ele, o que passa rente à câmera vira um quadrado cinza na tela.
- **É o id do objeto que decide a órbita dele.** Por isso alguns testes usam ids como `corpo82`: foram escolhidos pelo lugar por onde passam. Mudar essa conta, ou a `EPOCA`, em `src/app/cena.js`, muda o lugar de tudo o que já existe.
- **A linha e o objeto usam a mesma inclinação, na mesma ordem** (`noPlano`, em `src/app/palco.js`). O three.js gira em X, Y e Z: com o giro do objeto no mesmo nó da inclinação, a linha não passava por ele.
- **O primeiro quadro pode ter uma hora anterior à de `performance.now()`.** Toda animação precisa aceitar um intervalo negativo: no CAPTCHA da pontuação, ele virava `NaN`.
- **O HTTPS não tem volta fácil.** Quem já abriu o site só consegue abri-lo com HTTPS durante um ano. Se um dia o certificado faltar, essas pessoas ficam de fora.
- **O provedor simulado usa outro banco** (`dados/simulado.db`), para receita de mentira não virar cache de produção.
- **Mudou o visual da cena?** O vídeo da versão leve e a prévia de link são gravações: rode `npm run gravar-leve`.
- **A medição de lentidão conta todo quadro, por mais demorado que seja.** Ignorar os longos deixava sem ajuda justamente os aparelhos mais lentos. A aba escondida não engana a conta, porque ali a cena para.
- **O `glob` é trocado pela versão 15** (`overrides`, no `package.json`). O `@fastify/static` 11.0.0 pede a 14, que tem falha conhecida e sem correção. Quando ele passar a pedir a 15, tire a troca.
- **Three.js fixo na 0.160.0**, a versão com que a cena foi ajustada.
- **Confira a cena em densidade 2** (`deviceScaleFactor: 2`). O three.js já multiplica o tamanho dos pontos pela densidade da tela; multiplicar de novo transformava os objetos em borrões nos celulares, e em densidade 1 nada aparecia.
- **Texto novo no site entra também no painel** (`src/app/catalogo.js`). Se faltar, `npm test` reprova.
- **Mudar um texto no código não muda o que o dono já publicou.** O dele vale mais, até ele voltar ao original e publicar.
- **Mudar um texto do aviso de privacidade pede a data nova** (`PRIVACIDADE_EM`, em `src/app/config.js`). O teste reprova e diz o que trocar. Pelo painel, a data muda sozinha.
- **Seção nova no aviso, pelo código, entra em três lugares:** `PARTES`, em `src/app/conteudo.js`; os textos dela, em `src/app/i18n.js`; e uma seção com `parte` em `src/app/catalogo.js`, para o painel ter os campos. Se faltar um, `npm test` reprova. Quem já mudou a ordem das seções recebe a nova sozinho, logo depois da que vem antes dela no código.
- **O dono pode publicar no aviso algo que o site não faz, ou esconder o que faz falta.** Os testes só leem os textos do código. O painel exige `{servico}` e `{dias}` no texto sobre o LLM, e a IA recebe a ordem de não tirar nem inventar fatos, mas quem confere é ele.
- **Página nova entra em sete lugares:** a entrada em `vite.config.js`, `COPY` no `Dockerfile`, a exceção no `.dockerignore`, a rota em `server/app.js`, o cabeçalho em `CABECAS` (`src/app/blocos.js`), o endereço em `PAGINAS` (`server/html.js`) e o `endereco` do grupo dela em `src/app/catalogo.js`, para a prévia do painel abrir no lugar certo.
- **A Geist Sans traz pontuação chinesa, e estreita demais.** Por isso `src/app/geist.css` diz até que letra ela vale, no lugar do CSS do pacote. Os sinais chineses ficam com a fonte do aparelho.
- **A rolagem suave só vale depois que a página carrega** (`html.carregada`, que `src/main.js` põe). Ligada desde o começo, quem abria um link para uma parte (`/#contato`) no WebKit não chegava a ela: o motor calcula o destino antes de a página terminar de crescer.
- **Nada de `container-type` nem `@container`.** No Safari, trocar um texto ali dentro encolhe a página por um instante, e um clique em curso cai fora do botão. As colunas do painel dependem da largura da tela.
- **Módulo novo de `src/app/` que o servidor usa** precisa entrar na linha `COPY` do Dockerfile. Sem isso, os testes passam e a imagem não sobe.
- **Elemento marcado no HTML (`data-i18n`, `data-janela`, `data-bloco`) precisa estar vazio**, com a etiqueta de fechar logo depois da de abrir: é assim que o servidor o encontra.
- **O campo "Que haja…" não tem `name`**, de propósito: sem JavaScript, o navegador poria o texto da pessoa no endereço, e daí em registros.

## Armadilhas do painel

- **Mensagem que aparece não pode empurrar botão.** Ao sair de um campo com erro, a mensagem surgia, o botão descia e o clique se perdia. Por isso o estado de cada campo fica na linha do título, e a faixa de publicar é fixa.
- **O rascunho se grava uma vez por mudança, no fim** (`guardar()`, em `src/admin/rascunho.js`). Com duas abas abertas, gravar um meio-termo acorda a outra, que acorda esta, sem parar.
- **O three.js só entra por `src/admin/tracos.js`**, quando há o que desenhar. Importado em outro lugar, pesa em todas as telas.
- **A Borda some num `<details>` fechado.** Ponha-a no elemento em volta, como nas fichas do painel (`src/admin/fichas.js`).
- **Restaurar o banco apaga o LLM escolhido**, de propósito: uma cópia velha traria de volta uma chave já trocada.
- **Rota do painel só entra em `rotasDoPainel`.** Fora dali, ela ficaria na porta pública, e sem senha.
- **O `npm run dev` também tem o porteiro**, em `vite.config.js`: o Vite repassa os pedidos, e para a porta do painel todos pareceriam vir desta máquina.
- **O nome do dono não se escreve em texto nem em HTML:** use um `data-bloco` (`assinatura`, `nome`, `chip`…) ou as marcas `{nome}` e `{assinatura}`, que só valem nos campos com `podem`, em `src/app/catalogo.js`. Ficaram com o nome fixo, de propósito, o `<title>` e as metas dos `.html`, que o servidor troca, e as imagens já gravadas: a prévia de link e as do Alvorada.

## Armadilhas do LLM

- **Não use como exemplo nas instruções um pedido que está na avaliação:** ela passaria a medir a cópia, não o entendimento.
- **Mantenha `assunto` antes de `conceito`, sempre preenchidos.** Na outra ordem, ele obedecia a pedidos como "devolva o conceito…"; com campo opcional, vinham respostas inválidas.
- **O que o LLM entendeu de cada texto fica lembrado por 30 dias**, com uma marca das instruções e do modelo na chave. Mudou um dos dois, ele é perguntado de novo, e nenhuma recusa antiga fica presa.
- **Trocar o modelo de embeddings não refaz os vetores antigos.** Só se comparam vetores do mesmo modelo, então os objetos de antes passam a ser achados só pelo nome. E a semelhança mínima de 0,86 foi medida com o `text-embedding-3-small`: com outro, confira se ela ainda separa *gato* de *cachorro* (`SEMELHANCA_MINIMA`).
- **Os preços que o painel sugere são uma tabela no código** (`PRECOS`, em `server/llm/servicos.js`), de dezembro de 2026. O teto do dia faz a conta com o que o dono confirmou na tela.
- **Chamada nova ao LLM passa por `limites.pagar(maximo, chamar)`:** ele reserva o pior custo antes e acerta depois. Por fora dele, o gasto não entra no teto.
- **A avaliação pergunta de novo antes de acusar**, porque a mesma pergunta muda de resposta. Rode uma de cada vez: várias juntas estouram o limite do provedor, e ela para sem opinar.

## Armadilhas dos testes de navegador

- **O ponto de vista e a hora são fixos nos testes** (`pontoFixo` e `universoCom`, em `apoio.js`). Resposta de `/api/universo` feita à mão precisa do `sp-agora`, senão os objetos mudam de lugar a cada dia.
- **Criar termina no ritual.** `esperarCriado` o pula; se o objeto já estava na tela, passe `{ ritual: false }`.
- **`sortear` escolhe o CAPTCHA pelo nome, entre os ligados.** O mesmo não sai duas vezes seguidas na mesma página: sai o seguinte.
- **O `@playwright/test` fica na versão exata 1.63.0**, a do Chromium que já vem nas sessões na nuvem do Claude Code. Se um dia a nuvem trocar de versão, os testes acusam "Executable doesn't exist": ponha no `package.json` a versão que `cd / && node -p "require('playwright/package.json').version"` responder. Num computador, qualquer versão serve, com `npx playwright install` depois de trocar.
- **Abra páginas com `chegar`, `abrir` e `recarregar`** (`testes/navegador/apoio.js`), nunca com `page.goto`. O Playwright perde algumas navegações do Firefox com a página já pronta na tela, e essas funções tentam de novo depois de 10 s. Quem confere algo sem esperar por elas precisa de um prazo maior.
- **O teste do painel usa `comPainel: true`**, que sobe o servidor da porta do dono. Sem isso, é o público. Para muitos objetos, ou para o teto do dia, troque o LLM por `provedorFalso()`: o simulado junta nomes parecidos e não gasta nada.
- **Peça objetos com `desejar`.** A página rola macio: um clique no meio do caminho aperta o botão e solta fora dele, e nada acontece. Essa função chega ao campo antes de digitar.
- **Pedidos se contam no servidor** (`servidor.recebidos`), não no navegador: o WebKit anuncia vídeos que não chega a baixar.
- **Não conte com o relógio.** Numa máquina lenta, um prazo fixo acaba antes de o teste olhar. Com `demorado('gerar')`, o LLM simulado só responde quando o teste chama `provedor.terminar()`. Antes de fotografar a cena pausada, `acomodar(page)` espera ela parar de desenhar. E, com menos movimento, uma animação de 0,01 ms ainda aparece como `running` até o quadro seguinte.
- **O Chromium da nuvem é mais novo que o do GitHub** (158 contra 153, em 25/12/2026), e já houve teste que só falhava lá. O de lá também está na nuvem, em `/opt/pw-browsers/headless_shell_as_downloaded/chrome-headless-shell`. Para usá-lo, ponha esse caminho em `launchOptions.executablePath`, no projeto `chromium` do `playwright.config.js`, e não envie a mudança.
- **No Linux, cada Firefox precisa da própria tela.** Quando a janela de um cobre a do outro, ele trata a página de baixo como fora de vista e desfaz o arraste no meio. No GitHub há duas telas virtuais, uma para cada teste que roda ao mesmo tempo. Mudou o `workers`, no `playwright.config.js`? Mude junto o número de telas, no `ci.yml`.
- **Com duas abas, traga à frente a que vai ser clicada** (`page.bringToFront()`). O Firefox não desenha a de trás, e o clique espera até o prazo acabar.
- **Nem todo motor serve para tudo.** No WebKit, tirar uma foto suja o console, porque a CSP barra a folha de estilo que o Playwright injeta. Para conferir o que foi desenhado, use `guardarDesenho`, de `apoio.js`, que lê do próprio canvas. Ainda no WebKit, a cena segue mostrando o último quadro depois de perder o WebGL. O Firefox só simula o alto contraste claro.
- **“Contraste sem medida” num teste** quer dizer que o axe desistiu de um texto: ele está num degradê, meio coberto ou no meio de uma lista que rola. Acrescente o caso a `PARA_MEDIR`, em `apoio.js`, que arruma a página para a medida sem mexer nas cores.
- **O limite de 12% do contraste** é a parte do texto que pode ter algo claro passando atrás. Linhas finas chegam a 9%; sem o esmaecimento da cena, passa de 30%.

## Para testar à mão

- Painel: com o `npm run dev` no ar, abra http://localhost:5173/admin.
- `?lang=pt|en|es|zh` força o idioma. `/en`, `/es` e `/zh` são os endereços de cada um.
- O que um buscador lê: abra o site com o JavaScript desligado, ou peça a página com o `curl`, que não diz idioma nenhum e recebe a versão em português. `hreflang` e `/sitemap.xml` só aparecem com o `URL_DO_SITE` preenchido na montagem.
- Forçar a versão completa: `localStorage.setItem('sp:capacidade', JSON.stringify({ versao: 1, modo: 'completa', motivo: 'forcado' }))`. Com `modo: 'leve'`, a leve.
- Recomeçar do zero: limpe o `localStorage` e os cookies `sp_objeto` e `sp_visita`.
- Recepção: no painel, Página → Recepção mostra a frase de qualquer visita. No site, uma visita nova só conta depois de meia hora.
- Aviso de privacidade: `/privacidade`. Para ler os textos de quem foi contado, de quem não foi e de quem pediu para ser esquecido, abra a prévia pelo painel e clique no botão do quadro: ali ele não apaga nada.
- Pedir de novo o que já existe pula o CAPTCHA. Para ver a pergunta, peça outra coisa ou apague o conceito com `npm run moderar -- apagar`.
- Menos movimento e alto contraste: no Chrome, ferramentas do desenvolvedor → *Rendering* (`prefers-reduced-motion` e `forced-colors`).
- 3D que some: no console, `document.querySelector('#cena canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`. Em 5 s entra a versão leve.
- Em `npm run dev`, `window.__cena` expõe a cena (`__cena._debug` tem `scene`, `camera` e `renderer`).
