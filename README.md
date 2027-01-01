# Singularity Portal

![A singularidade carmesim com objetos em órbita e a assinatura joão pedro gonçalves](public/og/singularity-portal.jpg)

Portfólio de **joão pedro gonçalves.**: um sistema 3D com uma singularidade carmesim no centro e sólidos em wireframe em órbita. O visitante completa a frase **"Que haja…"**, responde a um CAPTCHA existencial (que é o loading disfarçado) e o objeto pedido, gerado por um LLM, entra em órbita. Dá para ver o nome de cada objeto, ir até ele e acompanhar a órbita. Quem volta é recebido conforme o número de visitas, e o site lembra o que a pessoa criou. Um aviso de privacidade, em `/privacidade`, conta o que fica guardado e deixa apagar. A identidade visual é o design system **Alvorada** (`src/alvorada/`).

Um processo só: Fastify serve a API e o site numa porta, e o painel do dono em outra, que não é pública, com SQLite num arquivo. Precisa de Node 22.13 ou mais novo. O dono cuida dos objetos, do nome, dos textos e do LLM pelo painel, sem mexer no código.

**Situação:** pronto e testado, ainda fora do ar. O que falta, as decisões e as armadilhas estão no [HANDOFF.md](HANDOFF.md). O [relatório](relatorio/README.md) detalha as lacunas e as ideias de novas funcionalidades.

## Rodar

```bash
npm install
```

```bash
npm run dev
```

Abre em http://localhost:5173, e a API reinicia ao salvar. O painel fica em http://localhost:5173/admin. Sem chave, a API usa o **provedor simulado**: respostas prontas e de graça, com banco, cache, limites e validação de verdade.

Para usar um LLM de verdade, há dois caminhos:

- **Pelo painel:** abra "llm". Ver "Escolher o LLM", mais abaixo.
- **Pelo `.env`:** copie o exemplo e preencha `LLM_API_KEY`.

```bash
cp .env.example .env
```

| Comando | O que faz |
|---|---|
| `npm run build` e depois `npm start` | monta o site e o serve em http://localhost:3000, com o painel em http://localhost:3001/admin |
| `npm run moderar` | lista, bloqueia ou apaga conceitos |
| `npm run copiar` | copia o banco na hora, com o site no ar. A cópia diária é automática |
| `npm run gravar-leve` | refaz o vídeo da versão leve e a prévia de link (pede ffmpeg e o Chromium do Playwright) |

## Testar

| Comando | O que faz |
|---|---|
| `npm test` | servidor, limites, visitas, LLM, avisos, cópia do banco, painel, geometria, textos e o aviso de privacidade, em 5 segundos |
| `npm run test:navegador` | monta o site e usa cada parte como um visitante, e o painel como o dono, no Chromium, no Firefox e no WebKit (o motor do Safari) |
| `npm run avaliar` | faz 125 pedidos ao LLM em uso, o do painel ou o do `.env`, e diz o que piorou. Custa cerca de US$ 0,02, que contam no teto do dia |

Os testes de navegador usam os navegadores do Playwright, que se instalam uma vez só:

```bash
npx playwright install
```

Para rodar um motor de cada vez:

```bash
npm run test:navegador -- --project=chromium
```

- Cada teste sobe o próprio servidor, com o provedor simulado e o banco em memória: não gasta nada e não mexe nos seus dados.
- No Linux, o Firefox só tem WebGL com janela. Numa máquina sem monitor, ponha `xvfb-run` na frente do comando e `--workers=1` no fim, para a janela de um teste não cobrir a do outro.

A avaliação compara o LLM com `testes/llm/referencia.json`, que guarda quantas de 5 vezes cada pedido dava certo. Ela termina com erro se algo piorou ou se um pedido impróprio passou. Mudou as instruções de propósito e gostou do resultado? Grave a referência nova, por cerca de US$ 0,06:

```bash
npm run avaliar -- --gravar
```

A lista de pedidos tem palavrões e símbolos de ódio porque são eles que o site precisa recusar.

## Publicar

No `.env`: `URL_DO_SITE` (o endereço público, para os buscadores e as prévias de link) e, atrás de um proxy, `CONFIAR_PROXY=loopback,uniquelocal`. A chave do LLM vai ali, em `LLM_API_KEY`, ou depois, pelo painel. Até lá o site abre, mas ninguém cria nada. Depois:

```bash
docker compose up -d --build
```

