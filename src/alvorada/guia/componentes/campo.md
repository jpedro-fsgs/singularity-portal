# Campo de formulário

O lado app do sistema, todo em Geist (`--font-sans`). Valores técnicos (hosts, IDs, chaves) vão em Geist Mono dentro da entrada.

```html
<div class="alv-campo">
  <label class="alv-campo__rotulo" for="host">Rótulo do campo</label>
  <span class="alv-campo__moldura alv-borda alv-borda--p" data-borda="foco">
    <input class="alv-campo__entrada" id="host" placeholder="exemplo.local:8080">
  </span>
  <span class="alv-campo__ajuda">Texto de ajuda que explica o que preencher.</span>
</div>
```

- **Foco:** é a própria Borda. O hover cresce o carmesim, e durante a edição o perímetro fica todo carmesim.
- **Erro:** adicione `alv-campo--erro` ao `.alv-campo`. O trilho e a ajuda ficam em `--sinal`. Sempre escreva o erro em texto (nunca só a cor) e use `aria-invalid` e `aria-describedby`.
- `<textarea class="alv-campo__entrada">` também funciona.

## Status
```html
<span class="alv-status"><span class="alv-status__ponto" aria-hidden="true"></span>Ativo · mensagem de status</span>
```
O ponto `--sinal` significa ativo ou conectado. Para "ok", use `alv-status--ok` (ponto em `--acento`). Nada de verde.
