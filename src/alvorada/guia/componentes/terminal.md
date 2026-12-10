# Prompt e bloco de comando

```html
<div class="alv-prompt"><span class="alv-prompt__usuario">usuario@host</span> :~$ <span class="alv-prompt__comando">whoami</span></div>

<code class="alv-comando alv-borda alv-borda--p"><span class="alv-comando__cifrao">$ </span>comando --opcao valor</code>
```

- O prompt serve de sobretítulo de seção: usuário em `--acento`, caminho e `$` em `--texto-3`, comando em `--texto`.
- O bloco de comando tem fundo `--superficie-baixa` e Borda só com hover. O `$` não é selecionável, para a cópia sair limpa.
- O cursor piscando, se houver, é o único lugar do prompt onde o `--sinal` entra.
