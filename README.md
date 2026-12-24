# Singularity Portal

![A singularidade carmesim com objetos em órbita e a assinatura joão pedro gonçalves](public/og/singularity-portal.jpg)

Portfólio de **joão pedro gonçalves.**: um sistema 3D com uma singularidade carmesim no centro e sólidos em wireframe em órbita. O visitante completa a frase **"Que haja…"**, responde a um CAPTCHA existencial (que é o loading disfarçado) e o objeto pedido, gerado por um LLM, entra em órbita. A identidade visual é o design system **Alvorada** (`src/alvorada/`).

Um processo só: Fastify serve a API e o site na mesma porta, com SQLite num arquivo. Precisa de Node 22.13 ou mais novo. O dono cuida dos objetos e dos textos em `/admin`, sem mexer no código.

**Situação:** pronto e testado, ainda fora do ar. O que falta, as decisões e as armadilhas estão no [HANDOFF.md](HANDOFF.md). O [relatório](relatorio/README.md) detalha as lacunas e as ideias de novas funcionalidades.

## Rodar

```bash
npm install
```

```bash
npm run dev
```

Abre em http://localhost:5173, e a API reinicia ao salvar. O painel fica em http://localhost:5173/admin. Sem chave, a API usa o **provedor simulado**: respostas prontas e de graça, com banco, cache, limites e validação de verdade.

Para usar um LLM, copie o exemplo e preencha `LLM_API_KEY`:

```bash
cp .env.example .env
```

| Comando | O que faz |
|---|---|
| `npm run build` e depois `npm start` | monta o site e serve tudo em http://localhost:3000 |
| `npm run senha` | cria a senha do painel, ou troca a que se perdeu |
| `npm run moderar` | lista, bloqueia ou apaga conceitos |
| `npm run copiar` | copia o banco na hora, com o site no ar. A cópia diária é automática |
| `npm run gravar-leve` | refaz o vídeo da versão leve e a prévia de link (pede ffmpeg e o Chromium do Playwright) |

## Testar

| Comando | O que faz |
|---|---|
| `npm test` | servidor, limites, avisos, cópia do banco, painel, geometria e textos, em 3 segundos |
| `npm run test:navegador` | monta o site e usa cada parte como um visitante, e o painel como o dono, no Chromium, no Firefox e no WebKit (o motor do Safari) |
| `npm run avaliar` | faz 125 pedidos ao LLM do `.env` e diz o que piorou. Custa cerca de US$ 0,02, que contam no teto do dia |

Os testes de navegador usam os navegadores do Playwright, que se instalam uma vez só:

```bash
npx playwright install
```

Para rodar um motor de cada vez:

```bash
npm run test:navegador -- --project=chromium
```

- Cada teste sobe o próprio servidor, com o provedor simulado e o banco em memória: não gasta nada e não mexe nos seus dados.
- No Linux, o Firefox só tem WebGL com janela. Numa máquina sem monitor, ponha `xvfb-run` na frente do comando.

A avaliação compara o LLM com `testes/llm/referencia.json`, que guarda quantas de 5 vezes cada pedido dava certo. Ela termina com erro se algo piorou ou se um pedido impróprio passou. Mudou as instruções de propósito e gostou do resultado? Grave a referência nova, por cerca de US$ 0,06:

```bash
npm run avaliar -- --gravar
```

A lista de pedidos tem palavrões e símbolos de ódio porque são eles que o site precisa recusar.

## Publicar

No `.env`: `LLM_API_KEY`, `URL_DO_SITE` (o endereço público, para as prévias de link) e, atrás de um proxy, `CONFIAR_PROXY=loopback,uniquelocal`. Depois:

```bash
docker compose up -d --build
```

O contêiner só escuta em `127.0.0.1:3000`. O HTTPS fica com o proxy da frente. Com o Caddy, por exemplo, basta:

```
exemplo.com {
	reverse_proxy 127.0.0.1:3000
}
```

