const mediosPagoPermitidos = ['efectivo', 'debito', 'credito', 'transferencia'];
const defaults = {
  ivaPorcentaje: 19,
  MedioPago: ['efectivo', 'debito', 'credito', 'transferencia'],
  Bancos: [
    'Banco de Chile',
    'BancoEstado',
    'Banco Santander',
    'BCI',
    'Banco Itaú',
    'Scotiabank',
    'Banco Falabella',
    'Banco Ripley',
    'Banco Consorcio',
    'Banco BICE',
    'Banco Security',
    'Banco Internacional',
    'Mercado Pago',
    'Tenpo',
    'MACHBANK',
    'Copec Pay',
    'Tapp',
    'Los Héroes Prepago',
    'Coopeuch',
  ],
};

const normalizeText = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const normalizeMedioPago = (value) => {
  const normalized = normalizeText(value);
  return mediosPagoPermitidos.includes(normalized) ? normalized : null;
};

const normalizeBancos = (value) =>
  Array.from(
    new Set(
      (Array.isArray(value) ? value : [])
        .map((item) => String(item ?? '').trim())
        .filter(Boolean),
    ),
  );

const empresaFiltro = {
  tipoEmpresa: { $in: ['Veterinaria', 'veterinaria'] },
  estadoEmpresa: { $in: ['Activo', 'Bloqueado'] },
};

const empresas = db.getCollection('empresas').find(empresaFiltro).toArray();
let empresasEvaluadas = 0;
let empresasActualizadas = 0;

for (const empresa of empresas) {
  empresasEvaluadas += 1;
  const datosGlobales = empresa.DatosGlobales ?? {};
  const iva = Number(datosGlobales.ivaPorcentaje);
  const mediosConfigurados = (Array.isArray(datosGlobales.MedioPago) ? datosGlobales.MedioPago : [])
    .map(normalizeMedioPago)
    .filter((item) => !!item);
  const bancosConfigurados = normalizeBancos(datosGlobales.Bancos);

  const siguiente = {
    ...datosGlobales,
    ivaPorcentaje: Number.isFinite(iva) ? Math.min(100, Math.max(0, iva)) : defaults.ivaPorcentaje,
    MedioPago: mediosConfigurados.length
      ? Array.from(new Set(mediosConfigurados))
      : defaults.MedioPago,
    Bancos: bancosConfigurados.length ? bancosConfigurados : defaults.Bancos,
  };

  const actualNormalizado = {
    ivaPorcentaje: Number.isFinite(Number(datosGlobales.ivaPorcentaje))
      ? Math.min(100, Math.max(0, Number(datosGlobales.ivaPorcentaje)))
      : null,
    MedioPago: (Array.isArray(datosGlobales.MedioPago) ? datosGlobales.MedioPago : [])
      .map(normalizeMedioPago)
      .filter((item) => !!item),
    Bancos: normalizeBancos(datosGlobales.Bancos),
  };

  const siguienteNormalizado = {
    ivaPorcentaje: siguiente.ivaPorcentaje,
    MedioPago: siguiente.MedioPago,
    Bancos: siguiente.Bancos,
  };

  if (JSON.stringify(actualNormalizado) === JSON.stringify(siguienteNormalizado)) {
    continue;
  }

  const resultado = db.getCollection('empresas').updateOne(
    { _id: empresa._id },
    {
      $set: {
        DatosGlobales: siguiente,
        fechaHora_modifica: new Date(),
      },
    },
  );

  if (resultado.modifiedCount > 0) {
    empresasActualizadas += 1;
  }
}

printjson({
  empresasEvaluadas,
  empresasActualizadas,
  defaultsAplicados: defaults,
});
