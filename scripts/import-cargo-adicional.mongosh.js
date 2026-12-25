// MongoDB Shell - Importar Cargos Adicionales
// Ejecutar en: mongosh <connection-string>

// Variables de configuración
const empresaId = ObjectId('69dda91034ad6e002d043b60');
const usuarioId = ObjectId('62df12732843bc4f9ca6e345');
const database = db.getSiblingDB('lavet_db');

// Datos de Cargos Adicionales
const cargosAdicionales = [
  {
    nombre: 'Efectivo',
    descripcion: 'Pago en efectivo directo',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
  {
    nombre: 'Tarjeta de Crédito',
    descripcion: 'Pago con tarjeta de crédito',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
  {
    nombre: 'Tarjeta de Débito',
    descripcion: 'Pago con tarjeta de débito',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
  {
    nombre: 'Transferencia Bancaria',
    descripcion: 'Pago por transferencia bancaria',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
  {
    nombre: 'Cheque',
    descripcion: 'Pago con cheque',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
  {
    nombre: 'Vale Privado',
    descripcion: 'Vale de compra privado',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
  {
    nombre: 'Boleta de Pago',
    descripcion: 'Descuento por boleta de pago',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
  {
    nombre: 'Promedio (2 cuotas)',
    descripcion: 'Pago en 2 cuotas sin interés',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
  {
    nombre: 'Promedio (3 cuotas)',
    descripcion: 'Pago en 3 cuotas sin interés',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
  {
    nombre: 'Crédito Interno',
    descripcion: 'Crédito otorgado por la clínica',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
  {
    nombre: 'PayPal',
    descripcion: 'Pago por PayPal',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
  {
    nombre: 'Webpay',
    descripcion: 'Pago por Webpay',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
  {
    nombre: 'Efectivo a Domicilio',
    descripcion: 'Pago en efectivo a domicilio del cliente',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
  {
    nombre: 'Tarjeta de Crédito Diferida',
    descripcion: 'Pago con tarjeta diferida',
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: usuarioId,
    fechaHora_Crea: new Date(),
    usuarioModifica_id: null,
    fechaHora_Modifica: null,
  },
];

// Insertar datos
try {
  const result = database.cargoadicionals.insertMany(cargosAdicionales);
  console.log(`✅ ${result.insertedIds.length} Cargos adicionales importados correctamente`);
  console.log('IDs insertados:', result.insertedIds);
} catch (error) {
  console.error('❌ Error en la importación:', error.message);
}
