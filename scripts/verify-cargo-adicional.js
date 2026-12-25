const { MongoClient, ObjectId } = require("mongodb");

const MONGO_USER = process.env.MONGO_USER || "sidetec";
const MONGO_PASS = process.env.MONGO_PASS || "cbNNIJZ3m36OyNXo";
const MONGO_HOST = process.env.MONGO_HOST || "lavetonline.pls4ia5.mongodb.net";
const MONGO_DB = process.env.MONGO_DB || "lavetOnline";

const MONGO_URI = `mongodb+srv://${MONGO_USER}:${MONGO_PASS}@${MONGO_HOST}/${MONGO_DB}?retryWrites=true&w=majority`;

async function verificarCargosAdicionales() {
  const client = new MongoClient(MONGO_URI);
  
  try {
    await client.connect();
    
    const db = client.db(MONGO_DB);
    const collection = db.collection("cargoadicionals");
    
    const count = await collection.countDocuments();
    const datos = await collection.find({}).toArray();
    
    console.log("\n╔════════════════════════════════════════════════════════════════╗");
    console.log("║      ✅ VERIFICACIÓN DE CARGOS ADICIONALES EN BD              ║");
    console.log("╚════════════════════════════════════════════════════════════════╝\n");
    
    console.log(`📊 Total de registros: ${count}\n`);
    
    if (count > 0) {
      console.log("📋 CARGOS ADICIONALES DISPONIBLES:\n");
      
      datos.forEach((item, index) => {
        console.log(`${(index + 1).toString().padStart(2, " ")}. ${item.nombre}`);
        console.log(`    └─ ${item.descripcion}`);
        console.log(`    └─ Estado: ${item.estado}`);
        console.log(`    └─ ID: ${item._id}\n`);
      });
      
      console.log("═════════════════════════════════════════════════════════════════");
      console.log(`✅ Total confirmado en BD: ${count} registros`);
      console.log("═════════════════════════════════════════════════════════════════\n");
    } else {
      console.log("⚠️  No hay registros de cargos adicionales en la BD\n");
    }
    
  } catch (error) {
    console.error("❌ Error:", error.message);
  } finally {
    await client.close();
  }
}

verificarCargosAdicionales();
