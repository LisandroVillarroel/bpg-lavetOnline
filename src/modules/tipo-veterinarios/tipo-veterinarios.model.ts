import { Schema, model } from 'mongoose';

const TipoVeterinarioSchema = new Schema({
  descripcion: { type: String, required: true },
  sigla: { type: String, required: true },
  idEmpresa: { type: String, required: true },
  estado: { type: String, enum: ['Activo', 'Borrado'], default: 'Activo' },
  usuarioCreo: { type: String, required: true },
  fechaHora_crea: { type: Date, default: Date.now },
  usuarioModifica: { type: String },
  fechaHora_modifica: { type: Date },
});

export default model('tipoveterinarios', TipoVeterinarioSchema);