- **Sem `CONFIAR_PROXY`, todos os visitantes parecem ter o mesmo IP** e dividem as 3 criações por hora.
- **O HTTPS é obrigatório.** O Caddy redireciona quem chega sem ele, e o site avisa o navegador para só voltar por HTTPS, durante um ano (HSTS). Outro proxy precisa redirecionar e mandar `X-Forwarded-For` e `X-Forwarded-Proto`.
- O banco fica no volume `dados` e se atualiza sozinho em versões novas.
- Mudou o `URL_DO_SITE`? Rode o comando acima de novo, porque o endereço entra na montagem do site.

### Entrar no painel

Em `/admin` dá para ver como o site está, cuidar dos objetos em órbita e mudar os textos, os projetos e os contatos. A senha nasce no servidor, que a mostra uma vez só:

```bash
docker compose exec portal node server/senha.js
```

Perdeu a senha? Rode de novo: sai outra, e a antiga deixa de valer, junto com as sessões abertas. Fora do Docker, o comando é `npm run senha`.

- **Órbitas:** criar, fixar (o objeto fica sem prazo; cabe até metade da órbita), tirar, bloquear, trocar os nomes e apagar. Vale na hora, e um clique desfaz a última mudança de cada objeto.
- **Página:** o que você escreve é rascunho, guardado no seu navegador, até clicar em "Publicar". "Ver prévia" abre o site com o rascunho, que só você vê. O histórico guarda as 50 últimas versões, e qualquer uma volta para o rascunho.
- **O banco guarda só o que você mudou.** Os originais continuam no código, e um texto em que ninguém mexeu acompanha as versões novas dele.
- **Chinês, inglês e espanhol não se traduzem sozinhos:** o painel avisa quando uma mudança ficou só em alguns idiomas.

### Provedor do LLM

