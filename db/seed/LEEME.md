# Respaldo de la base de datos veyra_db

Coloca aquí el archivo `veyra_db.archive` generado desde el contenedor `veyra-mongo` de la PC4
(carpeta pc4-api, con `docker compose up -d`):

```bash
docker exec veyra-mongo sh -c 'mongodump -u "$MONGO_ADMIN_USER" -p "$MONGO_ADMIN_PASSWORD" --authenticationDatabase admin --db veyra_db --archive=/tmp/veyra_db.archive'
docker cp veyra-mongo:/tmp/veyra_db.archive ./veyra_db.archive
```

Al levantar `docker compose up -d` por primera vez (volumen `veyra_data` vacío), MongoDB ejecuta
`db/init/01-crear-usuarios.js` (usuarios veyra_admin y veyra_app) y `db/init/02-restaurar-veyra.sh`
(restaura este respaldo). El archivo `.archive` no se sube a GitHub.
