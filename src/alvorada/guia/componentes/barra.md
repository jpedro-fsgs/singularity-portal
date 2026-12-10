# Barra de status

A navegação principal, no formato da barra de status do tmux.

```html
<nav class="alv-barra" aria-label="Seções">
  <a class="alv-barra__chip" href="/">[jp]</a>
  <a class="alv-barra__janela" href="/sobre" aria-current="page">0:sobre</a>
  <a class="alv-barra__janela" href="/projetos">1:projetos</a>
  <a class="alv-barra__janela" href="/stack">2:stack</a>
  <a class="alv-barra__janela" href="/contato">3:contato</a>
  <span class="alv-barra__local">cidade, país · coordenada</span>
</nav>
```

- A janela ativa é marcada com `aria-current="page"`: ela fica em `--sinal` e ganha o `*` sozinha.
- O fundo é `--superficie-baixa`, com borda superior `--linha` e 40px de altura.
- No celular, a localização some e as janelas rolam na horizontal.
