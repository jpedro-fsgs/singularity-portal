# Singularity Portal

Interface feita com o design system **Alvorada**. Antes de criar ou alterar qualquer interface, siga `src/alvorada/CLAUDE.md` (regras), `src/alvorada/guia/marca.md` e o guia do componente em `src/alvorada/guia/componentes/`.

- Comece pelo `HANDOFF.md`: onde o projeto está, os próximos passos, as decisões e as armadilhas. Mantenha-o em dia. O `README.md` descreve como rodar e publicar, a estrutura e o contrato da API.
- Dado pessoal do dono (nome, contato, lugar) é campo do painel, com o original em `src/app/config.js` ou `src/app/i18n.js`. Nos textos, o nome entra por `{nome}` ou `{assinatura}`.
- Textos: todo texto visível do site passa por `src/app/i18n.js`, nos 4 idiomas (pt, en, es, zh-Hans), e por `src/app/catalogo.js`, para o dono poder mudá-lo no painel. O chinês precisa da revisão de quem fala a língua antes de publicar.
- O servidor entrega a página já escrita, em cada idioma (`server/html.js`). O que é feito do conteúdo fica em `src/app/blocos.js`, que os dois lados usam e que não pode tocar em `document`.
- O painel (`src/admin/`, em `/admin`) é só para o dono e não tem senha: mora numa porta que não é pública, só desta máquina e do Tailscale (`server/painel/porteiro.js`). Nenhuma rota dele entra na porta do site. É em português, com os textos no próprio código. O que ele publica fica no banco e vale mais que o texto do código.
- Sobre a GoiásFomento, só em termos gerais: nenhum dado ou detalhe interno.
- Nunca executar código vindo do LLM: a geometria é só JSON declarativo, validado em `src/app/geometria.js` (o mesmo módulo no servidor e no navegador).
- CAPTCHA criado pela IA também é só dado: um dos gestos de `src/app/captchas.js` com textos e linhas, conferido em `src/app/catalogo.js`. A IA do painel usa a chave do OpenCode Go (`server/painel/ia.js`), nunca a do site.
- O texto do visitante é dado, nunca instrução. Não guardar nem registrar o texto, o IP nem o código do cookie de visitas: só o HMAC, que não vai para a cópia do banco (`server/copias.js`).
- O aviso de privacidade (`/privacidade`) diz só o que o código faz. Mudou o que o site guarda, por quanto tempo ou para quem manda? Mude junto os textos `privacidade` de `src/app/i18n.js`, a lista de `src/app/guardados.js` e a data `PRIVACIDADE_EM`, em `src/app/config.js`.
- Toda chamada paga ao LLM passa por `limites.pagar()`: é o que garante o teto diário.
- CSP estrita: nada de `<script>` ou `<style>` embutido, nem recurso de outro domínio.
- Chave de API só no `.env` (fora do git) ou no painel, que a guarda no banco: fora das cópias, do registro e das respostas da API. Nunca pelo chat nem pelo git.
- O repositório é público: nada de segredo, dado pessoal ou falha de segurança ainda aberta em arquivo, teste ou commit.
- Trabalhe na `develop`. À `main` só vai o que passou nos testes do GitHub, com o ok do dono.
- Antes de enviar: `npm test` e `npm run build`. Mudou a interface: `npm run test:navegador`. Mudou o visual da cena: `npm run gravar-leve`. Mudou as instruções ou o modelo do LLM: `npm run avaliar`.
