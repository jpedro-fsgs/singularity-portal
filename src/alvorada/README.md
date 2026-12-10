# Alvorada — design system

Identidade visual de **joão pedro gonçalves.** para o site, o portfólio e os apps. São tokens em CSS e JSON, componentes como classes CSS, um módulo JS para a borda animada e a cena 3D, logos em SVG e um guia da marca.

## Conteúdo

```
alvorada/
├── CLAUDE.md                 regras para o Claude Code seguir neste projeto
├── README.md                 este arquivo
├── tokens/tokens.json        fonte dos tokens (cores nos dois temas, tipo, espaço, raio, sombra)
├── css/
│   ├── alvorada.css          importa os quatro abaixo
│   ├── tokens.css            variáveis CSS, temas Noite e Dia, classes de texto (.alv-display-xl…)
│   ├── base.css              padrões de página, ponto final (.alv-ponto), foco, utilitários
│   ├── borda.css             a Borda de colchetes (.alv-borda)
│   └── componentes.css       botão, tag, card, campo, status, prompt, barra, singularidade
├── js/
│   ├── alvorada.js           ES module: aplicarBorda, observarBordas, montarSingularidade, tema
│   └── alvorada.d.ts         tipos
├── assets/
│   ├── logos/                Lente, assinaturas (linha, empilhada), jp. — versões escuro e claro
│   ├── favicon.svg
│   └── singularidade-*.svg   versão grande estática (og:image, fallback da cena 3D)
├── guia/
│   ├── marca.md              princípios, cor, tipo, marca, nome, grafismo, voz, bordas, sombras
│   └── componentes/*.md      HTML pronto e regras de cada componente
└── exemplos/index.html       todos os componentes numa página, com troca de tema
```

## Instalação

1. Copie a pasta `alvorada/` para o projeto (por exemplo, `src/alvorada/` ou `design-system/`). Os logos podem ir para a pasta de arquivos públicos.
2. Carregue as fontes no `<head>`:
   ```html
   <link rel="preconnect" href="https://fonts.googleapis.com">
   <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
   <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Funnel+Display:wght@700;800&family=Geist:wght@400;500;600&family=Geist+Mono:wght@300;400;600&display=swap">
   ```
   Para hospedar as fontes você mesmo: `npm i @fontsource/funnel-display @fontsource/geist-sans @fontsource/geist-mono`.
3. Importe o CSS: `@import "./alvorada/css/alvorada.css";` no CSS global, ou `import './alvorada/css/alvorada.css'` no ponto de entrada do bundler.
4. Ligue a Borda uma vez, depois que a página montar:
   ```js
   import { observarBordas } from './alvorada/js/alvorada.js';
   observarBordas(); // prepara os .alv-borda atuais e os que aparecerem depois
   ```
5. Para a cena 3D: `npm install three@0.160.0` e siga `guia/componentes/singularidade.md`.
6. Tema: `<html data-theme="noite">` ou `"dia"`. Sem o atributo, o tema segue o sistema operacional. Para trocar em JS: `definirTema('dia')`.

Para ver tudo funcionando, sirva a pasta e abra `exemplos/index.html` (por exemplo, `npx serve alvorada` e depois `/exemplos/`). Abrir o arquivo direto não funciona, porque o módulo JS precisa de um servidor.

## Em frameworks

O CSS é puro e funciona em qualquer stack. Em React, Vue, Svelte e afins:
- Use as mesmas classes (`className` no React).
- Chame `observarBordas()` uma vez no layout raiz, ou `prepararBorda(el)` num ref e a função devolvida no cleanup.
- Monte a cena num efeito e chame `destroy()` no cleanup.

Exemplo em React:
```jsx
useEffect(() => { const parar = observarBordas(); return parar; }, []);
useEffect(() => {
  let cena; montarSingularidade(ref.current, { fallback }).then((c) => (cena = c));
  return () => cena?.destroy();
}, []);
```

## Regenerar os tokens

`css/tokens.css` é gerado a partir de `tokens/tokens.json`. Se mudar o JSON, peça ao Claude Code para regenerar o CSS seguindo o mesmo formato (variáveis em `:root` para Noite, overrides em `[data-theme="dia"]` e na media query `prefers-color-scheme: light`, e as classes `.alv-<estilo>`).
