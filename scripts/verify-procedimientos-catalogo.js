const { MongoClient } = require('mongodb');

const empresaId = '69dda91034ad6e002d043b60';

async function verify() {
  const mongoString = `mongodb+srv://${process.env.MONGO_USER}:${process.env.MONGO_PASS}@${process.env.MONGO_HOST}/?retryWrites=true&w=majority&appName=Cluster-lavet`;
  const client = new MongoClient(mongoString);

  try {
    await client.connect();
    const db = client.db(process.env.MONGO_DB);

    console.log('\n=============================================');
    console.log('       ESTADO DE LAS TABLAS EN MONGODB       ');
    console.log('=============================================');

    // 1. Procedimientos
    const totalProc = await db.collection('procedimientos').countDocuments();
    console.log(`\n🔬 PROCEDIMIENTOS (${totalProc} registros):`);
    const procList = await db.collection('procedimientos').find().limit(5).toArray();
    procList.forEach((p, i) => {
      console.log(`   ${i + 1}. ${p.nombre.padEnd(38)} | $${p.precio.toLocaleString('es-CL')}`);
    });
    console.log(`   ... y ${totalProc - 5} procedimientos más.`);

    // 2. Catalogo Clinico
    const totalCat = await db.collection('catalogoclinicos').countDocuments();
    console.log(`\n📚 CATALOGO CLINICO (${totalCat} registros):`);
    const tipos = await db.collection('tipocatalogoclinicos').find().toArray();
    for (const t of tipos) {
      const count = await db.collection('catalogoclinicos').countDocuments({ tipoCatalogoClinico_Id: t._id });
      console.log(`   📌 ${t.nombre} (${t.codigo}): ${count} items`);
      const sample = await db.collection('catalogoclinicos').find({ tipoCatalogoClinico_Id: t._id }).limit(2).toArray();
      sample.forEach(s => console.log(`      • [${s.codigo}] ${s.nombre}${s.precio > 0 ? ' - $' + s.precio.toLocaleString('es-CL') : ''}`));
    }

  } finally {
    await client.close();
  }
}

verify();
