#!/bin/bash
# Se ejecuta solo la primera vez que se crea el volumen veyra_data, después de 01-crear-usuarios.js.
# Si existe /seed/veyra_db.archive (mongodump de veyra_db de la PC3/PC4), lo restaura con el administrador.
set -e
if [ -f /seed/veyra_db.archive ]; then
  echo "[veyra] Restaurando veyra_db desde /seed/veyra_db.archive"
  mongorestore -u "$MONGO_ADMIN_USER" -p "$MONGO_ADMIN_PASSWORD" --authenticationDatabase admin \
    --archive=/seed/veyra_db.archive --nsInclude="${DB_NAME:-veyra_db}.*"
else
  echo "[veyra] No hay /seed/veyra_db.archive: ${DB_NAME:-veyra_db} inicia vacía"
fi
