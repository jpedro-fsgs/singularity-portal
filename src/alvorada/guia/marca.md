# Alvorada — guia da marca

Identidade visual pessoal de **João Pedro Gonçalves** para o site pessoal, o portfólio e os apps que ele criar. O clima vem de *2001: Uma Odisseia no Espaço*: o vácuo, a singularidade, o olho que vigia. O grafismo (partículas, órbitas, vetores, ondas, grades) puxa para *Tron*, com uma pitada da inquietação de Lynch e Del Toro. A base é o terminal que já aparece no README do GitHub.

**Púrpura estrutura, carmesim sinaliza.**

## Princípios

1. **O vácuo manda.** Cerca de 70% de qualquer tela é neutro (`fundo`, `superficie`, `linha`, `texto`). A cor só aparece quando tem uma função.
2. **Púrpura é estrutura.** `marca` e `acento` marcam o que é da marca e o que é interativo: botões, links, prompt, rótulos, índices, a órbita. Ficam com uns 22% da tela.
3. **Carmesim é sinal.** `sinal` quer dizer *agora, vivo, aqui*. Fica com no máximo ~8% da tela e nunca vira botão nem bloco grande.
4. **O ponto final é carmesim.** Ver a seção "O ponto" abaixo.
5. **Linha, não sombra.** A profundidade vem do trilho fino com colchetes (ver Bordas), de degraus de superfície e, quando algo flutua, de um eco de linha sem desfoque (ver Sombras).
6. **Terminal como linguagem.** Prompts (`usuario@host :~$`), caminhos (`~/projetos/…`), índices (`[1]`) e a barra de status estilo tmux organizam a informação.
7. **Nada de verde.** Nem em status de sucesso. Use `acento` para "ok" e `sinal` para "ativo/atenção", sempre com texto junto.

## O ponto

O ponto final carmesim é o elemento mais reconhecível do sistema. É a singularidade encolhida até o tamanho de um caractere.

- **Todo título de página e de seção** (estilos `display-xl`, `display-l`, `heading`) termina com `.` em `sinal`: `Projetos<span class="sinal">.</span>`. Isso vale mesmo para títulos que não são frases.
- **A assinatura** é `joão pedro gonçalves.`, com o ponto em `sinal`.
- **Indicadores de status** "ativo/conectado" são um ponto redondo `sinal` de 8px.
- **A singularidade** no centro da Lente e da cena 3D é o mesmo ponto, em escala.
- **Onde não usar:** títulos de card (`title`), parágrafos, botões e rótulos. Se tudo tem ponto, nada tem.
- O círculo (`radius-sol`) é reservado para a Lente, a singularidade, os pontos e os indicadores. Botões e cards nunca são redondos.

## Cor

Dois temas: **Noite** (o padrão, a identidade) e **Dia** (para leitura longa e apps usados de dia). Os tokens têm o mesmo nome nos dois temas e trocam de valor sozinhos.

| Papel | Tokens | Proporção |
|---|---|---|
| Neutros | `fundo`, `superficie`, `superficie-baixa`, `pontilhado`, `linha`, `linha-forte`, `grade`, `texto`, `texto-2`, `texto-3` | ~70% |
| Estrutura | `marca`, `acento`, `tag-texto`, `tag-borda`, `marca-profunda`, `sobre-marca` | ~22% |
| Sinal | `sinal` | ~8% |
| Pontes (só no grafismo) | `ponte`, `ponte-escura` | — |

