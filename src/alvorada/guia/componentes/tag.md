# Tag

Rótulo de tecnologia ou de tema, em Geist Mono 12px, texto `--tag-texto`, cantos retos.

```html
<!-- estática (dentro de cards) -->
<span class="alv-tag">Framework</span>

<!-- filtro -->
<div class="alv-tags">
  <span class="alv-tag alv-tag--filtro alv-borda alv-borda--pp" data-borda="selecao" role="button" tabindex="0" aria-pressed="false">Framework</span>
</div>
```

- **Estática:** borda simples de 1px `--tag-borda`. É usada dentro de cards, para não ter colchetes dentro de colchetes.
- **Filtro:** Borda com `data-borda="selecao"`. O clique fecha o perímetro em carmesim e alterna `aria-pressed`.
- Use no máximo 4 ou 5 por grupo, com gap `--space-2` (a classe `.alv-tags` já faz isso).
