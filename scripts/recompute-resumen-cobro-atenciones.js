require('dotenv').config();

const mongoose = require('mongoose');

const roundMoney = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
const toPositive = (value, fallback = 0) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return parsed > 0 ? parsed : 0;
};

const recomputarResumenCobro = (atencion) => {
  const resumenActual = atencion.resumenCobro || {};
  const pagos = Array.isArray(atencion.pagos) ? atencion.pagos : [];
  const total = roundMoney(toPositive(resumenActual.total, toPositive(atencion.valorTotal, 0)));
  const subtotal = roundMoney(toPositive(resumenActual.subtotal, total));

  const acumuladosHistorial = pagos.reduce(
    (acc, pago) => ({
      pagado: roundMoney(acc.pagado + toPositive(pago?.totalPagado, 0)),
      descuentoTotal: roundMoney(acc.descuentoTotal + toPositive(pago?.descuentoMonto, 0)),
    }),
    { pagado: 0, descuentoTotal: 0 },
  );

  const pagado = pagos.length
    ? acumuladosHistorial.pagado
    : roundMoney(toPositive(resumenActual.pagado, 0));
  const descuentoTotal = pagos.length
    ? acumuladosHistorial.descuentoTotal
    : roundMoney(toPositive(resumenActual.descuentoTotal, 0));
  const saldo = roundMoney(Math.max(0, total - descuentoTotal - pagado));
  const estadoCobro = total > 0 && saldo <= 0 ? 'Pagado' : pagado > 0 ? 'Parcial' : 'Pendiente';

  return {
    subtotal,
    descuentoTotal,
    total,
    pagado,
    saldo,
    estadoCobro,
  };
};

async function main() {
  const { MONGODB_URI, MONGO_DB, MONGO_USER, MONGO_PASS, MONGO_AUTH_SOURCE } = process.env;

  if (!MONGODB_URI || !MONGO_DB || !MONGO_USER || !MONGO_PASS || !MONGO_AUTH_SOURCE) {
    throw new Error('Faltan variables de entorno de MongoDB');
  }

  const empresaId = process.env.EMPRESA_ID || process.argv[2] || '';

  await mongoose.connect(MONGODB_URI, {
    dbName: MONGO_DB,
    user: MONGO_USER,
    pass: MONGO_PASS,
    authSource: MONGO_AUTH_SOURCE,
  });

  try {
    const collection = mongoose.connection.collection('atenciones');
    const query = { estado: 'Activo', ...(empresaId ? { empresa_Id: new mongoose.Types.ObjectId(empresaId) } : {}) };
    const cursor = collection.find(query, { projection: { resumenCobro: 1, valorTotal: 1, pagos: 1 } });

    let revisadas = 0;
    let actualizadas = 0;

    while (await cursor.hasNext()) {
      const atencion = await cursor.next();
      if (!atencion?._id) continue;

      revisadas += 1;
      const resumenNuevo = recomputarResumenCobro(atencion);
      const resumenActual = atencion.resumenCobro || {};

      const hayCambios =
        roundMoney(resumenActual.subtotal) !== resumenNuevo.subtotal ||
        roundMoney(resumenActual.descuentoTotal) !== resumenNuevo.descuentoTotal ||
        roundMoney(resumenActual.total) !== resumenNuevo.total ||
        roundMoney(resumenActual.pagado) !== resumenNuevo.pagado ||
        roundMoney(resumenActual.saldo) !== resumenNuevo.saldo ||
        String(resumenActual.estadoCobro || '') !== resumenNuevo.estadoCobro;

      if (!hayCambios) continue;

      await collection.updateOne(
        { _id: atencion._id },
        { $set: { resumenCobro: resumenNuevo, fechaHora_Modifica: new Date() } },
      );
      actualizadas += 1;
    }

    console.log(`Atenciones revisadas: ${revisadas}`);
    console.log(`Atenciones actualizadas: ${actualizadas}`);
    if (empresaId) {
      console.log(`Filtro por empresa aplicado: ${empresaId}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error('Error al recalcular resumenCobro de atenciones:', error);
  process.exit(1);
});
