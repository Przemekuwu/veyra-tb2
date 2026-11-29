// Crea los usuarios de MongoDB para la base veyra_db (se ejecuta una sola vez).
// Uso: docker exec veyra-mongo mongosh --quiet /scripts/crear-usuarios.js
// Con --auth activo y sin usuarios creados, MongoDB permite crear el primero desde
// el propio contenedor (localhost exception). Las claves se leen del archivo .env.
const env = process.env;
const admin = db.getSiblingDB("admin");

// 1. Administrador: si aún no existe, se crea (localhost exception) y luego se inicia sesión
let autenticado = false;
try { autenticado = admin.auth(env.MONGO_ADMIN_USER, env.MONGO_ADMIN_PASSWORD).ok === 1; } catch (e) {}
if (!autenticado) {
  admin.createUser({
    user: env.MONGO_ADMIN_USER,
    pwd: env.MONGO_ADMIN_PASSWORD,
    roles: [{ role: "root", db: "admin" }],
  });
  admin.auth(env.MONGO_ADMIN_USER, env.MONGO_ADMIN_PASSWORD);
  print("Usuario administrador creado: " + env.MONGO_ADMIN_USER);
} else {
  print("El usuario administrador ya existe: " + env.MONGO_ADMIN_USER);
}

// 2. Usuario de la API: solo lectura y escritura sobre veyra_db (mínimo privilegio)
const veyra = db.getSiblingDB(env.DB_NAME || "veyra_db");
if (veyra.getUser(env.MONGO_APP_USER) === null) {
  veyra.createUser({
    user: env.MONGO_APP_USER,
    pwd: env.MONGO_APP_PASSWORD,
    roles: [{ role: "readWrite", db: veyra.getName() }],
  });
  print("Usuario de la aplicación creado: " + env.MONGO_APP_USER);
} else {
  print("El usuario de la aplicación ya existe: " + env.MONGO_APP_USER);
}