No tema Dia, o púrpura e o carmesim ficam mais escuros (`marca` #6D28D9, `acento` #5B2BC8, `sinal` #CC1A40) para manter 4,5:1 sobre o fundo claro. O fundo Dia é um branco levemente violeta (#F5F3FA), nunca branco puro.

Regras:
- O botão principal é `marca` com texto `sobre-marca`. O secundário tem borda `linha-forte` e texto `texto`.
- Carmesim nunca aparece ao lado de um bloco púrpura do mesmo tamanho. Se os dois disputam espaço, o carmesim encolhe até virar ponto ou linha.
- Degradês só existem no grafismo: núcleo `sinal` → `ponte` → `marca` → `marca-profunda` → `fundo`. Nunca use degradê em interface.
- Todos os pares de texto passam 4,5:1 nos dois temas.

## Tipografia

Três famílias, todas do Google Fonts:

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Funnel+Display:wght@700;800&family=Geist:wght@400;500;600&family=Geist+Mono:wght@300;400;600&display=swap">
```

| Família | Variável | Para quê |
|---|---|---|
| **Funnel Display** 700/800 | `--font-display` | Títulos e assinatura. Caixa baixa, espaçamento negativo, ponto final carmesim. |
| **Geist** 400/500/600 | `--font-sans` | **Apps e leitura longa:** interface, formulários, documentação, painéis. É a opção mais legível do sistema. |
| **Geist Mono** 300/400/600 | `--font-mono` | Terminal: prompt, código, caminhos, metadados, tags e o texto corrido do site. |

Como escolher:
- **No site e no portfólio**, o texto corrido usa `body-mono` (Geist Mono 300). A voz de terminal faz parte da identidade.
- **Nos apps**, o texto usa `ui-body` (Geist 400, 16px) e a mono fica para dados técnicos: hosts, IDs, comandos, números alinhados.
- Funnel Display substituiu a Syne: o "j" minúsculo da Syne não tem descendente, e "projetos" era lido como "proietos". A Funnel tem um "j" claro e um ponto redondo, que conversa com a singularidade.
- O estilo `label` (11px, `0.12em`) é sempre em CAIXA ALTA e em `acento`.

## A marca: a Lente

A marca é a **Lente**: anéis concêntricos finos em `acento`, uma **singularidade carmesim** (`sinal`) no centro e uma órbita inclinada com um satélite. Lembra o olho do HAL, um diagrama orbital e um nó de rede.

- **Sozinha,** em avatar e perfil: `marca-escuro.svg` ou `marca-claro.svg`. Em 16–32px: `assets/favicon.svg`.
- A Lente **nunca é preenchida.** Um disco macio com anel e centro vermelho lia como um mamilo, e por isso foi descartado (ver o arquivo do design system).

## O nome

A assinatura é o nome inteiro, em minúsculas, com o ponto final carmesim: **joão pedro gonçalves.**

- **Uma linha** (`assinatura-linha-*.svg`): para cabeçalho largo e rodapé.
- **Empilhada** (`assinatura-empilhada-*.svg`): "joão pedro" sobre "gonçalves.", para capa, /sobre e espaços quadrados.
- **Forma curta** (`jp-*.svg`): **jp.**, para favicon, avatar, ícone de app e o chip `[jp]` da barra de status. Nunca use "jp." como assinatura principal.
- Sempre em Funnel Display 800, sempre em minúsculas, sempre com acentos. Em URLs e handles, sem acento: `joaopedrogoncalves`, `jpedro-fsgs`.
- A Lente fica à esquerda do nome, centralizada na altura do bloco de texto.
- "jpg" foi aposentado: lia como formato de imagem e não lembrava o nome (as assinaturas antigas estão em o arquivo do design system).

## A versão grande: a singularidade

Quando há espaço, a marca vira a **singularidade**, o sol de *2001*: um ponto carmesim quase branco no centro, uma aura púrpura que se dissolve no `fundo`, anéis finos e uma órbita.

- **No site, ela é uma cena 3D**, não um hero. É feita em three.js: a singularidade no centro e sólidos geométricos (icosaedro, octaedro, tetraedro, dodecaedro, cubo) desenhados só com **arestas e vértices**, em órbita lenta, com poeira estelar ao fundo. As regras estão em `guia/componentes/singularidade.md`, e a cena está em `montarSingularidade()` de `js/alvorada.js`.
- **Em imagem estática** (capas, og:image, fallback sem WebGL): `assets/logos/singularidade-escuro.svg` ou `singularidade-claro.svg`.
- O degradê da aura é o único degradê permitido no sistema: `sinal` → `ponte` → `marca` → `marca-profunda` → transparente.

## Grafismo

Formas, nunca ilustrações:
- **Arestas e vértices:** tudo o que é 3D é wireframe, com linhas de 1px em `acento` e vértices como pontos. Nada de faces preenchidas, sombras, reflexos ou materiais com luz.
- **Partículas:** estrelas de 0.3 a 1.6px. Umas 80% neutras (`texto-3`), o resto em `acento`, e só ~4% em `sinal`.
- **Órbitas e anéis:** elipses e círculos finos em `grade` e `ponte-escura`, sempre inclinados, nunca de frente.
- **Horizonte:** uma linha de 1px em `sinal` que atravessa a largura toda, em peças 2D.
- **Grade de pontos:** pontos de 1px em `pontilhado` a cada 24px (`space-5`), no fundo de seções.
- **Movimento:** lento e contínuo (órbitas, rotação, deriva de câmera). Sempre respeite `prefers-reduced-motion`.

## Voz

Português direto e técnico, frases curtas, primeira pessoa. Fala do que está "no fundo da pilha" (pacotes, contêineres, modelos) com precisão e um pouco de humor seco. Títulos são afirmações curtas terminadas em ponto (carmesim).

## Bordas

Tudo o que tem contorno usa a **Borda** (`guia/componentes/borda.md`): um trilho fino em `linha`, colchetes nos quatro cantos e um carmesim que se move com a interação.

- **Repouso:** três colchetes em `acento` e o **inferior direito em `sinal`**. É o ponto final de cada elemento.
- **Hover:** o carmesim do canto inferior direito cresce pela base e pela direita, até encostar nos colchetes vizinhos.
- **Ação:** o colchete superior esquerdo vira carmesim e percorre o perímetro inteiro até fechar no canto inferior direito.
- Hover e ação correm em paralelo, sem que um substitua o outro.

Isso mantém o carmesim como sinal: em repouso ele é só um canto, e só toma o contorno de quem está sendo usado. Não use bordas arredondadas, sombras ou bordas tracejadas em componentes. O tracejado fica para as órbitas do grafismo.

## Sombras

Não existe sombra cinza desfocada no sistema. A profundidade tem duas formas, e as duas vêm da própria identidade:

- **Eco** (`eco`, `eco-forte`): uma cópia da linha deslocada para baixo e para a direita, sem desfoque, como uma segunda aresta. `eco` (4px, cor `linha`) é para elevação baixa: card arrastado, barra flutuante. `eco-forte` (8px, `marca-profunda`) é para menus, popovers e modais.
- **Luz** (`aura`, `brilho-sinal`): o brilho da singularidade. `aura` é púrpura e fica reservada para a marca (a Lente, a imagem da singularidade, o modal principal). `brilho-sinal` é carmesim, aparece no máximo uma vez por tela e só num elemento em ação que precisa de ênfase máxima.
- **Foco** (`foco`): um anel de 1px em `acento`, com 2px de folga, para links e ícones que não têm Borda.
- Todo o resto usa `sombra-nenhuma`. Cards, campos e botões já têm a Borda, então não ganham sombra.

## Componentes

Veja `guia/componentes/` para cada componente, com o HTML pronto e as regras de uso.

## Origem

Este sistema foi construído a partir das explorações no canvas *Identidade visual — jpg* (direção J · Alvorada). Na v2 vieram o ponto final carmesim como regra, o tema Dia, a Geist para apps e a troca da Syne pela Funnel Display. Na v3, a Lente virou a marca, e a singularidade, com sua cena 3D, virou a versão grande. Na v4, a assinatura passou a ser "joão pedro gonçalves." e o sistema passou a se chamar Alvorada.