- **`openai`** é o de produção. O padrão é `gpt-6-luna` para texto e `text-embedding-3-small` para juntar sinônimos.
- **`opencode-go`** serve para desenvolver. Os [termos do OpenCode](https://opencode.ai/legal/terms-of-service) limitam o serviço ao uso interno, então ele não deve atender um site público.
- Medido em dezembro de 2026: cerca de 1 s para entender o pedido, 3 s para gerar e US$ 0,0004 por objeto novo. O teto de US$ 2 por dia dá uns 5 mil objetos.
- Outro modelo exige `PRECO_ENTRADA` e `PRECO_SAIDA`: sem preço não existe teto, e o servidor se recusa a subir.

Todas as variáveis estão explicadas em `.env.example`.

### Receber avisos

`/api/avisos` responde 200 quando está tudo certo e 503 quando algo precisa de você:

| Aviso | O que houve | O que fazer |
|---|---|---|
| `llm` | o LLM não passou na última prova | conferir a chave e o saldo no provedor; o motivo está em `docker compose logs` |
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

O banco guarda os objetos, **a lista de bloqueios**, **o que você publicou na página**, os limites e o gasto do dia. O servidor faz uma cópia por dia, com o site no ar, confere se ela abre e guarda as 7 últimas em `dados/copias/`. Nela não vai nada sobre visitantes, nem a senha do painel.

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

- **Depois de restaurar, crie a senha do painel de novo** ("Entrar no painel", acima).
- **Não copie o `portal.db` direto com o servidor no ar.** Os dados recentes ficam em outro arquivo, o `portal.db-wal`, e a cópia sai incompleta.
- **Não restaure com `docker compose cp`.** O arquivo volta pertencendo ao root: o site abre, mas ninguém consegue criar nada.

## Estrutura

```
index.html              as três telas: sistema · "Que haja…" · janela da nave
admin.html              o painel do dono
src/main.js             textos, modos (completa/leve), sessão, fluxo de criação e scroll
src/app/
  i18n.js               textos pt · en · es · zh-Hans (detecção pelo navegador; ?lang=xx força)
  palco.js              o visual da cena: singularidade, anéis, poeira, cores do tema
  cena.js               a cena do site: objetos dos visitantes, câmera, enquadramento, medição e degraus
  leve.js               versão leve: o vídeo em loop
  geometria.js          valida o JSON declarativo (no servidor e no navegador) e monta as linhas
  captcha.js            as 10 perguntas do CAPTCHA e a animação de espera
  capacidade.js         teste de capacidade em 3 camadas e limiares
  api.js · sessao.js    cliente da API · cookie do objeto da sessão (7 dias)
  config.js             contatos, links dos projetos e título da página: os originais
  conteudo.js           junta os originais com o que o dono publicou pelo painel
  catalogo.js           cada campo que o painel muda, quanto cabe nele e a conferência
  glitch.js             a saudação que passa por vários idiomas
  estilo.css            layout da página, só com tokens do Alvorada
  base.js · moldura.css · tema.js · dom.js   o que o site e o painel dividem: fontes, barra, tema, elementos
src/admin/              o painel (só em português), que o site não carrega
  main.js · api.js      entrada, telas por endereço · cliente de /api/admin
  geral.js · orbitas.js · pagina.js · projetos.js   as telas
  rascunho.js           as mudanças que ainda não foram publicadas, no navegador do dono
  previa.js             a faixa no alto do site quando o dono confere o rascunho (/?previa)
src/alvorada/           design system (tokens, Borda, componentes, logos, guia)
server/
  index.js · app.js     sobe o servidor · rotas, CSP e arquivos do site
  config.js             variáveis de ambiente, com erro claro quando falta algo
  desejos.js            o caminho do texto ao objeto: memória → cache → limites → geração
  limites.js            3 por IP/hora, e o teto diário em dólar, que se abre ao longo do dia
  banco.js              SQLite: modelos, órbitas, memória, limites
  copias.js             cópia diária do banco, conferida e sem dados de visitantes
  vigia.js              o que roda sozinho a cada 15 minutos, e os avisos para o dono
  painel/               o painel: senha e sessão, órbitas com desfazer, publicação e rotas
  senha.js              cria a senha do painel, pelo terminal
  moderar.js            moderação pelo terminal
  copiar.js             cópia do banco na hora, pelo terminal
  llm/                  cliente HTTP, instruções, provedores, provedor simulado, atalhos de geometria
  testes/               servidor, limites, avisos, cópia do banco, painel, geometria e textos (npm test)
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
GET  /api/universo                    → Objeto[]   até 100 objetos, até 7 dias (com ETag)
POST /api/normalizar {texto, idioma}  → { status, pedido?, rotulos?, objeto? }
       ok         a geração já começou no servidor; o `pedido` serve para buscá-la
       cache      já existia, em órbita ou guardado: vem em `objeto`
       gibberish · meta · obsceno · limite_ip · teto_diario
POST /api/gerar {pedido}              → Objeto | 404 pedido_vencido (5 min)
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

Tudo em `/api/admin`. Fora `/sessao`, só responde a quem entrou, e mudanças só valem vindas do próprio site.

```
GET    /sessao                 → { dentro, temSenha }
POST   /sessao {senha}         → { dentro, temSenha } e o cookie sp_painel, de 30 dias | 401 senha_errada
DELETE /sessao                 → sai
GET    /resumo                 → { avisos, orbitas, gasto, llm, copiadoEm, pagina }

GET    /orbitas?busca&situacao&em&conceito   → { itens: Item[], mais, contagem }   de 24 em 24, do mais novo ao mais antigo
       situacao       orbita | fixado | guardado | bloqueado
       em, conceito   do último que já veio: entrouEm (ou criadoEm) e conceito
GET    /orbitas/:conceito      → { item } | 404 nao_encontrado
POST   /orbitas {texto}        → { status, item }   sem o limite por visitante, mas dentro do teto do dia
POST   /orbitas/:conceito/por | tirar | fixar | soltar | bloquear | liberar | apagar
                               → { item, desfazer } | 409 bloqueado, muitos_fixados
PUT    /orbitas/:conceito/nomes {pt, en, es, "zh-Hans"}   → { item, desfazer } | 400 nome_vazio
POST   /desfazer {id}          → { item } | 410 tarde_demais   só a última mudança de cada objeto

GET    /pagina                 → { versao, mudancas, criadaEm, versoes }   versão 0: a do código
PUT    /pagina {base, mudancas}   → o mesmo | 409 conflito, com o mesmo | 422 nao_confere { erros }
       base           a versão que a pessoa estava vendo
       mudancas       { "tagline.pt": "…", "contato.email": null }   null volta ao original

Item  = { conceito, rotulos, geometria, situacao, fixado, criadoEm, entrouEm, saiEm }
Erros = 401 sem_sessao · 403 outro_site
```

Os campos de `mudancas` estão em `src/app/catalogo.js`.

## Como cada decisão da nota virou código

- **Três telas** num scroll só. A cena fica fixa atrás; a 2ª tela aproxima a câmera; na 3ª, um vidro fosco entra conforme o scroll. O centro da cena vai para a maior área livre da tela, e o que passa atrás do texto esmaece.
- **Geração:** o JSON só tem números e nomes de primitivas (`caixa`, `esfera`, `cilindro`, `cone`, `toro`, `lathe`, `extrusao`), até 30 partes. É validado no servidor antes de ir para o banco e de novo no navegador. **Nada vindo do LLM é executado.**
- **Sinônimos:** o conceito é comparado por nome e depois por embedding dos rótulos nos quatro idiomas. *Carro*, *automóvel* e *car* são o mesmo objeto.
- **Render:** cada objeto vira uma geometria de linhas mesclada. **Só o objeto da sessão ganha cor de destaque** (`--sinal`, com órbita própria). O que os visitantes criam gira em pé, para dar para reconhecer.
- **CAPTCHA:** uma pergunta sorteada, nenhuma resposta errada. Se a resposta vier antes do modelo, entra "colapsando a função de onda…". Cache hit pula o CAPTCHA. Escape fecha, e o objeto aparece mesmo assim.
- **Limites:** 3 criações por IP/hora (cache não conta, e criação que falha é devolvida) e US$ 2 por dia. Em IPv6 conta a rede da casa, e o bloco em volta dela vale por 8 visitantes. O teto se abre ao longo do dia: um quarto à meia-noite UTC, o resto aos poucos. Quando sobra pouco, cada visitante pode criar menos, até 1 por hora, para dar para mais gente. O pior custo de cada chamada é reservado antes de ela ser feita, então pedidos simultâneos não furam o teto.
- **Sessão:** cookie `sp_objeto` de 7 dias, só com o id. Se o objeto sumiu, a câmera volta à visão aberta e o campo reaparece.
- **Dispositivos lentos:** porteiro (WebGL2 sem emulação) → `detect-gpu` (0–1 leve, 2 completa com ajustes, 3 completa) → medição real durante a saudação (mediana < 30 fps → leve). Depois, monitoramento: média < 45 fps em 3 janelas desce um degrau (resolução → desfoque → 40 objetos); no último, < 24 fps → leve. O resultado fica no `localStorage`; a economia de dados vale na hora e não fica salva.
- **Versão leve:** vídeo de 12 s em loop, gravado da própria cena, e "Que haja…" que responde só com propaganda, sem chamar a API, com um texto para cada motivo (celular, PC, sem 3D, economia de dados). O botão "carregar mesmo assim" força a completa.
- **3D que falha:** se a cena não abre, ou se o navegador toma o WebGL e não devolve em 5 s, entra a versão leve com um aviso. Nada fica salvo, então recarregar tenta de novo.
- **Movimento:** o botão na barra pausa as órbitas ou o vídeo. Com menos movimento pedido ao aparelho, a cena vem parada e a câmera não segue a rolagem, mas criar funciona. Na versão leve, só uma imagem é baixada.
- **Alto contraste do sistema:** a Borda vira uma linha simples, e o foco, um contorno na cor de destaque da pessoa.
- **Textos do painel:** o servidor põe no HTML o que o dono publicou. A página já nasce com os textos novos, e os buscadores e as prévias de link leem o título e a descrição certos. Um projeto escondido não vai nem no código da página.
- **Privacidade:** o texto digitado vai para o provedor do LLM, que o interpreta. O servidor guarda só o conceito resultante; do texto e do IP fica apenas um HMAC, que não vai para as cópias do banco. A página não carrega nada de terceiros: fontes, benchmarks e vídeo saem do próprio site.
