const { MongoClient } = require('mongodb');

async function main() {
  const mongoString = `mongodb+srv://${process.env.MONGO_USER}:${process.env.MONGO_PASS}@${process.env.MONGO_HOST}/?retryWrites=true&w=majority&appName=Cluster-lavet`;
  const client = new MongoClient(mongoString);

  try {
    await client.connect();
    const db = client.db(process.env.MONGO_DB);

    const tipos = await db.collection('tipocatalogoclinicos').find({}).toArray();
    console.log('Tipos en BD:', JSON.stringify(tipos, null, 2));
  } finally {
    await client.close();
  }
}

main();
