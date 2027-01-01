# ── site: Vite monta dist/ ──
FROM node:26-slim AS site
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html privacidade.html admin.html vite.config.js ./
COPY public ./public
COPY scripts ./scripts
COPY src ./src
COPY server/painel/porteiro.js ./server/painel/
# Endereço público, para as prévias de link (ex.: https://exemplo.com)
ARG URL_DO_SITE=
ENV URL_DO_SITE=$URL_DO_SITE
RUN npm run build

# ── servidor: API e site numa porta, painel em outra, só com as dependências de produção ──
FROM node:26-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force && mkdir dados && chown node:node dados
COPY server ./server
# os módulos que o servidor divide com o site
COPY src/app/geometria.js src/app/i18n.js src/app/config.js src/app/conteudo.js src/app/catalogo.js src/app/captchas.js src/app/blocos.js src/app/guardados.js ./src/app/
COPY --from=site /app/dist ./dist
USER node
VOLUME /app/dados
EXPOSE 3000 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORTA || 3000}/api/saude`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]
