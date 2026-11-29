# Respaldo de la base de datos veyra_db

Coloca aquí el archivo `veyra_db.archive` generado desde el contenedor `veyra-mongo` de la PC3/PC4:

```bash
docker exec veyra-mongo mongodump --db veyra_db --archive=/tmp/veyra_db.archive
docker cp veyra-mongo:/tmp/veyra_db.archive ./veyra_db.archive
```

Al levantar `docker compose up -d` por primera vez (volumen `veyra_data` vacío), el script
`db/init/01-restaurar-veyra.sh` lo restaura automáticamente.
