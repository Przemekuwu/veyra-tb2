# Veyra - Capa de Presentación (TB2)
# Etapa 1: compila la SPA (React + TypeScript + Vite) con Bun.
FROM oven/bun:1 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
# La SPA llama a /api en su mismo origen; Nginx reenvía esas rutas a la API REST (PC4).
ENV VITE_API_BASE_URL=/api
RUN bun run build

# Etapa 2: servidor web Nginx sobre Alpine Linux (solo archivos estáticos + proxy).
FROM nginx:stable-alpine
RUN apk upgrade --no-cache
# La imagen oficial procesa /etc/nginx/templates/*.template con envsubst al iniciar.
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz || exit 1
