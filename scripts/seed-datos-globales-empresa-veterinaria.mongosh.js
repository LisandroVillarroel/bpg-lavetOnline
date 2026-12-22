const empresaId = ObjectId('69dda91034ad6e002d043b60');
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

const empresa = db.getCollection('empresas').findOne({ _id: empresaId });

if (!empresa) {
  printjson({
    error: true,
    mensaje: 'No se encontró la empresa',
  });
} else {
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

  const resultado = db.getCollection('empresas').updateOne(
    { _id: empresaId },
    {
      $set: {
        DatosGlobales: siguiente,
        fechaHora_modifica: new Date(),
      },
    },
  );

  printjson({
    matchedCount: resultado.matchedCount,
    modifiedCount: resultado.modifiedCount,
    empresaId,
    defaultsAplicados: defaults,
  });
}
