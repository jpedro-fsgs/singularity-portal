# Singularidade (cena 3D)

A cena do site em three.js: uma singularidade carmesim com aura púrpura, sólidos desenhados só com arestas e vértices em órbita, anéis finos e poeira estelar. Ela substitui o hero.

```bash
npm install three@0.160.0
```

```html
<section class="alv-singularidade" id="cena" style="height: 70vh" aria-label="Cena 3D"></section>
```

```js
import { montarSingularidade } from './js/alvorada.js';
const cena = await montarSingularidade(document.getElementById('cena'), {
  fallback: { noite: '/assets/singularidade-escuro.svg', dia: '/assets/singularidade-claro.svg' },
});
// ao sair da página ou desmontar o componente:
cena.destroy();
```

- Por padrão o módulo faz `import('three')`. Se preferir, passe `{ THREE }` já importado.
- Sem WebGL ou sem three.js, aparece a imagem estática do tema atual.
- As cores vêm das variáveis CSS, e a cena se reconstrói quando o tema muda.
- Com `prefers-reduced-motion`, aparece um quadro parado.
- **Regras visuais:** tudo é wireframe (`EdgesGeometry` em `--acento` e `Points` nos vértices). Só um sólido tem vértices em `--sinal`. Nada de faces preenchidas, sombras, luzes ou bloom. A aura é um sprite.
- Não aplique a Borda no contêiner da cena: o canvas cobre os colchetes.
