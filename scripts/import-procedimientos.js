const { MongoClient, ObjectId } = require('mongodb');
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

const empresaId = '69dda91034ad6e002d043b60';
const usuarioId = '62df12732843bc4f9ca6e345';

async function importarProcedimientos() {
  const mongoString = `mongodb+srv://${process.env.MONGO_USER}:${process.env.MONGO_PASS}@${process.env.MONGO_HOST}/?retryWrites=true&w=majority&appName=Cluster-lavet`;
  const client = new MongoClient(mongoString);

  try {
    await client.connect();
    const db = client.db(process.env.MONGO_DB);
    const collection = db.collection('procedimientos');

    const procedimientos = [];
    const csvPath = path.join(__dirname, 'procedimientos.csv');

    await new Promise((resolve, reject) => {
      fs.createReadStream(csvPath, { encoding: 'utf-8' })
        .pipe(csv())
        .on('data', (row) => {
          procedimientos.push({
            nombre: row.nombre.trim(),
            descripcion: row.descripcion.trim(),
            precio: Number(row.precio) || 0,
            empresa_Id: new ObjectId(empresaId),
            usuarioCrea_id: new ObjectId(usuarioId),
            estado: 'Activo',
            fechaHora_Crea: new Date(),
          });
        })
        .on('end', resolve)
        .on('error', reject);
    });

    console.log(`\n📋 Procesados ${procedimientos.length} procedimientos desde el CSV.`);

    // Eliminar previos si hubiera para no duplicar
    const deleteRes = await collection.deleteMany({ empresa_Id: new ObjectId(empresaId) });
    console.log(`🗑️ Eliminados ${deleteRes.deletedCount} registros antiguos.`);

    const insertRes = await collection.insertMany(procedimientos);
    console.log(`✅ Insertados ${insertRes.insertedCount} procedimientos exitosamente.`);

    const count = await collection.countDocuments({ empresa_Id: new ObjectId(empresaId) });
    console.log(`📊 Total actual en la tabla procedimientos: ${count}`);

    const sample = await collection.find({ empresa_Id: new ObjectId(empresaId) }).limit(3).toArray();
    console.log('Muestra de 3 procedimientos:', sample.map(s => `${s.nombre} - $${s.precio}`));

  } catch (error) {
    console.error('❌ Error al importar:', error);
  } finally {
    await client.close();
  }
}

importarProcedimientos();
