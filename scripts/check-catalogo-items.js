const { MongoClient } = require('mongodb');

async function main() {
  const mongoString = `mongodb+srv://${process.env.MONGO_USER}:${process.env.MONGO_PASS}@${process.env.MONGO_HOST}/?retryWrites=true&w=majority&appName=Cluster-lavet`;
  const client = new MongoClient(mongoString);

  try {
    await client.connect();
    const db = client.db(process.env.MONGO_DB);

    const items = await db.collection('catalogoclinicos').find({}).toArray();
    console.log('=== CATALOGO CLINICO ITEMS (16) ===');
    items.forEach((it, idx) => {
      console.log(`${idx + 1}. [${it.codigo}] ${it.nombre} (TipoId: ${it.tipoCatalogoClinico_Id}) - $${it.precio}`);
    });
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await client.close();
  }
}

main();
