import type { Document } from 'mongoose';
import { Schema, model } from 'mongoose';

import type { MenuItem} from '../../shared/modulo/menu-item.interface';
import { MenuItemSchema } from '../../shared/modulo/menu-item.interface';

export interface Empresa extends Document {
  rutEmpresa: string;
  razonSocial: string;
  nombreFantasia: string;
  direccion: string;
  region: string;
  comuna: string;
  telefono: string;
  emailEmpresa: string;
  contacto: {
    nombreContacto: string;
    emailContacto: string;
    telefonoContacto: string;
  };
  tipoEmpresa: 'Laboratorio' | 'Veterinaria' | 'Administración';
  DatosGlobales?: {
    ivaPorcentaje?: number;
    descuentoTopePorcentaje?: number;
    descuentoTopeMonto?: number;
    MedioPago?: Array<'efectivo' | 'debito' | 'credito' | 'transferencia'>;
    Bancos?: string[];
  };
  MenuItem: MenuItem[];
  estadoEmpresa: 'Activo' | 'Bloqueado';
  usuarioCrea?: string;
  usuarioModifica?: string;
  fechaHora_crea?: Date;
  fechaHora_modifica?: Date;
}

const EmpresaSchema = new Schema<Empresa>({
  rutEmpresa: { type: String, required: true, unique: true },
  razonSocial: { type: String, required: true },
  nombreFantasia: { type: String, required: true },
  direccion: { type: String, required: true },
  region: { type: String, required: true },
  comuna: { type: String, required: true },
  telefono: { type: String, required: true },
  emailEmpresa: { type: String, required: true },
  contacto: {
    nombreContacto: { type: String, required: true },
    emailContacto: { type: String, required: true },
    telefonoContacto: { type: String, required: true },
  },
  tipoEmpresa: {
    type: String,
    enum: ['Laboratorio', 'Veterinaria', 'Administración'],
    required: true,
  },
  DatosGlobales: {
    ivaPorcentaje: { type: Number, min: 0, max: 100 },
    descuentoTopePorcentaje: { type: Number, min: 0, max: 100 },
    descuentoTopeMonto: { type: Number, min: 0 },
    MedioPago: [
      {
        type: String,
        enum: ['efectivo', 'debito', 'credito', 'transferencia'],
      },
    ],
    Bancos: [{ type: String, trim: true }],
  },
  MenuItem: [MenuItemSchema],
  estadoEmpresa: { type: String, enum: ['Activo', 'Bloqueado'], default: 'Activo' },
  usuarioCrea: { type: String },
  usuarioModifica: { type: String },
  fechaHora_crea: { type: Date, default: Date.now },
  fechaHora_modifica: { type: Date, default: Date.now },
});

// Middleware para actualizar fechaHora_modifica automáticamente
EmpresaSchema.pre('findOneAndUpdate', function (next) {
  this.set({ fechaHora_modifica: new Date() });
  next();
});

export default model<Empresa>('Empresa', EmpresaSchema);
