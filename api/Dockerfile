# syntax=docker/dockerfile:1

# ---------- Etapa 1: dependencias de producción ----------
FROM node:22-alpine AS deps
WORKDIR /app

# package*.json antes que el código para aprovechar la caché de capas
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---------- Etapa 2: imagen final, solo lo necesario para ejecutar ----------
FROM node:22-alpine AS runtime
# Commit con el que se construyó la imagen (lo pasa cd.yml); sale en GET /health
ARG GIT_SHA=local
ENV NODE_ENV=production \
    GIT_SHA=${GIT_SHA}
WORKDIR /app

COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package*.json ./
COPY --chown=node:node src ./src

# Los logs van a stdout en JSON (pino): no hace falta carpeta de logs
USER node

EXPOSE 3000

CMD ["node", "src/server.js"]
