import { Schema, model } from 'mongoose';

const VacunaSchema = new Schema({
  nombre: { type: String, required: true, trim: true },
  descripcion: { type: String, trim: true },
  precio: { type: Number, default: 0 },
  esquemaVacuna_Id: { type: Schema.Types.ObjectId, ref: 'EsquemaVacuna' },
  empresa_Id: { type: Schema.Types.ObjectId, ref: 'Empresa', required: true },
  estado: { type: String, enum: ['Activo', 'Borrado'], default: 'Activo' },
  usuarioCrea_id: { type: Schema.Types.ObjectId, ref: 'Usuario' },
  fechaHora_Crea: { type: Date, default: Date.now },
  usuarioModifica_id: { type: Schema.Types.ObjectId, ref: 'Usuario' },
  fechaHora_Modifica: { type: Date },
});

VacunaSchema.index({ empresa_Id: 1, estado: 1, nombre: 1 });

export default model('Vacuna', VacunaSchema);
