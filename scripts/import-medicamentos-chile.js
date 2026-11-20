#!/usr/bin/env node

/**
 * Script para importar medicamentos a MongoDB
 */

require('dotenv/config');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

// Configuración
const EMPRESA_ID = '69dda91034ad6e002d043b60';
const USUARIO_ID = '62df12732843bc4f9ca6e345';
const csvPath = path.join(__dirname, 'medicamentos_chile.csv');

console.log('🔗 Medicamentos Import Script');
console.log('═════════════════════════════════════════════════════');
console.log(`📋 Empresa: ${EMPRESA_ID}`);
console.log(`👤 Usuario: ${USUARIO_ID}`);
console.log(`📄 CSV: ${csvPath}`);
console.log('');

// Definir esquema de medicamento
const medicamentoSchema = new mongoose.Schema({
  nombre: { type: String, required: true },
  descripcion: { type: String },
  precio: { type: Number, required: true, default: 0 },
  empresa_Id: { type: mongoose.Schema.Types.ObjectId, ref: 'Empresa', required: true },
  estado: { type: String, enum: ['Activo', 'Borrado'], default: 'Activo' },
  usuarioCrea_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  fechaHora_Crea: { type: Date, default: Date.now },
  usuarioModifica_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
  fechaHora_Modifica: { type: Date },
});

const Medicamento = mongoose.model('Medicamento', medicamentoSchema);

async function importarMedicamentos() {
  try {
    // Conectar a MongoDB
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/lavetOnline';
    console.log('🔗 Conectando a MongoDB...');
    await mongoose.connect(mongoUri);
    console.log('✅ Conectado a MongoDB\n');

    // Leer CSV
    const medicamentos = [];
    console.log(`📖 Leyendo CSV: ${csvPath}`);

    await new Promise((resolve, reject) => {
      if (!fs.existsSync(csvPath)) {
        reject(new Error(`Archivo no encontrado: ${csvPath}`));
      }

      fs.createReadStream(csvPath)
        .pipe(csv())
        .on('data', (row) => {
          medicamentos.push({
            nombre: row.nombre,
            descripcion: row.descripcion,
            precio: parseInt(row.precio) || 0,
            empresa_Id: new mongoose.Types.ObjectId(EMPRESA_ID),
            estado: 'Activo',
            usuarioCrea_id: new mongoose.Types.ObjectId(USUARIO_ID),
            fechaHora_Crea: new Date(),
          });
        })
        .on('end', () => resolve())
        .on('error', (error) => reject(error));
    });

    console.log(`✅ CSV leído: ${medicamentos.length} medicamentos encontrados\n`);

    // Insertar medicamentos
    console.log('💾 Insertando medicamentos...');
    let exitosos = 0;
    let fallidos = 0;

    for (let i = 0; i < medicamentos.length; i++) {
      try {
        const med = medicamentos[i];
        await Medicamento.create(med);
        exitosos++;
        console.log(`✅ [${i + 1}/${medicamentos.length}] ${med.nombre}`);
      } catch (error) {
        fallidos++;
        console.error(`❌ [${i + 1}/${medicamentos.length}] ${medicamentos[i].nombre}: ${error.message}`);
      }
    }

    console.log('');
    console.log('═════════════════════════════════════════════════════');
    console.log('📊 Importación completada');
    console.log(`✅ Exitosos: ${exitosos}`);
    if (fallidos > 0) console.log(`❌ Fallidos: ${fallidos}`);
    console.log('═════════════════════════════════════════════════════');

    // Verificación final
    const total = await Medicamento.countDocuments({ empresa_Id: new mongoose.Types.ObjectId(EMPRESA_ID) });
    console.log(`📈 Total de medicamentos en empresa: ${total}\n`);

    await mongoose.connection.close();
    console.log('✅ Desconectado de MongoDB\n');
    console.log('✨ ¡Importación exitosa!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error fatal:', error.message);
    process.exit(1);
  }
}

// Ejecutar
importarMedicamentos();
