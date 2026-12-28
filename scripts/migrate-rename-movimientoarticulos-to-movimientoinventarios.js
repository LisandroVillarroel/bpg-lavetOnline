require('dotenv/config');
const mongoose = require('mongoose');

async function main() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGO_DB;
  const user = process.env.MONGO_USER;
  const pass = process.env.MONGO_PASS;
  const authSource = process.env.MONGO_AUTH_SOURCE;
  if (!uri || !dbName || !user || !pass || !authSource) {
    throw new Error('Faltan variables de entorno MongoDB para ejecutar la migración.');
  }

  await mongoose.connect(uri, {
    dbName,
    user,
    pass,
    authSource,
    autoIndex: false,
    maxPoolSize: 5,
  });

  const db = mongoose.connection.db;
  const collections = await db.listCollections({}, { nameOnly: true }).toArray();
  const names = new Set(collections.map((c) => c.name));

  const source = 'movimientoarticulos';
  const target = 'movimientoinventarios';

  if (!names.has(source)) {
    console.log(
      JSON.stringify(
        { migrated: false, message: `No existe la colección origen "${source}".` },
        null,
        2,
      ),
    );
    return;
  }

  if (names.has(target)) {
    console.log(
      JSON.stringify(
        {
          migrated: false,
          message: `La colección destino "${target}" ya existe. No se renombra automáticamente para evitar sobrescritura.`,
        },
        null,
        2,
      ),
    );
    return;
  }

  await db.collection(source).rename(target);
  console.log(
    JSON.stringify(
      { migrated: true, sourceCollection: source, targetCollection: target },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await mongoose.disconnect();
    } catch (error) {
      console.error('Error cerrando conexion MongoDB:', error);
    }
  });
