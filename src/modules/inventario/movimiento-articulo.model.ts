import { Schema, model } from 'mongoose';

const MovimientoArticuloSchema = new Schema({
  articuloInventario_Id: {
    type: Schema.Types.ObjectId,
    ref: 'ArticuloInventario',
    required: true,
  },
  empresa_Id: { type: Schema.Types.ObjectId, ref: 'Empresa', required: true },
  atencion_Id: { type: Schema.Types.ObjectId, ref: 'Atencion' },
  tipo: { type: String, enum: ['Entrada', 'Salida'], required: true },
  cantidad: { type: Number, required: true, min: 0 },
  cantidadAnterior: { type: Number, required: true, min: 0 },
  cantidadPosterior: { type: Number, required: true, min: 0 },
  motivo: { type: String, trim: true },
  observacion: { type: String, trim: true },
  usuarioCrea_id: { type: Schema.Types.ObjectId, ref: 'usuarios' },
  fechaHora_Crea: { type: Date, default: Date.now },
});

MovimientoArticuloSchema.index({ empresa_Id: 1, articuloInventario_Id: 1, fechaHora_Crea: -1 });

export default model('MovimientoArticulo', MovimientoArticuloSchema, 'movimientoinventarios');
