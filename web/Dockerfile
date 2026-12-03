# syntax=docker/dockerfile:1

# ---------- Etapa 1: compilar React con Node ----------
FROM node:22-alpine AS build
WORKDIR /app

# package*.json antes que el código para aprovechar la caché de capas
COPY package*.json ./
RUN npm ci

COPY . .

# La URL de la API se incrusta en el bundle al compilar
ARG VITE_API_URL
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

# ---------- Etapa 2: servir los archivos estáticos con Nginx sin root ----------
# nginx-unprivileged corre como el usuario "nginx" (uid 101) y escucha en 8080
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY --chown=nginx:nginx nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build --chown=nginx:nginx /app/dist /usr/share/nginx/html

USER nginx

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
