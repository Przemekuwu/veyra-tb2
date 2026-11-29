#!/bin/bash
# Crea el archivo .env de Docker Compose con claves aleatorias (solo si aún no existe).
set -e
cd "$(dirname "$0")/.."
if [ -f .env ]; then
  echo ".env ya existe: no se modifica"
  exit 0
fi
clave() { openssl rand -hex 16; }
sed -e "s/^MONGO_ADMIN_PASSWORD=.*/MONGO_ADMIN_PASSWORD=$(clave)/" \
    -e "s/^MONGO_APP_PASSWORD=.*/MONGO_APP_PASSWORD=$(clave)/" \
    veyra.env.example > .env
chmod 600 .env
echo ".env creado con claves aleatorias (usuarios veyra_admin y veyra_app)"
