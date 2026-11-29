#!/bin/bash
# Se ejecuta solo la primera vez que se crea el volumen veyra_data.
# Si existe /seed/veyra_db.archive (mongodump de la base veyra_db de la PC3/PC4), lo restaura.
set -e
if [ -f /seed/veyra_db.archive ]; then
  echo "[veyra] Restaurando veyra_db desde /seed/veyra_db.archive"
  mongorestore --archive=/seed/veyra_db.archive --nsInclude='veyra_db.*'
else
  echo "[veyra] No hay /seed/veyra_db.archive: veyra_db inicia vacía"
fi