O site só escuta em `127.0.0.1:3000`, e o painel, em `127.0.0.1:3001`. O HTTPS fica com o proxy da frente. Com o Caddy, por exemplo, basta:

```
exemplo.com {
	reverse_proxy 127.0.0.1:3000
}
```

- **O proxy só aponta para a porta 3000.** A 3001 é a do painel, que não tem senha.
- **Sem `CONFIAR_PROXY`, todos os visitantes parecem ter o mesmo IP** e dividem as 3 criações por hora.
- **O HTTPS é obrigatório.** O Caddy redireciona quem chega sem ele, e o site avisa o navegador para só voltar por HTTPS, durante um ano (HSTS). Outro proxy precisa redirecionar e mandar `X-Forwarded-For` e `X-Forwarded-Proto`.
- **O aviso de privacidade promete que o IP dos visitantes não vai para registro nenhum.** Com o Caddy, como está acima, é verdade. O Nginx anota cada acesso (`access_log off;` desliga), e a Cloudflare tem os registros dela. Com um deles na frente, desligue o registro ou corrija a seção "Seu endereço IP" do aviso, pelo painel.
- **Ponha um e-mail nos contatos,** no painel. O aviso manda falar com você para tirar um objeto de órbita, e o GitHub pede conta.
- O banco fica no volume `dados` e se atualiza sozinho em versões novas.
- Mudou o `URL_DO_SITE`? Rode o comando acima de novo, porque o endereço entra na montagem do site.
- **Avise o Google:** com o site no ar, cadastre o domínio no [Search Console](https://search.google.com/search-console) e envie `/sitemap.xml`. Sem isso ele também acha o site, só que mais devagar. O mapa só existe com o `URL_DO_SITE` preenchido.

### Abrir o painel

No painel dá para ver como o site está, cuidar dos objetos em órbita, escolher o LLM e mudar o seu nome, os textos, os projetos e os contatos. **Ele não tem senha: quem o protege é a rede.** Fica numa porta só dele, que não aparece no endereço público: lá, `/admin` não existe.

**No próprio servidor,** abra http://localhost:3001/admin.

**De outro aparelho, com o [Tailscale](https://tailscale.com/docs/features/tailscale-serve),** rode uma vez no servidor:

```bash
tailscale serve --bg 3001
```

O comando mostra o endereço, parecido com `https://servidor.sua-rede.ts.net`. O painel fica nele, em `/admin`, só para quem está na sua rede do Tailscale. **Nunca use `tailscale funnel` nessa porta:** ele abre para a internet inteira. O painel recusa o que chega por um Funnel de HTTPS, mas não tem como reconhecer um de TCP.

**Sem o Tailscale,** um túnel de SSH faz o mesmo. Com ele aberto, use http://localhost:3001/admin no seu computador:

```bash
ssh -N -L 3001:127.0.0.1:3001 servidor
```

- **Quem chega à porta manda no site.** Isso vale para quem tem conta no servidor e para quem está na sua rede do Tailscale. Se você a divide com alguém, limite a porta nas regras de acesso dela.
- **Há uma segunda tranca,** para um descuido na configuração não abrir o painel a todos. Ele recusa quem não vem desta máquina nem do Tailscale, e também quem o chama por um nome de fora, como o domínio do site.
- **Recusou você?** A resposta diz o motivo e a variável que resolve: `PAINEL_REDES` ou `PAINEL_NOMES`. As duas estão em `.env.example`, com as que mudam a porta e o endereço.

O que há nele:

- **Órbitas:** criar, fixar (o objeto fica sem prazo; cabe até metade da órbita), tirar, bloquear, trocar os nomes e apagar. Vale na hora, e um clique desfaz a última mudança de cada objeto.
- **LLM:** o serviço, a chave e o modelo que desenham os objetos dos visitantes. Ver "Escolher o LLM", logo abaixo. Embaixo fica a **IA do painel**, com a chave dela. Ver "A IA do painel".
- **Página:** o que você escreve é rascunho, guardado no seu navegador, até clicar em "Publicar". "Ver prévia" abre o site com o rascunho, que só você vê. O histórico guarda as 50 últimas versões, e qualquer uma volta para o rascunho.
- **Nome** (em Página): o da saudação, o completo e a forma curta. O completo vira a assinatura e entra nos textos que têm `{nome}` ou `{assinatura}`. A imagem da prévia de link tem a assinatura original desenhada: se trocar o nome, ponha o endereço de outra em "Busca e prévia".
- **Traduzir:** mudou o português? Um clique traduz para os outros três idiomas o que ficou para trás. O que você escreveu à mão não é tocado, e o que veio da IA fica marcado até alguém mexer.
- **Sugerir:** ao lado de cada texto, a IA propõe três jeitos de dizer, a partir do que você pedir. O escolhido entra no rascunho já traduzido.
- **CAPTCHA** (em Página): marque os que entram no sorteio. Cinco dos 25 começam desligados. Descreva um novo, e a IA o cria nos 4 idiomas; "Experimentar" mostra como fica, e ele só vai ao ar quando você publicar.
- **Recepção** (em Página): as frases que recebem quem chega, uma lista para cada caso. `{n}` vira o número de visitas e `{objeto}`, o nome do que a pessoa criou. A prévia mostra a frase de qualquer visita.
- **Privacidade** (em Página): o aviso, seção por seção. Abra uma para mudar o texto, esconda a que não servir, mude a ordem e crie até 12 suas. As que vêm com o site dá para esconder, mas não remover. A data no alto do aviso muda sozinha quando você publica, e o nome do serviço de LLM acompanha o que está em uso.
- **O banco guarda só o que você mudou.** Os originais continuam no código, e um texto em que ninguém mexeu acompanha as versões novas dele.

### Escolher o LLM

No painel, em "llm":

1. Escolha o serviço e cole a chave. Prontos: OpenAI, Anthropic, Google Gemini, OpenRouter, Groq, Mistral, DeepSeek, xAI, Ollama e LM Studio.
2. "Buscar modelos" traz a lista do serviço, com o preço quando ele é conhecido.
3. "Testar e usar" pede um desenho de verdade. **O site só troca de LLM se o desenho sair.** Se não sair, a tela diz o motivo, e o de antes continua.

**Outro serviço** aceita qualquer um que fale a API da OpenAI (a de sempre, Chat Completions, ou a Responses), a da Anthropic ou a do Gemini: escolha "Outro" e escreva o endereço, que costuma terminar em `/v1`. Fora da rede local, só com HTTPS. Para um LLM no mesmo computador, com o site no Docker, o endereço é `http://host.docker.internal:porta/v1`.

- **A chave fica só no servidor,** no banco. Ela não volta para o navegador (a tela mostra as 4 últimas letras), não vai para as cópias nem para o registro, e só é mandada ao servidor para o qual você a deu.
- **O preço importa:** é com ele que o site soma o gasto e respeita o teto do dia. Confira o que a tela sugere.
- **O modelo de embeddings,** opcional, junta sinônimos: com ele, "bicicleta" e "bike" viram o mesmo objeto. A Anthropic não tem um.
- **O que o painel escolhe vale mais que o `.env`.** "Voltar ao .env" desfaz a escolha e apaga a chave do banco.

No `.env`, o serviço vai em `PROVEDOR`. O padrão é `openai`, com o `gpt-6-luna` para texto e o `text-embedding-3-small` para juntar sinônimos. O servidor sabe o preço dos modelos mais usados; com outro, pede `PRECO_ENTRADA` e `PRECO_SAIDA` e só sobe com eles.

- Medido em dezembro de 2026 com o `gpt-6-luna`: cerca de 1 s para entender o pedido, 3 s para gerar e US$ 0,0004 por objeto novo. O teto de US$ 2 por dia dá uns 5 mil objetos.
- **`opencode-go`** serve para desenvolver. Os [termos do OpenCode](https://opencode.ai/legal/terms-of-service) limitam o serviço ao uso interno, então ele não deve atender um site público.

Todas as variáveis estão explicadas em `.env.example`.

### A IA do painel

Traduzir, sugerir textos, criar CAPTCHAs e pedir objetos em "Órbitas" usam o **OpenCode Go**, com uma chave só do painel. Os visitantes continuam com o LLM escolhido acima.

1. Crie uma chave no site do OpenCode.
2. No painel, em "llm" → "IA do painel", cole a chave e clique em "Testar e guardar". Ou ponha `PAINEL_LLM_API_KEY` no `.env`.

- **Sem essa chave, o painel não usa a do site:** ele diz o que falta. No modo simulado, as respostas são inventadas e de graça.
- O gasto conta no mesmo teto do dia.

### Receber avisos

`/api/avisos` responde 200 quando está tudo certo e 503 quando algo precisa de você:

| Aviso | O que houve | O que fazer |
|---|---|---|
| `llm` | o LLM não passou na última prova, ou ainda não há um | testar no painel, em "llm", que diz o motivo |
| `teto` | acabou o que o teto do dia já liberou | esperar, ou aumentar `TETO_DIARIO_USD` |
| `copia` | a cópia do banco falhou | conferir o espaço em disco |
| `erro` | um visitante encontrou um defeito do servidor | ver `docker compose logs` |

Para receber um e-mail, cadastre `https://exemplo.com/api/avisos` num serviço que visita um endereço a cada poucos minutos, como o UptimeRobot ou o Better Stack. Ele avisa também quando o servidor inteiro cai.

- **A prova é um pedido de verdade ao LLM.** Acontece quando o servidor sobe, uma vez por dia e até 15 minutos depois que um visitante recebe erro. Custa US$ 0,0005 e conta no teto. Fora do Docker, só roda com `NODE_ENV=production`.
- Os avisos de `teto` e de `erro` duram uma hora, para o e-mail não ficar indo e voltando.
- `/api/saude` diz só se o servidor está de pé. É o que o Docker confere.

### Moderar

No painel, abra o objeto e clique em "Bloquear": ele sai de órbita, e o site passa a recusá-lo, junto com os sinônimos. "Liberar" desfaz, e "Apagar" faz o próximo pedido gerar outro desenho.

Pelo terminal dá também para bloquear o que ninguém pediu ainda. Aí o bloqueio vale só para o nome exato, em inglês:

```bash
npm run moderar -- bloquear "conceito"
```

Sem nada depois, `npm run moderar` lista tudo; `liberar` e `apagar` fazem o mesmo que no painel. No Docker, troque `npm run moderar --` por `docker compose exec portal node server/moderar.js`.

Para aceitar ou recusar um assunto inteiro, mude a tabela `ASSUNTOS` em `server/llm/prompts.js`. O LLM só diz do que o pedido trata; quem decide é ela. Para recusar armas, por exemplo, troque `weapon: 'ok'` por `weapon: 'obsceno'`.

### Copiar e restaurar o banco

O banco guarda os objetos, **a lista de bloqueios**, **o que você publicou na página**, o LLM escolhido no painel, as visitas, os limites e o gasto do dia. O servidor faz uma cópia por dia, com o site no ar, confere se ela abre e guarda as 7 últimas em `dados/copias/`. Nela não vai nada sobre visitantes, nem o LLM com a chave dele.

Essas cópias moram no mesmo volume do banco: se ele se perder, elas vão junto. Traga-as para fora:

```bash
docker compose cp portal:/app/dados/copias .
```

Ou busque de outra máquina, o que dá para agendar uma vez por dia:

```bash
ssh servidor 'cd singularity-portal && docker compose exec -T portal tar c -C dados copias' | tar x
```

Para copiar na hora, antes de uma mudança grande:

```bash
docker compose exec portal node server/copiar.js
```

Para trocar o banco atual por uma cópia, mesmo depois de perder o volume (escolha a data no nome do arquivo):

```bash
docker compose stop && \
  docker compose run --rm -T portal \
    sh -c 'rm -f dados/portal.db* && cat > dados/portal.db' < copias/portal-2026-12-24.db && \
  docker compose up -d
```

- **Depois de restaurar, escolha o LLM de novo,** se ele veio do painel. As visitas recomeçam do zero.
- **Não copie o `portal.db` direto com o servidor no ar.** Os dados recentes ficam em outro arquivo, o `portal.db-wal`, e a cópia sai incompleta.
- **Não restaure com `docker compose cp`.** O arquivo volta pertencendo ao root: o site abre, mas ninguém consegue criar nada.

## Estrutura

```
index.html              as três telas: sistema · "Que haja…" · janela da nave
privacidade.html        o aviso de privacidade
admin.html              o painel do dono
src/main.js             modos (completa/leve), sessão, fluxo de criação e scroll
src/privacidade.js      o aviso, com o quadro que mostra e apaga o que o site lembra da pessoa
src/app/
  abrir.js              o começo de cada página do site: idioma, textos no ar e prévia
  i18n.js               textos pt · en · es · zh-Hans, o endereço de cada idioma e a escolha (?lang=xx força)
  blocos.js             os pedaços feitos do conteúdo (cartões, seções do aviso), para o servidor e o navegador
  palco.js              o visual da cena: singularidade, anéis, poeira, cores do tema
  cena.js               a cena do site: objetos dos visitantes, câmera, enquadramento, medição e degraus
  ponto.js              de onde cada pessoa vê o sistema, por sorteio
  nascimento.js · ritual.js   o objeto novo surge, se apresenta e vai até a órbita · a tela com o nome dele
  acompanhar.js         o nome do objeto apontado, e os botões que levam a câmera de um a outro
  recepcao.js           a frase para quem chega, conforme as visitas, e o aviso no rodapé
  leve.js               versão leve: o vídeo em loop, que se afasta do texto
  geometria.js          valida o JSON declarativo (no servidor e no navegador) e monta as linhas
  captchas.js           os CAPTCHAs, só em dados: o gesto de cada um e quais começam ligados
  captcha.js · captcha.css   os gestos na tela e a animação de espera
  capacidade.js         teste de capacidade em 3 camadas e limiares
  api.js · sessao.js    cliente da API · cookie com os objetos da sessão (7 dias)
  guardados.js          tudo o que o site guarda no navegador de quem visita, e por quanto tempo
  config.js             contatos, links dos projetos, título da página e data do aviso: os originais
  conteudo.js           junta os originais com o que o dono publicou pelo painel
  catalogo.js           cada campo que o painel muda, quanto cabe nele e a conferência
  glitch.js             a saudação que passa por vários idiomas
  estilo.css · privacidade.css   o layout de cada página, só com tokens do Alvorada
  base.js · geist.css · moldura.css · tema.js · dom.js   o que todas as páginas dividem: fontes, barra, tema, elementos
src/admin/              o painel (só em português), que o site não carrega
  main.js · api.js      telas por endereço · cliente de /api/admin
  geral.js · orbitas.js · llm.js · pagina.js   as telas
  fichas.js             uma lista de fichas que abrem e fecham: criar, esconder, remover, mudar a ordem
  projetos.js · partes.js · captchas.js   as três que existem: os cartões de projeto, as seções do aviso e os CAPTCHAs
  ia.js                 a chave e o modelo da IA do painel
  rascunho.js           as mudanças que ainda não foram publicadas, no navegador do dono
  traducao.js · assistente.js   o que falta traduzir · os botões "Traduzir" e "Sugerir"
  previa.js             a faixa no alto do site quando o dono confere o rascunho (/?previa)
src/alvorada/           design system (tokens, Borda, componentes, logos, guia)
server/
  index.js · app.js     sobe o servidor · rotas, CSP e arquivos do site
  html.js               o HTML inteiro em cada idioma, os endereços, robots.txt e sitemap.xml
  config.js             variáveis de ambiente, com erro claro quando falta algo
  desejos.js            o caminho do texto ao objeto: memória → cache → limites → geração
  limites.js            3 por IP/hora, e o teto diário em dólar, que se abre ao longo do dia
  visitantes.js         quantas vezes cada pessoa veio e o que criou, com um código sorteado
  privacidade.js        o que muda no aviso sem ninguém mexer nele: quem lê os pedidos, os prazos e a data
  banco.js              SQLite: modelos, órbitas, memória, limites, visitas
  copias.js             cópia diária do banco, conferida e sem dados de visitantes
  vigia.js              o que roda sozinho a cada 15 minutos, e os avisos para o dono
  painel/               o painel: quem pode chegar a ele (porteiro.js), órbitas com desfazer, escolha do LLM, textos com IA, publicação e rotas
  moderar.js            moderação pelo terminal
  copiar.js             cópia do banco na hora, pelo terminal
  llm/                  os quatro formatos de API, os serviços e seus preços, o cliente HTTP, as instruções,
                        o LLM em uso, o simulado e os atalhos de geometria
  testes/               servidor, limites, visitas, LLM, avisos, cópia do banco, painel, geometria, textos, privacidade e buscadores (npm test)
testes/
  navegador/            o site e o painel, nos três motores (npm run test:navegador)
  llm/                  os 125 pedidos que avaliam o LLM, a conta e a referência
scripts/                desenvolvimento, benchmarks da GPU e gravação do vídeo
relatorio/              lacunas, soluções e ideias, em 24/12/2026
Dockerfile              a imagem, que roda sem privilégios
compose.yaml            como ela sobe, e o volume do banco
public/                 tema antes da pintura, vídeos da versão leve e imagem da prévia de link
.github/workflows/      testes, montagem, imagem Docker e auditoria das bibliotecas a cada envio
```

## API

```
GET  /api/universo                    → Objeto[]   até 100 objetos, até 7 dias (com ETag). O cabeçalho `sp-agora` traz a hora do servidor, em ms: é ela que põe todos no mesmo instante das órbitas
POST /api/normalizar {texto, idioma}  → { status, pedido?, rotulos?, objeto? }
       ok         a geração já começou no servidor; o `pedido` serve para buscá-la
       cache      já existia, em órbita ou guardado: vem em `objeto`
       gibberish · meta · obsceno · limite_ip · limite_objetos · teto_diario
POST /api/gerar {pedido}              → Objeto | 404 pedido_vencido (5 min)
POST /api/visita {contar?}            → { contando, visitas, topo, objetos }   alguém abriu a página
       contar     true: quem tinha pedido para ser esquecido mudou de ideia
       topo       é uma das três pessoas que mais vieram, com 10 visitas ou mais
       objetos    os últimos que ela criou, do mais novo ao mais antigo: { id, rotulos }, com id null se saiu de órbita
POST /api/visita/objeto               → { status: "cache", objeto } | { status: "limite_ip" } | 404   traz de volta o último dela que saiu de órbita
DELETE /api/visita                    → { contando: false }   esquece a pessoa
GET  /api/privacidade                 → { llm: { onde, nome }, dias, desde, visita }   o que o aviso mostra. Perguntar não conta como visita
       onde       servico (com o nome dele) | proprio (na rede do dono) | outro (de fora, sem nome) | ninguem
       dias       quanto um objeto fica em órbita
       desde      quando um dos textos do aviso mudou por último
       visita     o que o site lembra de quem pergunta: { contando, visitas, vistoEm, objetos }
GET  /api/saude                       → { ok: true }   o servidor está de pé
GET  /api/avisos                      → 200 { avisos: [] } | 503 { avisos: ["llm", "teto", "copia", "erro"] }

texto  = até 200 caracteres, e só os 120 primeiros contam
idioma = pt | en | es | zh-Hans
Objeto = { id, conceito, rotulos: { pt, en, es, "zh-Hans" }, geometria: { partes: [...] }, criadoEm }
Erros  = { erro }: 4xx pedido_invalido · 404 nao_encontrado (rota)
                   502 sem_resposta (o LLM falhou) · 500 interno
```

O esquema de `partes` está no topo de `src/app/geometria.js`. O LLM pode usar os atalhos descritos em `server/llm/expandir.js`, que o servidor converte antes de validar.

### Do painel

Tudo em `/api/admin`, só na porta do painel: na pública, responde 404. Quem não pode chegar recebe 403, com o motivo em texto. Mudanças só valem vindas do próprio painel.

```
GET    /resumo                 → { avisos, orbitas, visitantes, gasto, llm, copiadoEm, pagina }

GET    /orbitas?busca&situacao&em&conceito   → { itens: Item[], mais, contagem }   de 24 em 24, do mais novo ao mais antigo
       situacao       orbita | fixado | guardado | bloqueado
       em, conceito   do último que já veio: entrouEm (ou criadoEm) e conceito
GET    /orbitas/:conceito      → { item } | 404 nao_encontrado
POST   /orbitas {texto}        → { status, item }   sem o limite por visitante, mas dentro do teto do dia
POST   /orbitas/:conceito/por | tirar | fixar | soltar | bloquear | liberar | apagar
                               → { item, desfazer } | 409 bloqueado, muitos_fixados
PUT    /orbitas/:conceito/nomes {pt, en, es, "zh-Hans"}   → { item, desfazer } | 400 nome_vazio
POST   /desfazer {id}          → { item } | 410 tarde_demais   só a última mudança de cada objeto

GET    /llm                    → { origem, nome, conexao, reserva, chaves, servicos, protocolos, teto }   a chave, nunca: só o fim dela
       origem         painel | env | simulado | nenhum
POST   /llm/modelos {servico, protocolo, endereco?, chave?}   → { endereco, modelos: [{ id, nome, tipo, precos }] }
       protocolo      chat | responses | anthropic | gemini
       endereco       só do Ollama, do LM Studio e de "outro"
       chave          vazia: a que já está guardada, se for do mesmo servidor
POST   /llm/testar {servico, protocolo, endereco?, chave?, modelo, vetorModelo?, esforco, precos: { entrada, saida, vetor }}
                               → o mesmo de GET /llm, com { prova, falsos, desfazer }   desenha uma melancia e, se der certo, passa a usar
POST   /llm/desfazer {id}      → o mesmo de GET /llm | 410 tarde_demais   só a última troca
DELETE /llm                    → o mesmo de GET /llm   volta ao .env e apaga a chave

GET    /ia                     → { origem, modelo, fim, padrao }   a IA do painel. origem: painel | env | site | simulado | nenhuma
PUT    /ia {chave, modelo}     → o mesmo, com { custo }   testa antes de guardar. Chave vazia: a que já vale
DELETE /ia                     → o mesmo de GET /ia   apaga a chave do banco
POST   /captcha/criar {descricao}   → { captcha: { gesto, titulo, pergunta, opcoes, comentario, desenho? }, custo }   não publica nada

POST   /textos/traduzir {textos: [{ campo, item?, linhas, vizinhos?, para }]}
                               → { textos: [{ n, idioma, linhas }], custo, falha }   n: o lugar no pedido
       item           o slug do projeto ou da seção do aviso, se o texto for de um deles
POST   /textos/sugerir {campo, linhas, pedido?, vizinhos?}   → { opcoes: [[linha, …], …], custo }

GET    /pagina                 → { versao, mudancas, criadaEm, versoes }   versão 0: a do código
PUT    /pagina {base, mudancas}   → o mesmo | 409 conflito, com o mesmo | 422 nao_confere { erros }
       base           a versão que a pessoa estava vendo
       mudancas       { "tagline.pt": "…", "contato.email": null }   null volta ao original
                      as listas, "projetos", "privacidade.partes" e "captchas", vão inteiras, na ordem em que aparecem

Item  = { conceito, rotulos, geometria, situacao, fixado, criadoEm, entrouEm, saiEm }
Erros = 403 outro_site
        502 { erro: "llm", porque, dito }   o LLM falhou: o motivo, e o que o serviço disse · 409 teto, sem_llm, sem_ia (falta a chave da IA do painel)
```

Os campos de `mudancas`, e o `campo` de cada texto, estão em `src/app/catalogo.js`.

## Como cada decisão da nota virou código

- **Três telas** num scroll só. A cena fica fixa atrás; a 2ª tela aproxima a câmera; na 3ª, um vidro fosco entra conforme o scroll. O centro da cena vai para a maior área livre da tela, e o que passa atrás do texto esmaece.
- **Geração:** o JSON só tem números e nomes de primitivas (`caixa`, `esfera`, `cilindro`, `cone`, `toro`, `lathe`, `extrusao`), até 30 partes. É validado no servidor antes de ir para o banco e de novo no navegador. **Nada vindo do LLM é executado.**
- **Sinônimos:** o conceito é comparado por nome e depois por embedding dos rótulos nos quatro idiomas. *Carro*, *automóvel* e *car* são o mesmo objeto.
- **Render:** cada objeto vira uma geometria de linhas mesclada. **Só os objetos da pessoa ganham cor de destaque** (`--sinal`). O que os visitantes criam gira em pé, para dar para reconhecer.
- **Ritual:** o objeto novo nasce de uma poeira que vira vértices e arestas, se apresenta girando devagar, com o nome e a órbita, e desce em espiral até ela. Um clique ou Escape adianta cada parte. Com a cena parada, ele já aparece pronto e espera o clique.
- **O mesmo sistema para todos:** o id do objeto decide a órbita, e a hora do servidor, o lugar nela. Cada visita olha de um ponto sorteado em volta da singularidade.
- **Órbitas:** toda órbita tem a sua linha, mais forte na de quem está em destaque. Passar o mouse mostra o nome do objeto, e um clique ou um toque leva a câmera até ele, que ela passa a acompanhar. Os botões do alto da tela fazem o mesmo pelo teclado e com leitor de tela, do objeto mais novo ao mais antigo, e depois os cinco sólidos de sempre. "Soltar" ou Escape volta à visão aberta.
- **CAPTCHA:** sorteado entre os que o dono deixou ligados, e nunca o mesmo duas vezes seguidas. Cada um imita um de verdade (marcar a caixa, palavra torta, peça que desliza, girar, segurar, áudio…), e nenhuma resposta é errada. Se a resposta vier antes do modelo, entra "colapsando a função de onda…". Cache hit pula o CAPTCHA. Escape fecha, e o objeto aparece mesmo assim.
- **Limites:** até 5 objetos de cada pessoa em órbita ao mesmo tempo (`OBJETOS_POR_PESSOA`), e 3 criações por IP/hora (cache não conta, e criação que falha é devolvida) e US$ 2 por dia. Em IPv6 conta a rede da casa, e o bloco em volta dela vale por 8 visitantes. O teto se abre ao longo do dia: um quarto à meia-noite UTC, o resto aos poucos. Quando sobra pouco, cada visitante pode criar menos, até 1 por hora, para dar para mais gente. O pior custo de cada chamada é reservado antes de ela ser feita, então pedidos simultâneos não furam o teto.
- **Recepção:** uma frase para quem chega pela primeira vez, outras para quem volta, para quem já veio 10 vezes, para os três que mais vieram e para a 42ª visita. Recarregar a página em menos de meia hora não conta outra visita. Se o objeto da pessoa ainda está em órbita, a câmera vai até ele; se já saiu, um clique o traz de volta, sem pagar outro desenho.
- **Sessão:** o cookie `sp_visita`, de 1 ano, tem um código sorteado, e o `sp_objeto`, de 7 dias, os ids dos objetos dela. Se o objeto sumiu com a página aberta, a câmera volta à visão aberta e o campo reaparece.
- **Dispositivos lentos:** porteiro (WebGL2 sem emulação) → `detect-gpu` (0–1 leve, 2 completa com ajustes, 3 completa) → medição real durante a saudação (mediana < 30 fps → leve). Depois, monitoramento: média < 45 fps em 3 janelas desce um degrau (resolução → desfoque → os 40 objetos mais novos, o da pessoa e o que ela acompanha); no último, < 24 fps → leve. O resultado fica no `localStorage`; a economia de dados vale na hora e não fica salva.
- **Versão leve:** vídeo de 12 s em loop, gravado da própria cena, e "Que haja…" que responde só com propaganda, sem chamar a API, com um texto para cada motivo (celular, PC, sem 3D, economia de dados). O vídeo cresce o que for preciso para a singularidade não ficar atrás do texto. O botão "carregar mesmo assim" força a completa.
- **3D que falha:** se a cena não abre, ou se o navegador toma o WebGL e não devolve em 5 s, entra a versão leve com um aviso. Nada fica salvo, então recarregar tenta de novo.
- **Movimento:** o botão na barra pausa as órbitas ou o vídeo. Com menos movimento pedido ao aparelho, a cena vem parada e a câmera não segue a rolagem, mas criar funciona. Na versão leve, só uma imagem é baixada.
- **Alto contraste do sistema:** a Borda vira uma linha simples, e o foco, um contorno na cor de destaque da pessoa.
- **Buscadores e idiomas:** o servidor entrega cada página já escrita, e quem não roda JavaScript lê tudo. Cada idioma tem o seu endereço: `/` (português), `/en`, `/es` e `/zh`, também com `/privacidade` no fim. Na raiz, a página segue o idioma do navegador, e um robô, que não costuma dizer nenhum, lê em português. `?lang=xx` força um idioma em qualquer endereço. Cada página indica as outras versões aos buscadores (`hreflang`), e o `/sitemap.xml` lista as oito.
- **Textos do painel:** o que o dono publica entra no HTML na hora, em todos os idiomas, e é o que os buscadores e as prévias de link leem. Projeto escondido não vai nem no código da página, e seção do aviso que o dono criou e escondeu também não.
- **Privacidade:** o texto digitado vai para o provedor do LLM, sem IP nem cookie. O servidor guarda só o conceito resultante; do texto (por 30 dias) e do IP (por cerca de uma hora) fica apenas um HMAC, que não vai para as cópias do banco. Das visitas, ele guarda quantas foram, quando foi a última e os últimos objetos criados, sob o HMAC do código sorteado. Quem passa um ano sem voltar é esquecido sozinho. A página não carrega nada de terceiros: fontes, benchmarks e vídeo saem do próprio site.
- **Aviso de privacidade:** `/privacidade` conta tudo isso ao visitante, nos quatro idiomas, e mostra o que o site lembra dele naquele momento, com um botão que apaga na hora. O dono muda os textos e a ordem, esconde seções e cria outras pelo painel. Uma linha abaixo do "Que haja…" já diz que um LLM lê o que se escreve ali. O nome do serviço em uso, os prazos e a data vêm do servidor. Os testes comparam o aviso com o código, para ele não prometer o que o site não faz.
