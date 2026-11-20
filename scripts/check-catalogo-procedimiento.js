const { MongoClient } = require('mongodb');

const empresaId = '69dda91034ad6e002d043b60';

async function main() {
  const mongoString = `mongodb+srv://${process.env.MONGO_USER}:${process.env.MONGO_PASS}@${process.env.MONGO_HOST}/?retryWrites=true&w=majority&appName=Cluster-lavet`;
  const client = new MongoClient(mongoString);

  try {
    await client.connect();
    const db = client.db(process.env.MONGO_DB);

    // Tipos de catálogo clínico
    const tipos = await db.collection('tipocatalogoclinicos').find({}).toArray();
    console.log('=== TIPOS DE CATALOGO CLINICO ===');
    console.log(JSON.stringify(tipos.map(t => ({ _id: t._id, codigo: t.codigo, nombre: t.nombre })), null, 2));

    // Catalogo clinicos existentes
    const countCat = await db.collection('catalogoclinicos').countDocuments();
    console.log('=== CATALOGO CLINICOS COUNT ===', countCat);

    // Procedimientos existentes
    const countProc = await db.collection('procedimientos').countDocuments();
    console.log('=== PROCEDIMIENTOS COUNT ===', countProc);
    if (countProc > 0) {
      const procs = await db.collection('procedimientos').find().limit(5).toArray();
      console.log('Ejemplo procedimientos:', JSON.stringify(procs, null, 2));
    }
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await client.close();
  }
}

main();
