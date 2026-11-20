// Script para insertar datos de prueba en tipoveterinarios
const mongoose = require('mongoose');

const MONGO_URI = 'mongodb://localhost:27017/lavet-online';

const TipoVeterinarioSchema = new mongoose.Schema({
  description: { type: String, required: true },
  sigla: { type: String, required: true },
  idEmpresa: { type: mongoose.Schema.Types.ObjectId, ref: 'Empresa', required: true },
  estado: { type: String, enum: ['Activo', 'Borrado'], default: 'Activo' },
  usuarioCreo: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  fechaHora_crea: { type: Date, default: Date.now },
  usuarioModifica: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
  fechaHora_modifica: { type: Date },
});

const TipoVeterinario = mongoose.model('tipoveterinarios', TipoVeterinarioSchema);

async function insertSampleData() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Conectado a MongoDB');

    // Obtener una empresa y un usuario
    const Empresa = mongoose.model('Empresa');
    const Usuario = mongoose.model('Usuario');

    const empresa = await Empresa.findOne();
    const usuario = await Usuario.findOne();

    if (!empresa || !usuario) {
      console.log('No hay empresa o usuario en la base de datos');
      await mongoose.disconnect();
      return;
    }

    console.log(`Usando empresa: ${empresa._id}`);
    console.log(`Usando usuario: ${usuario._id}`);

    // Insertar tipos de veterinarios
    const tiposVeterinarios = [
      {
        description: 'Veterinario General',
        sigla: 'VG',
        idEmpresa: empresa._id,
        usuarioCreo: usuario._id,
        estado: 'Activo',
      },
      {
        description: 'Técnico Veterinario',
        sigla: 'TV',
        idEmpresa: empresa._id,
        usuarioCreo: usuario._id,
        estado: 'Activo',
      },
      {
        description: 'Asistente Veterinario',
        sigla: 'AV',
        idEmpresa: empresa._id,
        usuarioCreo: usuario._id,
        estado: 'Activo',
      },
    ];

    const resultado = await TipoVeterinario.insertMany(tiposVeterinarios);
    console.log(`Se insertaron ${resultado.length} tipos de veterinarios`);

    await mongoose.disconnect();
    console.log('Desconectado de MongoDB');
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

insertSampleData();
