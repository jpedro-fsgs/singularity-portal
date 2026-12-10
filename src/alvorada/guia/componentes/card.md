# Card de projeto

Uma janela de terminal: cabeçalho com o caminho e o shell, e corpo com índice, título, descrição e tags.

```html
<a class="alv-card alv-borda" href="/projetos/nome-do-projeto">
  <div class="alv-card__cabecalho"><span>~/projetos/nome-do-projeto</span><span>zsh</span></div>
  <div class="alv-card__corpo">
    <h3 class="alv-card__titulo"><span class="alv-card__indice">[1]</span>Nome do projeto</h3>
    <p class="alv-card__descricao">Descrição curta em duas ou três linhas: o problema que resolve e como resolve.</p>
    <div class="alv-tags"><span class="alv-tag">Linguagem</span><span class="alv-tag">Framework</span></div>
  </div>
</a>
```

- Como link (`<a>`), o card só tem o hover. Como item selecionável, use `<article … data-borda="selecao" role="button" tabindex="0" aria-pressed="false">`.
- O título usa Funnel Display 700 (estilo `title`), **sem** ponto final. O índice `[n]` vai em `--acento`.
- A descrição tem 2 ou 3 linhas. Depois vêm até 4 tags estáticas.
- O card não levanta nem ganha sombra. Para um card sendo arrastado, use `.alv-eco`.
