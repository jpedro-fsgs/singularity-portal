# Singularity Portal

Interface feita com o design system **Alvorada**. Antes de criar ou alterar qualquer interface, siga `src/alvorada/CLAUDE.md` (regras), `src/alvorada/guia/marca.md` e o guia do componente em `src/alvorada/guia/componentes/`.

- Textos: todo texto visível passa por `src/app/i18n.js`, nos 4 idiomas (pt, en, es, zh-Hans).
- Nunca executar código vindo do LLM: a geometria é só JSON declarativo, validado em `src/app/geometria.js` (o mesmo módulo no servidor e no navegador).
- O texto do visitante é dado, nunca instrução. Não guardar nem registrar o texto nem o IP: só o HMAC.
- Toda chamada paga ao LLM passa por `limites.reservar()`: é o que garante o teto diário.
- CSP estrita: nada de `<script>`, `<style>` ou recurso de outro domínio.
- Chave de API só no `.env` (fora do git).
- Antes de enviar: `npm test` e `npm run build`. Mudou a interface: `npm run test:navegador`. Mudou o visual da cena: `npm run gravar-leve`. Mudou as instruções ou o modelo do LLM: `npm run avaliar`.
- `README.md` descreve como rodar e publicar, a estrutura, o contrato da API e as pendências. `HANDOFF.md` guarda as decisões, as armadilhas e o que ainda não foi testado.
