# Borda

O contorno de tudo no sistema: um trilho fino em `--linha`, colchetes nos quatro cantos (três em `--acento`, o inferior direito em `--sinal`) e um carmesim que se move com a interação.

```html
<div class="alv-borda" data-borda="selecao" role="button" tabindex="0" aria-pressed="false">…</div>
```

```js
import { aplicarBorda } from './js/alvorada.js';
aplicarBorda();               // prepara todos os .alv-borda da página
// em SPA: observarBordas() prepara também os que aparecerem depois
```

## Estados
- **Repouso:** trilho e colchetes. Só o canto inferior direito é carmesim, e ele faz o papel do ponto final.
- **Hover e foco pelo teclado:** o carmesim do canto inferior direito cresce pela base e pela direita, até encostar nos colchetes vizinhos, sem cobrir o púrpura.
- **Ação** (classe `alv-ativo`): o colchete superior esquerdo vira carmesim e percorre o perímetro em duas frentes, até fechar no canto inferior direito.
- **Escolhido e com o foco do teclado:** com o perímetro todo em carmesim, não sobra como mostrar o foco. Entra em volta o anel `--foco`.
- **Em paralelo:** hover e ação são camadas independentes. Se acontecem em sequência, as duas crescem ao mesmo tempo até se encontrarem.
- **Recolhimento:** a ação recolhe de uma vez, em 0,14 s. Crescer devagar e recolher rápido deixa o clique com cara de resposta.
- **Alto contraste do sistema** (`forced-colors`): o navegador apaga degradês, sombras e cores de fundo, e com eles o trilho e os colchetes. No lugar fica uma linha simples, que em ação engrossa na cor de destaque da pessoa. O foco vira um contorno em volta (`base.css`).

## Modos (`data-borda`)
| Valor | Comportamento | Para |
|---|---|---|
| `selecao` | clique ou Enter alterna a ação e atualiza `aria-pressed` | cards, tags de filtro |
| `acao` | clique liga a ação por ~1 s | botões |
| `foco` | ação ligada enquanto algo dentro tem foco | campos |
| (ausente) | só hover | blocos de código, elementos não interativos |

O estado também pode vir do app: `ativarBorda(el, true)` ou a classe `alv-ativo` (por exemplo, no item da rota atual).

## Tamanhos
`alv-borda` (colchetes de 12px) para cards e blocos; `alv-borda--p` (7px) para botões e campos; `alv-borda--pp` (5px) para tags.

## Regras
- O elemento recebe sete `<i aria-hidden>` internos, então não pode ser `<input>`, `<img>` nem `<canvas>`: envolva com um `<span class="alv-borda">`.
- Os colchetes são pintados como `background-image`. Num elemento com borda, use `background-color` para o fundo, nunca o atalho `background:`, que apaga os colchetes.
- Conteúdo que cobre o elemento todo (canvas, imagem de fundo) esconde os colchetes. A cena 3D não usa Borda.
- Botão cheio: envolva com `<span class="alv-btn-moldura alv-borda alv-borda--p">`, para os colchetes ficarem por fora do preenchimento.
- Tempos: `--alv-d` (crescimento, 0,36 s) e `--alv-dr` (recolhimento, 0,14 s). Com `prefers-reduced-motion`, os estados trocam sem animação.
