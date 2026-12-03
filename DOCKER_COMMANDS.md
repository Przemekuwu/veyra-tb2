# Veyra — guía de Docker

Veyra usa tres contenedores: React compilado servido por Nginx, la API de Express y MongoDB. Para editar React desde Docker, puedes levantar un cuarto contenedor con Vite. Ambos frontends usan la misma API.

## Levantar las tres capas

Desde la raíz del repositorio, para una instalación nueva:

```bash
bash scripts/crear-env.sh
docker compose up -d --build
docker compose ps
curl -fsS http://localhost:8080/healthz
curl -fsS http://localhost:8080/api
```

Si necesitas datos de catálogo para la primera ejecución, coloca un respaldo autorizado en `db/seed/veyra_db.archive` antes de inicializar el volumen. Sigue [las instrucciones de restauración](db/seed/LEEME.md). El repositorio no incluye la base local ni cuentas de demostración.

| Servicio de Compose | Contenedor | Acceso desde el equipo |
|---|---|---|
| `frontend` | `veyra-frontend` | `http://localhost:8080` |
| `backend` | `veyra-backend` | `http://localhost:3000/api` |
| `mongo` | `veyra-mongo` | `127.0.0.1:27017` |

Si los contenedores ya existen y se crearon por separado, usa `docker start veyra-mongo`, luego `docker start veyra-backend` y por último `docker start veyra-frontend`. Espera a que MongoDB y la API respondan antes de levantar la capa siguiente. `docker compose up` requiere que los nombres estén disponibles o que pertenezcan al proyecto de Compose actual. En una instalación manual, consulta el puerto de la API con `docker port veyra-backend 3000/tcp`.

## Comandos básicos

| Comando | Qué permite hacer |
|---|---|
| `docker ps -a` | Ver puertos, estado y nombres, incluidos contenedores detenidos. |
| `docker start NOMBRE` / `docker stop NOMBRE` | Arrancar o parar un contenedor existente. |
| `docker restart NOMBRE` | Reiniciar un contenedor existente. |
| `docker logs --tail 50 NOMBRE` | Revisar las últimas 50 líneas de logs. |
| `docker logs -f NOMBRE` | Seguir los logs; sal con `Ctrl+C`. |
| `docker images` | Listar las imágenes locales. |
| `docker network ls` / `docker volume ls` | Listar redes o volúmenes. |
| `docker compose stop` | Parar el entorno administrado por Compose. |
| `docker compose down` | Quitar los contenedores y la red de Compose, conservando el volumen con nombre. |

## Control y cambios por contenedor

### Frontend compilado — Nginx

| Comando | Qué permite hacer |
|---|---|
| `docker exec -it veyra-frontend sh` | Entrar al frontend que sirve la app en `:8080`. |
| `ls /usr/share/nginx/html` | Dentro del contenedor, ver los archivos compilados. |
| `cat /etc/nginx/conf.d/default.conf` | Dentro del contenedor, revisar el proxy de Nginx. |
| `docker compose up -d --build --no-deps frontend` | En un entorno Compose con la API activa, reconstruir y actualizar Nginx después de editar React. |

### Backend — Express

| Comando | Qué permite hacer |
|---|---|
| `docker exec -it veyra-backend sh` | Entrar al contenedor de la API. |
| `cat /app/routes/veyra.js` | Dentro del contenedor, revisar la copia de las rutas REST. |
| `docker compose up -d --build --no-deps backend` | En Compose con MongoDB activo, aplicar los cambios hechos en `backend/`. |
| `docker restart veyra-frontend` | Volver a resolver el backend en Nginx si se recreó su contenedor. |

### Base de datos — MongoDB

| Comando | Qué permite hacer |
|---|---|
| `docker exec veyra-mongo mongosh --quiet --eval 'db.adminCommand({ping:1}).ok'` | Comprobar que MongoDB responde con `1`. |
| `docker exec -it veyra-mongo sh` | Entrar a la terminal de MongoDB. |
| `mongosh --quiet "$DB_NAME" -u "$MONGO_APP_USER" -p "$MONGO_APP_PASSWORD" --authenticationDatabase "$DB_NAME"` | Dentro del contenedor, abrir la consola de la base. |
| `show collections` | Dentro de `mongosh`, listar las colecciones. |
| `db.resenas.countDocuments({})` | Dentro de `mongosh`, contar las reseñas. |

Los datos persisten en el volumen montado en `/data/db`. Usa `docker compose down` sin `-v` si quieres conservarlo.

### Frontend editable — Vite

Con los otros servicios activos, construye la imagen y averigua la red del backend:

```bash
docker build -f Dockerfile.dev -t veyra-frontend-dev .
docker inspect --format '{{range $name, $_ := .NetworkSettings.Networks}}{{println $name}}{{end}}' veyra-backend
```

En el siguiente comando, sustituye `veyra-net` por la red compartida que corresponda. Con Compose suele llamarse `veyra-tb2_veyra-net`.

```bash
docker run -d --name veyra-frontend-dev \
  --network veyra-net -p 127.0.0.1:5173:5173 \
  -v "$(pwd):/app" -v /app/node_modules \
  -e API_UPSTREAM=http://veyra-backend:3000 veyra-frontend-dev
```

| Comando | Qué permite hacer |
|---|---|
| `docker exec -it veyra-frontend-dev bash` | Entrar al entorno de desarrollo. |
| `vim /app/src/components/AdminCrud.tsx` | Dentro del contenedor, editar el panel; Vite recarga en `http://127.0.0.1:5173`. |
| `bun test` / `bun run typecheck` | Dentro de `/app`, ejecutar las pruebas y verificar los tipos. |
| `curl -fsS http://127.0.0.1:5173/api` | Verificar que el proxy de Vite se conecta a la API. |

`/app` es un montaje del repositorio: los cambios que guardes ahí aparecen también en el equipo. Para volver a usar el mismo contenedor después de detenerlo, ejecuta `docker start veyra-frontend-dev`.
