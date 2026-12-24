# Alvorada — regras de design para este projeto

Este projeto usa o design system **Alvorada**, nesta pasta. Antes de criar ou alterar qualquer interface, leia `guia/marca.md` e o guia do componente em `guia/componentes/`. Use os componentes e as classes existentes. Não invente estilos paralelos.

## Sempre
- Use as variáveis de `css/tokens.css` (`var(--fundo)`, `var(--texto)`, `var(--marca)`, `var(--acento)`, `var(--sinal)`, `var(--space-*)`, `var(--font-*)`…). Nunca escreva hex, rgb ou tamanhos de fonte soltos em componentes.
- Os dois temas precisam funcionar: Noite (padrão) e Dia, via `data-theme` no `<html>`. Teste nos dois.
- Títulos de página e de seção (`alv-display-xl`, `alv-display-l`, `alv-heading`) são em **caixa baixa** ou frase, em Funnel Display, e terminam com o ponto final carmesim: `Projetos<span class="alv-ponto">.</span>`. Títulos de card, botões e rótulos não levam ponto.
- Todo contorno usa a Borda (`alv-borda`, com `data-borda` = `selecao`, `acao` ou `foco` quando o elemento é interativo) e é preparado com `observarBordas()` ou `aplicarBorda()`. Elementos com Borda usam `background-color`, nunca o atalho `background:`.
- Tipografia: Funnel Display em títulos; Geist Mono no texto do site e em tudo que é técnico (código, caminhos, tags, metadados); Geist (`.alv-app`) em apps e leitura longa.
- Acessibilidade: elementos clicáveis de verdade (`<a href>`, `<button>`, ou `role="button"` com `tabindex="0"`), `aria-pressed` em seleções, `aria-current="page"` na navegação, contraste de 4,5:1, e `prefers-reduced-motion` respeitado. O alto contraste do sistema (`forced-colors`) apaga fundos, degradês e sombras: o que depende deles para mostrar foco ou escolha precisa de uma regra própria.

## Cor
- Cerca de 70% neutros, 22% púrpura (`--marca` e `--acento`: estrutura, links, interação) e no máximo ~8% carmesim (`--sinal`).
- O carmesim é **sinal**: ponto final, canto inferior direito da Borda, contorno em ação, aba ativa, status "ativo", erro. Nunca use em fundo de botão, bloco grande ou texto corrido.
- **Nada de verde**, nem em sucesso. Para "ok", use `--acento`.
- O único degradê permitido é a aura da singularidade. Não use degradês em interface.

## Nunca
- Cantos arredondados em botões, cards, campos ou tags (só círculos em pontos de status e na marca).
- Sombras cinza desfocadas. A elevação usa `--eco` ou `--eco-forte`; a luz usa `--aura` (só marca) e `--brilho-sinal` (no máximo um por tela).
- Bordas tracejadas em componentes (o tracejado é só das órbitas no grafismo).
- Recolorir, preencher ou distorcer a Lente. Usar a assinatura em outra fonte.
- Ilustrações, emoji ou ícones preenchidos. Grafismo é geometria: arestas, vértices, órbitas, partículas, grade de pontos.
- "jpg" como nome ou lema (foi aposentado). A assinatura é **joão pedro gonçalves.**, e a forma curta é **jp.**

## Arquivos
- Tokens: `tokens/tokens.json` é a fonte, e `css/tokens.css` é gerado a partir dela. Mude os dois juntos.
- Componentes: `css/componentes.css`, com o HTML de referência em `guia/componentes/*.md`.
- Comportamento: `js/alvorada.js` (Borda, Singularidade, tema).
- Logos e imagens: `assets/`. Use `assinatura-linha-*` no cabeçalho, `assinatura-empilhada-*` em capas, `jp-*` e `favicon.svg` em espaços pequenos, e `singularidade-*` como og:image.
- Referência visual: `exemplos/index.html`.
