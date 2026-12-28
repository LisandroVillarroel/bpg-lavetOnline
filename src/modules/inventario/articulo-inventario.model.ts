import { Schema, model } from 'mongoose';

const ArticuloInventarioSchema = new Schema({
  categoriaInventario_Id: {
    type: Schema.Types.ObjectId,
    ref: 'CategoriaInventario',
    required: true,
  },
  nombreProducto: { type: String, required: true, trim: true },
  empresa_Id: { type: Schema.Types.ObjectId, ref: 'Empresa', required: true },
  cantidad: { type: Number, required: true, default: 0, min: 0 },
  stockMinimo: { type: Number, required: true, default: 0, min: 0 },
  costoUnitario: { type: Number, default: 0, min: 0 },
  precioVenta: { type: Number, default: 0, min: 0 },
  observacion: { type: String, trim: true },
  estado: { type: String, enum: ['Activo', 'Borrado'], default: 'Activo' },
  usuarioCrea_id: { type: Schema.Types.ObjectId, ref: 'usuarios' },
  fechaHora_Crea: { type: Date, default: Date.now },
  usuarioModifica_id: { type: Schema.Types.ObjectId, ref: 'usuarios' },
  fechaHora_Modifica: { type: Date },
});

ArticuloInventarioSchema.index({ empresa_Id: 1, estado: 1, nombreProducto: 1 });

export default model('ArticuloInventario', ArticuloInventarioSchema, 'inventarios');
