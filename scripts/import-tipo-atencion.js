const { MongoClient, ObjectId } = require('mongodb');
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

const empresaId = '69dda91034ad6e002d043b60';
const usuarioId = '62df12732843bc4f9ca6e345';

async function importarTiposAtencion() {
  const mongoString = `mongodb+srv://${process.env.MONGO_USER}:${process.env.MONGO_PASS}@${process.env.MONGO_HOST}/?retryWrites=true&w=majority&appName=Cluster-lavet`;

  const client = new MongoClient(mongoString);

  try {
    await client.connect();
    const db = client.db(process.env.MONGO_DB);
    const collection = db.collection('tipoatencions');

    // Leer CSV
    const tiposAtencion = [];
    const csvPath = path.join(__dirname, 'tipo-atencion.csv');

    await new Promise((resolve, reject) => {
      fs.createReadStream(csvPath)
        .pipe(csv())
        .on('data', (row) => {
          tiposAtencion.push({
            nombre: row.nombre,
            descripcion: row.descripcion,
            empresa_Id: new ObjectId(empresaId),
            usuarioCrea_id: new ObjectId(usuarioId),
            estado: 'Activo',
            fechaHora_Crea: new Date(),
          });
        })
        .on('end', resolve)
        .on('error', reject);
    });

    console.log(`\n📋 Se procesaron ${tiposAtencion.length} tipos de atención`);

    if (tiposAtencion.length === 0) {
      console.log('❌ No hay datos para importar');
      return;
    }

    // Validar ObjectIds
    const invalidIds = tiposAtencion.filter(
      (ta) => !ObjectId.isValid(ta.empresa_Id) || !ObjectId.isValid(ta.usuarioCrea_id)
    );

    if (invalidIds.length > 0) {
      console.log(`❌ ${invalidIds.length} registros tienen IDs inválidos`);
      return;
    }

    // Insertar
    const result = await collection.insertMany(tiposAtencion);
    console.log(`\n✅ Se insertaron ${result.insertedCount} tipos de atención`);

    // Verificar
    const count = await collection.countDocuments();
    console.log(`📊 Total en BD: ${count} registros`);

    // Mostrar primeros registros
    const first3 = await collection.find().limit(3).toArray();
    console.log('\n📝 Primeros 3 registros:');
    first3.forEach((ta, i) => {
      console.log(`${i + 1}. ${ta.nombre}`);
    });
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

importarTiposAtencion();
