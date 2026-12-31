import { Schema, model } from 'mongoose';

const VacunaSchema = new Schema(
  {
    vacuna_Id: { type: Schema.Types.ObjectId, ref: 'Vacuna' },
    nombre: { type: String },
    dosis: { type: String },
    costo: { type: Number },
    numeroDosis: { type: Number },
    fechaAplicacion: { type: Date },
    mesesSiguiente: { type: Number },
    proximaFechaDosis: { type: Date },
    notificoTutor: { type: Boolean, default: false },
  },
  { _id: false },
);

const InsumoSchema = new Schema(
  {
    insumo_Id: { type: Schema.Types.ObjectId, ref: 'CatalogoClinico' },
    articuloInventario_Id: { type: Schema.Types.ObjectId, ref: 'ArticuloInventario' },
    nombre: { type: String },
    cantidad: { type: Number },
    costoUnitario: { type: Number },
  },
  { _id: false },
);

const ExamenAplicadoSchema = new Schema(
  {
    examen_Id: { type: Schema.Types.ObjectId, ref: 'Examen' },
    nombre: { type: String },
    estado: { type: String, default: 'Pendiente' },
    resultado: { type: String },
    precio: { type: Number, default: 0 },
  },
  { _id: false },
);

const ProcedimientoAtencionSchema = new Schema(
  {
    procedimiento_Id: { type: Schema.Types.ObjectId, ref: 'Procedimiento' },
    nombre: { type: String },
    cantidad: { type: Number, default: 1 },
    precioUnitario: { type: Number, default: 0 },
    subtotal: { type: Number, default: 0 },
  },
  { _id: false },
);

const RecetaAtencionSchema = new Schema(
  {
    medicamento_Id: { type: Schema.Types.ObjectId, ref: 'Medicamento' },
    medicamento: { type: String },
    dosis: { type: String },
    frecuencia: { type: String },
    duracionDias: { type: Number, default: 0 },
    cantidad: { type: Number, default: 1 },
    // Ausente en recetas históricas; null indica receta sin entrega.
    cantidadEntregada: { type: Number, min: 0 },
    precioUnitario: { type: Number, default: 0 },
    subtotal: { type: Number, default: 0 },
  },
  { _id: false },
);

const CobroAtencionSchema = new Schema(
  {
    cargoAdicional_Id: { type: Schema.Types.ObjectId, ref: 'CargoAdicional' },
    tipo: { type: String, default: 'Servicio' },
    descripcion: { type: String },
    cantidad: { type: Number, default: 1 },
    precioUnitario: { type: Number, default: 0 },
    descuento: { type: Number, default: 0 },
    subtotal: { type: Number, default: 0 },
  },
  { _id: false },
);

const ResumenCobroSchema = new Schema(
  {
    subtotal: { type: Number, default: 0 },
    descuentoTotal: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    pagado: { type: Number, default: 0 },
    saldo: { type: Number, default: 0 },
    estadoCobro: {
      type: String,
      enum: ['Pendiente', 'Parcial', 'Pagado'],
      default: 'Pendiente',
    },
  },
  { _id: false },
);

const PagoAtencionSchema = new Schema(
  {
    fechaPago: { type: Date, default: Date.now },
    medioPago: {
      type: String,
      enum: ['efectivo', 'debito', 'credito', 'transferencia'],
      required: true,
    },
    numeroDocumento: { type: String, trim: true },
    descuentoTipo: {
      type: String,
      enum: ['ninguno', 'porcentaje', 'monto'],
      default: 'ninguno',
    },
    descuentoValor: { type: Number, min: 0, default: 0 },
    descuentoMonto: { type: Number, min: 0, default: 0 },
    subtotalConIva: { type: Number, min: 0, default: 0 },
    totalPagado: { type: Number, min: 0, required: true },
    ivaPorcentaje: { type: Number, min: 0, required: true },
    neto: { type: Number, min: 0, required: true },
    ivaMonto: { type: Number, min: 0, required: true },
    datosTransaccionales: {
      autorizacion: { type: String, trim: true },
      referencia: { type: String, trim: true },
      banco: { type: String, trim: true },
      comprobante: { type: String, trim: true },
    },
    usuarioCrea_id: { type: Schema.Types.ObjectId, ref: 'usuarios' },
  },
  { _id: false },
);

const SnapshotClinicoSchema = new Schema(
  {
    mascota: {
      id: { type: Schema.Types.ObjectId },
      nombre: { type: String },
      especie: { type: String },
      raza: { type: String },
    },
    tutor: {
      id: { type: Schema.Types.ObjectId },
      nombre: { type: String },
      rut: { type: String },
    },
    profesional: {
      id: { type: Schema.Types.ObjectId },
      nombre: { type: String },
    },
  },
  { _id: false },
);

const DocumentoClinicoSchema = new Schema(
  {
    tipo: {
      type: String,
      enum: ['RECETA_INDICACIONES'],
      required: true,
    },
    version: { type: Number, min: 1, required: true },
    nombreArchivo: { type: String, required: true },
    rutaArchivo: { type: String, required: true },
    urlArchivo: { type: String, required: true },
    mimeType: { type: String, default: 'application/pdf' },
    tamanoBytes: { type: Number, min: 1, required: true },
    hashSha256: { type: String, required: true },
    destinatarioEmail: { type: String, trim: true },
    emitidoPor_id: { type: Schema.Types.ObjectId, ref: 'usuarios' },
    fechaEmision: { type: Date, default: Date.now },
  },
  { _id: true },
);

const AtencionSchema = new Schema({
  ficha_Id: { type: Schema.Types.ObjectId, ref: 'Ficha', required: true },
  empresa_Id: { type: Schema.Types.ObjectId, ref: 'Empresa', required: true },
  fechaAtencion: { type: Date, default: Date.now },
  tipoAtencion_Id: { type: Schema.Types.ObjectId, ref: 'TipoAtencion' },
  tipoAtencion: { type: String, required: true },
  tarifaBase: { type: Number, min: 0, default: 0 },
  motivo_Id: { type: Schema.Types.ObjectId, ref: 'CatalogoClinico' },
  motivo: { type: String },
  diagnostico_Id: { type: Schema.Types.ObjectId, ref: 'CatalogoClinico' },
  diagnostico: { type: String },
  tratamiento: { type: String },
  valorTotal: { type: Number, default: 0 },
  vacunas: [VacunaSchema],
  insumos: [InsumoSchema],
  examenes: [ExamenAplicadoSchema],
  procedimientos: [ProcedimientoAtencionSchema],
  recetas: [RecetaAtencionSchema],
  cobros: [CobroAtencionSchema],
  resumenCobro: { type: ResumenCobroSchema, default: () => ({}) },
  pagos: { type: [PagoAtencionSchema], default: [] },
  documentosClinicos: { type: [DocumentoClinicoSchema], default: [] },
  snapshotClinico: { type: SnapshotClinicoSchema },
  estado: { type: String, enum: ['Activo', 'Borrado'], default: 'Activo' },
  usuarioCrea_id: { type: Schema.Types.ObjectId, ref: 'usuarios' },
  fechaHora_Crea: { type: Date, default: Date.now },
  usuarioModifica_id: { type: Schema.Types.ObjectId, ref: 'usuarios' },
  fechaHora_Modifica: { type: Date },
});

AtencionSchema.index({ empresa_Id: 1, estado: 1, fechaAtencion: -1 });
AtencionSchema.index({ ficha_Id: 1, estado: 1, fechaAtencion: -1 });
AtencionSchema.index({ empresa_Id: 1, tipoAtencion_Id: 1, estado: 1 });

export default model('Atencion', AtencionSchema);
