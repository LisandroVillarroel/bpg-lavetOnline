import { Schema, model } from 'mongoose';

interface Dosis {
  numeroDosis: number;
  mesesDesdePrimera: number;
  descripcion: string;
}

const DosisSchema = new Schema({
  numeroDosis: { type: Number, required: true },
  mesesDesdePrimera: { type: Number, required: true },
  descripcion: { type: String, trim: true },
});

const EsquemaVacunaSchema = new Schema({
  nombre: { type: String, required: true, trim: true },
  descripcion: { type: String, trim: true },
  dosis: { type: [DosisSchema], required: true },
  empresa_Id: { type: Schema.Types.ObjectId, ref: 'Empresa', required: true },
  estado: { type: String, enum: ['Activo', 'Borrado'], default: 'Activo' },
  usuarioCrea_id: { type: Schema.Types.ObjectId, ref: 'Usuario' },
  fechaHora_Crea: { type: Date, default: Date.now },
  usuarioModifica_id: { type: Schema.Types.ObjectId, ref: 'Usuario' },
  fechaHora_Modifica: { type: Date },
});

EsquemaVacunaSchema.index({ empresa_Id: 1, estado: 1, nombre: 1 });

export default model('EsquemaVacuna', EsquemaVacunaSchema);
