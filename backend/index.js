// Veyra API REST - Capa de Aplicación en contenedor Docker (PC4)
// Servidor Express de la Capa de Aplicación de Veyra (index.js + routes/veyra.js) conectado a MongoDB
import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { MongoClient } from "mongodb";
import veyraRoutes from "./routes/veyra.js";

const app = express();
const port = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "200kb" }));

// Los Decimal128 de MongoDB se devuelven como números en el JSON
app.set("json replacer", (k, v) =>
  v && typeof v === "object" && "$numberDecimal" in v ? Number(v.$numberDecimal) : v
);

// Pool de conexiones hacia el contenedor veyra-mongo
const client = new MongoClient(process.env.MONGO_URI, { maxPoolSize: 20 });

client
  .connect()
  .then(() => {
    const db = client.db(process.env.DB_NAME || "veyra_db");
    console.log(`Conectado a MongoDB (${db.databaseName})`);

    app.get("/api", async (req, res) => {
      try {
        await db.command({ ping: 1 });
        res.json({ message: "Conexión exitosa desde Veyra API con MongoDB", contenedor: process.env.HOSTNAME, time: new Date() });
      } catch (err) {
        res.status(500).send("Error de conexión a la base de datos");
      }
    });

    app.use("/api", veyraRoutes(db));
    app.listen(port, "0.0.0.0", () => console.log(`Veyra API corriendo en puerto ${port}`));
  })
  .catch((err) => {
    console.error("Error de conexión a MongoDB:", err.message);
    process.exit(1);
  });
