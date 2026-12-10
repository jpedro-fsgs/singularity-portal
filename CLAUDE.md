# Singularity Portal

Interface feita com o design system **Alvorada**. Antes de criar ou alterar qualquer interface, siga `src/alvorada/CLAUDE.md` (regras), `src/alvorada/guia/marca.md` e o guia do componente em `src/alvorada/guia/componentes/`.

- Textos: todo texto visível passa por `src/app/i18n.js`, nos 4 idiomas (pt, en, es, zh-Hans).
- Nunca executar código vindo do LLM: a geometria é só JSON declarativo, validado em `src/app/geometria.js`.
- `README.md` descreve a estrutura, o contrato da API e as pendências.
