#!/usr/bin/env node

const { MongoClient, ObjectId } = require('mongodb');
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

// MongoDB Atlas Connection
const MONGO_USER = process.env.MONGO_USER || 'sidetec';
const MONGO_PASS = process.env.MONGO_PASS || 'cbNNIJZ3m36OyNXo';
const MONGO_HOST = process.env.MONGO_HOST || 'lavetonline.pls4ia5.mongodb.net';
const MONGO_DB = process.env.MONGO_DB || 'lavetOnline';

const MONGO_URI = `mongodb+srv://${MONGO_USER}:${MONGO_PASS}@${MONGO_HOST}/${MONGO_DB}?retryWrites=true&w=majority`;

// IDs from parameters
const empresaId = process.argv[2] || '69dda91034ad6e002d043b60';
const usuarioId = process.argv[3] || '62df12732843bc4f9ca6e345';

// Validate ObjectIds
if (!ObjectId.isValid(empresaId) || !ObjectId.isValid(usuarioId)) {
  console.error('❌ Invalid empresa_id or usuario_id format');
  process.exit(1);
}

const empresaOId = new ObjectId(empresaId);
const usuarioOId = new ObjectId(usuarioId);

const csvFilePath = path.join(__dirname, 'cargo-adicional.csv');

let totalRecords = 0;
let successRecords = 0;
let errorRecords = 0;
const errors = [];

async function importCargosAdicionales() {
  const client = new MongoClient(MONGO_URI);
  
  try {
    console.log('\n╔════════════════════════════════════════════╗');
    console.log('║  📊 Importando Cargos Adicionales         ║');
    console.log('╚════════════════════════════════════════════╝\n');

    await client.connect();
    console.log('✅ Conectado a MongoDB Atlas');

    const db = client.db(MONGO_DB);
    const collection = db.collection('cargoadicionals');

    // Read CSV and import
    const records = [];
    
    await new Promise((resolve, reject) => {
      fs.createReadStream(csvFilePath)
        .pipe(csv())
        .on('data', (row) => {
          records.push(row);
        })
        .on('end', resolve)
        .on('error', reject);
    });

    console.log(`📄 Archivo CSV leído: ${records.length} registros\n`);

    // Prepare documents for insertion
    const documents = records.map((row) => ({
      nombre: row.nombre?.trim(),
      descripcion: row.descripcion?.trim(),
      empresa_Id: empresaOId,
      estado: 'Activo',
      usuarioCrea_id: usuarioOId,
      fechaHora_Crea: new Date(),
      usuarioModifica_id: null,
      fechaHora_Modifica: null,
    }));

    // Insert with error handling
    totalRecords = documents.length;

    for (let i = 0; i < documents.length; i++) {
      try {
        await collection.insertOne(documents[i]);
        successRecords++;
        console.log(`✅ [${i + 1}/${documents.length}] ${documents[i].nombre}`);
      } catch (error) {
        errorRecords++;
        errors.push({
          record: i + 1,
          nombre: documents[i].nombre,
          error: error.message,
        });
        console.log(`❌ [${i + 1}/${documents.length}] ${documents[i].nombre} - ${error.message}`);
      }
    }

    console.log('\n╔════════════════════════════════════════════╗');
    console.log('║           📊 REPORTE FINAL                 ║');
    console.log('╚════════════════════════════════════════════╝\n');
    console.log(`📊 Total de registros:    ${totalRecords}`);
    console.log(`✅ Importados exitosamente: ${successRecords}`);
    console.log(`❌ Registros con error:    ${errorRecords}`);
    console.log(`📈 Tasa de éxito:         ${((successRecords / totalRecords) * 100).toFixed(2)}%\n`);

    if (errors.length > 0) {
      console.log('⚠️  Errores detectados:');
      errors.forEach((err) => {
        console.log(`   - Registro ${err.record}: ${err.nombre} → ${err.error}`);
      });
    }

    if (successRecords === totalRecords) {
      console.log('🎉 ¡IMPORTACIÓN COMPLETADA CON ÉXITO!\n');
    }

  } catch (error) {
    console.error('❌ Error en la importación:', error.message);
    process.exit(1);
  } finally {
    await client.close();
  }
}

importCargosAdicionales();
