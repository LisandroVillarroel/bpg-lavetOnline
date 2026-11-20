const { MongoClient, ObjectId } = require('mongodb');
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

const empresaId = '69dda91034ad6e002d043b60';
const usuarioId = '62df12732843bc4f9ca6e345';

async function importarCatalogoClinico() {
  const mongoString = `mongodb+srv://${process.env.MONGO_USER}:${process.env.MONGO_PASS}@${process.env.MONGO_HOST}/?retryWrites=true&w=majority&appName=Cluster-lavet`;
  const client = new MongoClient(mongoString);

  try {
    await client.connect();
    const db = client.db(process.env.MONGO_DB);
    const tiposCol = db.collection('tipocatalogoclinicos');
    const catalogCol = db.collection('catalogoclinicos');

    // Obtener mapa de tipos de catálogo (sin filtrar por empresa_Id porque son del sistema)
    const tipos = await tiposCol.find({}).toArray();
    const tipoMap = new Map();
    tipos.forEach((t) => {
      tipoMap.set(t.codigo, t._id);
    });

    console.log('Tipos de catálogo disponibles:', Array.from(tipoMap.entries()).map(([k, v]) => `${k} -> ${v}`));

    const items = [];
    const csvPath = path.join(__dirname, 'catalogo-clinico.csv');

    await new Promise((resolve, reject) => {
      fs.createReadStream(csvPath, { encoding: 'utf-8' })
        .pipe(csv())
        .on('data', (row) => {
          const tipoId = tipoMap.get(row.tipo_codigo.trim());
          if (!tipoId) {
            console.warn(`Tipo no encontrado: ${row.tipo_codigo}`);
            return;
          }

          items.push({
            tipoCatalogoClinico_Id: tipoId,
            codigo: row.codigo.trim(),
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

    console.log(`\n📋 Procesados ${items.length} items de catálogo clínico desde el CSV.`);

    // Eliminar previos de la empresa para evitar caracteres corruptos o duplicados
    const delRes = await catalogCol.deleteMany({ empresa_Id: new ObjectId(empresaId) });
    console.log(`🗑️ Eliminados ${delRes.deletedCount} registros antiguos.`);

    const insertRes = await catalogCol.insertMany(items);
    console.log(`✅ Insertados ${insertRes.insertedCount} registros de catálogo clínico.`);

    const total = await catalogCol.countDocuments({ empresa_Id: new ObjectId(empresaId) });
    console.log(`📊 Total en catalogoclinicos: ${total}`);

    // Desglose por tipo
    for (const [cod, tId] of tipoMap.entries()) {
      const c = await catalogCol.countDocuments({ empresa_Id: new ObjectId(empresaId), tipoCatalogoClinico_Id: tId });
      console.log(`  - ${cod}: ${c} items`);
    }

  } catch (error) {
    console.error('❌ Error al importar catálogo clínico:', error);
  } finally {
    await client.close();
  }
}

importarCatalogoClinico();
