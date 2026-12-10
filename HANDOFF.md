# HANDOFF — Singularity Portal

Estado em 10/12/2026. Branch `claude/funny-maxwell-l24ugl` (sem pull request aberto).

## Em uma frase

O front-end das três telas está pronto e funcionando contra um **backend simulado** no navegador. O backend real ainda não existe.

## Como rodar

```bash
npm install
```

```bash
npm run dev
```

- `?lang=pt|en|es|zh` força o idioma.
- O resultado do teste de hardware fica em `localStorage['sp:capacidade']`. Para forçar a versão completa sem passar pelo teste:
  `localStorage.setItem('sp:capacidade', JSON.stringify({ versao: 1, modo: 'completa', motivo: 'forcado' }))`
- Para recomeçar do zero: limpe o `localStorage` (`sp:universo`, `sp:cache`, `sp:criacoes`, `sp:tema`) e o cookie `sp_objeto`.
- Em dev, `window.__cena` expõe a cena (`__cena._debug` tem `scene`, `camera` e `renderer`).

## Fontes da verdade

| O quê | Onde |
|---|---|
| Conceito e decisões do produto | nota "Site de portfólio" (Obsidian), seção **Decisões** |
| Textos e traduções | nota "Singularity Portal - textos" → `src/app/i18n.js` |
| Regras visuais | `src/alvorada/CLAUDE.md`, `src/alvorada/guia/` |
| Estrutura, contrato da API e pendências | `README.md` |

## O que está feito

- **1ª tela:** cena three.js (singularidade + 5 sólidos do Alvorada + poeira), saudação com glitch multilíngue e status "em órbita · objeto" quando há sessão.
- **2ª tela:** "Que haja…" com validação, dismiss e propaganda para todos os casos da nota: pós-criação A/B, cache, meta, gibberish, obsceno, dismiss, limite por IP, teto diário e versão leve.
- **CAPTCHA:** as 10 perguntas, todas interativas (grades, checkbox, múltipla escolha, slider, texto livre, alavanca), mais a animação de espera. Cache hit pula o CAPTCHA.
- **Objeto:** o JSON é validado (`geometria.js`) e vira uma geometria de linhas mesclada. Ele surge com animação, entra em órbita e a câmera viaja até ele e o acompanha. Só o objeto da sessão fica em `--sinal`.
- **Sessão:** cookie de 7 dias. A cada 60 s o site sincroniza o universo; se o objeto da sessão sumiu, volta para a visão aberta e o campo reaparece.
- **3ª tela:** vidro fosco que entra com o scroll, cards de projetos, sobre, stack e contato.
- **Desempenho:** porteiro → `detect-gpu` (benchmarks servidos pelo próprio site) → medição durante a intro → monitoramento em degraus → versão leve, com o botão "carregar mesmo assim".
- **i18n** completo em pt, en, es e zh-Hans. **Temas** Noite e Dia, com o botão na barra.

## Testado (Chromium headless, sem GPU)

PC 1280×800 e 1000×900, Pixel 7, temas Noite e Dia, pt, en, es e zh. Criação de ponta a ponta, as 10 perguntas do CAPTCHA, recarga com sessão, versão leve (via `prefers-reduced-motion`) e gibberish. Nenhum erro no console. `npm run build` passa.

**Não testado:** GPU real, Safari e Firefox, leitor de tela, desempenho real (o ambiente usa SwiftShader).

## Armadilhas conhecidas

- **A Borda define `position: relative`.** Ela sobrescreve o `position: fixed` do `<dialog>` modal e fazia a página rolar para o topo ao abrir o CAPTCHA. Isso já está corrigido em `.captcha` (`estilo.css`). Vale para qualquer novo overlay com `alv-borda`.
- **As classes do Alvorada definem `display`** e vencem o atributo `hidden`. Por isso existe `[hidden] { display: none !important; }` em `estilo.css`.
- **A faixa escura de 40 px no topo** que aparece em screenshots headless é um artefato do compositor do SwiftShader: o buffer WebGL tem conteúdo ali. Não é bug da página.
- **O pacote de fontes chama a Geist de `"Geist Sans"`.** Adicionei esse nome em `--font-sans`, em `tokens.json` e `tokens.css`. Foi a única mudança no Alvorada.
- **O focus dentro do diálogo** usa `preventScroll: true`. Manter assim.

## Próximos passos (por prioridade)

1. **Backend real**, seguindo o contrato do `README.md`: OpenAI mini para normalizar e gerar o JSON, `text-embedding-3-small` para dedup, validação do mesmo esquema de `geometria.js`, 3 criações/IP/hora, teto de US$ 2/dia, até 100 objetos e 7 dias de vida. Depois é só definir `VITE_API_URL`. `src/app/simulado.js` serve de referência de comportamento.
2. **Conteúdo:** e-mail, LinkedIn e links dos projetos em `src/app/config.js`. Confirmar o texto do NexoLab, que hoje é genérico.
3. **Revisão do chinês**, incluindo as chaves "extra" de `i18n.js`.
4. **Calibrar os limiares** (`LIMIARES` em `capacidade.js`) em aparelhos reais. Para refazer o teste depois de mudar algo, incremente `VERSAO`.
5. **Vídeo em loop** para a versão leve (hoje é o SVG estático) e og:image em PNG.
6. Ajustes menores:
   - no celular, o objeto seguido pode ficar sobre a saudação (enquadramento em `atualizarCamera`, `cena.js`);
   - o caminho `~/verificacao/zumbi-filosofico` do CAPTCHA fica em português em todos os idiomas (escolha de voz, revisar);
   - não há testes automatizados (os scripts Playwright usados ficaram fora do repositório).
