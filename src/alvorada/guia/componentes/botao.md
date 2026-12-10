# Botão

Cantos retos. No site, o rótulo vai em Geist Mono, em caixa baixa, como se fosse um comando. Dentro de `.alv-app`, vai em Geist 500.

```html
<!-- principal: no máximo um por tela -->
<span class="alv-btn-moldura alv-borda alv-borda--p" data-borda="acao">
  <a class="alv-btn alv-btn--primario" href="/projetos">ação principal →</a>
</span>

<!-- secundário -->
<button class="alv-btn alv-btn--secundario alv-borda alv-borda--p" data-borda="acao" type="button">acao-secundaria.sh</button>

<!-- texto -->
<button class="alv-btn alv-btn--texto" type="button">ação de texto ↗</button>
```

- **Principal:** fundo `--marca`, texto `--sobre-marca`, dentro da moldura com colchetes.
- **Secundário:** sem fundo, com a Borda direto no botão. No site, o rótulo pode imitar um arquivo (`contato.sh`).
- **Texto:** só `--acento`, sem borda, para ações terciárias. O foco é o anel `--foco`.
- Nunca use `--sinal` como fundo de botão.
