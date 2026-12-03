// Rutas de la API REST de Veyra sobre la base de datos MongoDB veyra_db
// CRUD completo (INSERT, SELECT, UPDATE, DELETE) de: paquetes, usuarios, hoteles, reservas y reseñas
import express from "express";
import crypto from "crypto";
import { ObjectId, Decimal128 } from "mongodb";

const oid = (id) => (ObjectId.isValid(id) && String(new ObjectId(id)) === String(id) ? new ObjectId(id) : null);
const dec = (n) => Decimal128.fromString(String(n));
const hash = (pwd) => {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${crypto.scryptSync(String(pwd), salt, 32).toString("hex")}`;
};
const SIN_PASSWORD = { projection: { password: 0 } };
// Comprueba una contraseña contra el formato "sal:hash" que genera hash() (scrypt de 32 bytes).
// timingSafeEqual compara en tiempo constante para no filtrar información por el tiempo de respuesta.
const verificar = (pwd, guardado) => {
  const [salt, hex] = String(guardado ?? "").split(":");
  if (!salt || !hex || hex.length !== 64) return false;
  const esperado = Buffer.from(hex, "hex");
  return crypto.timingSafeEqual(crypto.scryptSync(String(pwd), salt, 32), esperado);
};

// ----- Conversión de tipos para cumplir los validadores $jsonSchema de la PC3 -----
function aPaquete(b) {
  const d = {};
  if (b.id_categoria) d.id_categoria = new ObjectId(b.id_categoria);
  if (b.id_hotel) d.id_hotel = new ObjectId(b.id_hotel);
  if (b.titulo !== undefined) d.titulo = String(b.titulo);
  if (b.descripcion !== undefined) d.descripcion = b.descripcion;
  if (b.precio !== undefined) d.precio = dec(b.precio);
  if (b.stock_cupos !== undefined) d.stock_cupos = parseInt(b.stock_cupos, 10);
  if (b.fecha_inicio) d.fecha_inicio = new Date(b.fecha_inicio);
  if (b.fecha_fin) d.fecha_fin = new Date(b.fecha_fin);
  if (Array.isArray(b.itinerarios)) {
    d.itinerarios = b.itinerarios.map((i) => ({
      dia_numero: parseInt(i.dia_numero, 10),
      titulo_actividad: String(i.titulo_actividad),
      descripcion_actividad: i.descripcion_actividad ?? null,
    }));
  }
  return d;
}

function aUsuario(b) {
  const d = {};
  if (b.id_rol) d.id_rol = new ObjectId(b.id_rol);
  if (b.nombre !== undefined) d.nombre = String(b.nombre);
  if (b.email !== undefined) d.email = String(b.email);
  if (b.password !== undefined) d.password = hash(b.password);
  if (b.telefono !== undefined) d.telefono = b.telefono ?? null;
  return d;
}

function aHotel(b) {
  const d = {};
  if (b.nombre !== undefined) d.nombre = String(b.nombre);
  if (b.ubicacion !== undefined) d.ubicacion = String(b.ubicacion);
  if (b.capacidad_disponible !== undefined) d.capacidad_disponible = parseInt(b.capacidad_disponible, 10);
  return d;
}

function aReserva(b) {
  const d = {};
  if (b.id_usuario) d.id_usuario = new ObjectId(b.id_usuario);
  if (b.estado_reserva !== undefined) d.estado_reserva = String(b.estado_reserva);
  if (Array.isArray(b.items)) {
    d.detalles = b.items.map((i) => ({
      id_paquete: new ObjectId(i.id_paquete),
      cantidad_pasajeros: parseInt(i.cantidad_pasajeros, 10),
      subtotal: dec(i.subtotal),
    }));
    d.total_pagar = dec(b.items.reduce((s, i) => s + Number(i.subtotal), 0).toFixed(2));
  }
  if (Array.isArray(b.pagos)) {
    d.pagos = b.pagos.map((p) => ({
      monto: dec(p.monto),
      metodo_pago: String(p.metodo_pago),
      estado_pago: String(p.estado_pago),
      fecha_transaccion: new Date(),
    }));
  }
  return d;
}

function aResena(b) {
  const d = {};
  if (b.id_usuario) d.id_usuario = new ObjectId(b.id_usuario);
  if (b.id_paquete) d.id_paquete = new ObjectId(b.id_paquete);
  if (b.calificacion !== undefined) d.calificacion = parseInt(b.calificacion, 10);
  if (b.comentario !== undefined) d.comentario = b.comentario ?? null;
  return d;
}

export default (db) => {
  const router = express.Router();
  const paquetes = db.collection("paquetes_turisticos");
  const usuarios = db.collection("usuarios");
  const hoteles = db.collection("hoteles");
  const reservas = db.collection("reservas");
  const resenas = db.collection("resenas");
  // TB2: reacciones de los usuarios a las reseñas (una por usuario y reseña).
  const reacciones = db.collection("reacciones");
  const TIPOS_REACCION = ["me_gusta", "me_encanta", "me_divierte", "me_asombra"];
  // TB2: respuestas (comentarios) a las reseñas; no llevan calificación.
  const respuestas = db.collection("respuestas");

  // Rutas comunes de UPDATE y DELETE por id para cada colección
  const actualizar = (col, convertir, nombre, opciones = {}) => async (req, res) => {
    const id = oid(req.params.id);
    if (!id) return res.status(400).json({ error: "id inválido" });
    try {
      const doc = await col.findOneAndUpdate({ _id: id }, { $set: convertir(req.body) }, { returnDocument: "after", ...opciones });
      const clave = nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      doc ? res.json({ mensaje: `${nombre} actualizado con éxito`, [clave]: doc }) : res.status(404).json({ error: "No encontrado" });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  };
  const eliminar = (col, nombre) => async (req, res) => {
    const id = oid(req.params.id);
    if (!id) return res.status(400).json({ error: "id inválido" });
    const r = await col.deleteOne({ _id: id });
    r.deletedCount ? res.json({ mensaje: `${nombre} eliminado con éxito`, id }) : res.status(404).json({ error: "No encontrado" });
  };
  const buscarPorId = (col, opciones = {}) => async (req, res) => {
    const id = oid(req.params.id);
    if (!id) return res.status(400).json({ error: "id inválido" });
    const doc = await col.findOne({ _id: id }, opciones);
    doc ? res.json(doc) : res.status(404).json({ error: "No encontrado" });
  };

  // ===== Catálogos de apoyo =====
  router.get("/roles", async (req, res) => res.json(await db.collection("roles").find().toArray()));
  router.get("/categorias", async (req, res) => res.json(await db.collection("categorias_paquete").find().toArray()));

  // ===== 1. PAQUETES TURÍSTICOS (CRUD) =====
  // SELECT: combina paquetes con su categoría y hotel mediante $lookup
  router.get("/paquetes", async (req, res) => {
    try {
      const rows = await paquetes
        .aggregate([
          { $lookup: { from: "categorias_paquete", localField: "id_categoria", foreignField: "_id", as: "c" } },
          { $lookup: { from: "hoteles", localField: "id_hotel", foreignField: "_id", as: "h" } },
          {
            $project: {
              titulo: 1, descripcion: 1, precio: 1, stock_cupos: 1, fecha_inicio: 1, fecha_fin: 1,
              nombre_categoria: { $first: "$c.nombre_categoria" },
              nombre_hotel: { $first: "$h.nombre" },
              ubicacion: { $first: "$h.ubicacion" },
            },
          },
          { $sort: { _id: -1 } },
        ])
        .toArray();
      res.json(rows);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
  router.get("/paquetes/:id", buscarPorId(paquetes));
  // Itinerarios embebidos en el documento del paquete
  router.get("/paquetes/:id/itinerarios", async (req, res) => {
    const id = oid(req.params.id);
    if (!id) return res.status(400).json({ error: "id inválido" });
    const doc = await paquetes.findOne({ _id: id }, { projection: { itinerarios: 1 } });
    doc
      ? res.json([...(doc.itinerarios || [])].sort((a, b) => a.dia_numero - b.dia_numero))
      : res.status(404).json({ error: "No encontrado" });
  });
  router.post("/paquetes", async (req, res) => {
    try {
      const r = await paquetes.insertOne(aPaquete(req.body));
      res.status(201).json({ mensaje: "Paquete creado con éxito", paquete: await paquetes.findOne({ _id: r.insertedId }) });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });
  router.put("/paquetes/:id", actualizar(paquetes, aPaquete, "Paquete"));
  router.delete("/paquetes/:id", eliminar(paquetes, "Paquete"));

  // ===== 2. USUARIOS (CRUD) — la contraseña se guarda cifrada y nunca se devuelve =====
  router.post("/usuarios", async (req, res) => {
    try {
      const r = await usuarios.insertOne({ ...aUsuario(req.body), telefono: req.body.telefono ?? null, fecha_registro: new Date() });
      res.status(201).json({ mensaje: "Usuario registrado con éxito", usuario: await usuarios.findOne({ _id: r.insertedId }, SIN_PASSWORD) });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });
  // TB2: inicio de sesión. Busca el usuario por email y verifica la contraseña cifrada.
  // Responde el usuario sin la contraseña; el mismo mensaje para email o contraseña incorrectos.
  router.post("/auth/login", async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!email || !password) return res.status(400).json({ error: "Escribe tu correo y contraseña." });
    try {
      const usuario = await usuarios.findOne({ email });
      if (!usuario || !verificar(password, usuario.password)) return res.status(401).json({ error: "Correo o contraseña incorrectos." });
      const { password: _omitida, ...sinPassword } = usuario;
      res.json({ mensaje: "Inicio de sesión correcto", usuario: sinPassword });
    } catch (error) {
      res.status(500).json({ error: "No se pudo iniciar sesión." });
    }
  });
  router.get("/usuarios", async (req, res) => res.json(await usuarios.find({}, SIN_PASSWORD).sort({ _id: -1 }).toArray()));
  router.get("/usuarios/:id", buscarPorId(usuarios, SIN_PASSWORD));
  router.put("/usuarios/:id", actualizar(usuarios, aUsuario, "Usuario", SIN_PASSWORD));
  router.delete("/usuarios/:id", eliminar(usuarios, "Usuario"));

  // ===== 3. HOTELES (CRUD) =====
  router.post("/hoteles", async (req, res) => {
    try {
      const r = await hoteles.insertOne(aHotel(req.body));
      res.status(201).json({ mensaje: "Hotel creado con éxito", hotel: await hoteles.findOne({ _id: r.insertedId }) });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });
  router.get("/hoteles", async (req, res) => res.json(await hoteles.find().sort({ _id: -1 }).toArray()));
  router.get("/hoteles/:id", buscarPorId(hoteles));
  router.put("/hoteles/:id", actualizar(hoteles, aHotel, "Hotel"));
  router.delete("/hoteles/:id", eliminar(hoteles, "Hotel"));

  // ===== 4. RESERVAS (CRUD) — detalles y pagos embebidos en un solo documento =====
  router.post("/reservas", async (req, res) => {
    try {
      const doc = { estado_reserva: "PENDIENTE", detalles: [], pagos: [], total_pagar: dec(0), ...aReserva(req.body), fecha_reserva: new Date() };
      const r = await reservas.insertOne(doc);
      res.status(201).json({ mensaje: "Reserva creada con éxito", reserva: await reservas.findOne({ _id: r.insertedId }) });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });
  // SELECT con el nombre del cliente mediante $lookup
  const conCliente = (filtro) => [
    { $match: filtro },
    { $lookup: { from: "usuarios", localField: "id_usuario", foreignField: "_id", as: "u" } },
    { $addFields: { nombre_usuario: { $first: "$u.nombre" } } },
    { $project: { u: 0 } },
    { $sort: { _id: -1 } },
  ];
  router.get("/reservas", async (req, res) => res.json(await reservas.aggregate(conCliente({})).toArray()));
  router.get("/reservas/:id", async (req, res) => {
    const id = oid(req.params.id);
    if (!id) return res.status(400).json({ error: "id inválido" });
    const rows = await reservas.aggregate(conCliente({ _id: id })).toArray();
    rows.length ? res.json(rows[0]) : res.status(404).json({ error: "No encontrado" });
  });
  router.put("/reservas/:id", actualizar(reservas, aReserva, "Reserva"));
  router.delete("/reservas/:id", eliminar(reservas, "Reserva"));

  // ===== 5. RESEÑAS (CRUD) — calificación de 1 a 5 sobre un paquete =====
  router.post("/resenas", async (req, res) => {
    try {
      const r = await resenas.insertOne({ comentario: null, ...aResena(req.body), fecha_creacion: new Date() });
      res.status(201).json({ mensaje: "Reseña publicada con éxito", resena: await resenas.findOne({ _id: r.insertedId }) });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });
  // SELECT con el nombre del usuario y el título del paquete mediante $lookup
  const resenasDetalle = (filtro) => [
    { $match: filtro },
    { $lookup: { from: "usuarios", localField: "id_usuario", foreignField: "_id", as: "u" } },
    { $lookup: { from: "paquetes_turisticos", localField: "id_paquete", foreignField: "_id", as: "p" } },
    { $lookup: { from: "reacciones", localField: "_id", foreignField: "id_resena", as: "r" } },
    { $lookup: { from: "respuestas", localField: "_id", foreignField: "id_resena", as: "rs" } },
    { $lookup: { from: "usuarios", localField: "rs.id_usuario", foreignField: "_id", as: "ru" } },
    {
      $addFields: {
        nombre_usuario: { $first: "$u.nombre" }, titulo_paquete: { $first: "$p.titulo" },
        reacciones: { $map: { input: "$r", as: "x", in: { tipo: "$$x.tipo", id_usuario: "$$x.id_usuario" } } },
        // Cada respuesta con el nombre de su autor, de la más antigua a la más reciente.
        respuestas: {
          $sortArray: {
            input: {
              $map: {
                input: "$rs", as: "x",
                in: {
                  _id: "$$x._id", id_usuario: "$$x.id_usuario", texto: "$$x.texto", fecha: "$$x.fecha",
                  nombre_usuario: { $first: { $map: { input: { $filter: { input: "$ru", as: "y", cond: { $eq: ["$$y._id", "$$x.id_usuario"] } } }, as: "z", in: "$$z.nombre" } } },
                },
              },
            },
            sortBy: { fecha: 1 },
          },
        },
      },
    },
    { $project: { u: 0, p: 0, r: 0, rs: 0, ru: 0 } },
    { $sort: { _id: -1 } },
  ];
  router.get("/resenas", async (req, res) => res.json(await resenas.aggregate(resenasDetalle({})).toArray()));
  router.get("/resenas/:id", async (req, res) => {
    const id = oid(req.params.id);
    if (!id) return res.status(400).json({ error: "id inválido" });
    const rows = await resenas.aggregate(resenasDetalle({ _id: id })).toArray();
    rows.length ? res.json(rows[0]) : res.status(404).json({ error: "No encontrado" });
  });
  router.put("/resenas/:id", actualizar(resenas, aResena, "Reseña"));
  // Al eliminar una reseña también se eliminan sus reacciones.
  router.delete("/resenas/:id", async (req, res) => {
    const id = oid(req.params.id);
    if (id) await Promise.all([reacciones.deleteMany({ id_resena: id }), respuestas.deleteMany({ id_resena: id })]);
    return eliminar(resenas, "Reseña")(req, res);
  });
  // TB2: responder a una reseña. Texto obligatorio de hasta 1000 caracteres.
  const textoRespuesta = (valor) => (typeof valor === "string" ? valor.trim() : "");
  router.post("/resenas/:id/respuestas", async (req, res) => {
    const id = oid(req.params.id);
    const usuario = oid(req.body?.id_usuario);
    const texto = textoRespuesta(req.body?.texto);
    if (!id || !usuario) return res.status(400).json({ error: "id inválido" });
    if (!texto || texto.length > 1000) return res.status(400).json({ error: "Escribe una respuesta de 1 a 1000 caracteres." });
    try {
      if (!(await resenas.findOne({ _id: id }, { projection: { _id: 1 } }))) return res.status(404).json({ error: "Reseña no encontrada" });
      const autor = await usuarios.findOne({ _id: usuario }, { projection: { nombre: 1 } });
      if (!autor) return res.status(404).json({ error: "Usuario no encontrado" });
      const doc = { id_resena: id, id_usuario: usuario, texto, fecha: new Date() };
      const r = await respuestas.insertOne(doc);
      res.status(201).json({ mensaje: "Respuesta publicada con éxito", respuesta: { _id: r.insertedId, ...doc, nombre_usuario: autor.nombre } });
    } catch (error) {
      res.status(500).json({ error: "No se pudo publicar la respuesta." });
    }
  });
  router.put("/respuestas/:id", async (req, res) => {
    const id = oid(req.params.id);
    const texto = textoRespuesta(req.body?.texto);
    if (!id) return res.status(400).json({ error: "id inválido" });
    if (!texto || texto.length > 1000) return res.status(400).json({ error: "Escribe una respuesta de 1 a 1000 caracteres." });
    const doc = await respuestas.findOneAndUpdate({ _id: id }, { $set: { texto } }, { returnDocument: "after" });
    doc ? res.json({ mensaje: "Respuesta actualizada con éxito", respuesta: doc }) : res.status(404).json({ error: "No encontrado" });
  });
  router.delete("/respuestas/:id", eliminar(respuestas, "Respuesta"));

  // TB2: reaccionar a una reseña. La misma reacción otra vez la quita; otra distinta la reemplaza.
  // Responde la lista actualizada de reacciones de esa reseña.
  router.post("/resenas/:id/reacciones", async (req, res) => {
    const id = oid(req.params.id);
    const usuario = oid(req.body?.id_usuario);
    const tipo = req.body?.tipo;
    if (!id || !usuario) return res.status(400).json({ error: "id inválido" });
    if (!TIPOS_REACCION.includes(tipo)) return res.status(400).json({ error: "Tipo de reacción no válido" });
    try {
      if (!(await resenas.findOne({ _id: id }, { projection: { _id: 1 } }))) return res.status(404).json({ error: "Reseña no encontrada" });
      if (!(await usuarios.findOne({ _id: usuario }, { projection: { _id: 1 } }))) return res.status(404).json({ error: "Usuario no encontrado" });
      const filtro = { id_resena: id, id_usuario: usuario };
      const actual = await reacciones.findOne(filtro);
      const quitar = actual?.tipo === tipo;
      if (quitar) await reacciones.deleteOne(filtro);
      else await reacciones.updateOne(filtro, { $set: { tipo, fecha: new Date() } }, { upsert: true });
      const lista = await reacciones.find({ id_resena: id }, { projection: { _id: 0, tipo: 1, id_usuario: 1 } }).toArray();
      res.json({ mensaje: quitar ? "Reacción quitada" : "Reacción guardada", reacciones: lista });
    } catch (error) {
      res.status(500).json({ error: "No se pudo guardar la reacción." });
    }
  });

  return router;
};
