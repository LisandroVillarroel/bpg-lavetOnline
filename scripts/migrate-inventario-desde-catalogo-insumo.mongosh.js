const empresaIdInput = String(process.env.EMPRESA_ID ?? '').trim();
const empresaIdObjetivo = /^[a-f\d]{24}$/i.test(empresaIdInput) ? ObjectId(empresaIdInput) : null;

const ahora = new Date();

const normalizeText = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const empresasCollection = db.getCollection('empresas');
const tiposCollection = db.getCollection('tipocatalogoclinicos');
const catalogoCollection = db.getCollection('catalogoclinicos');
const categoriaInventarioCollection = db.getCollection('categoriainventarios');
const articuloInventarioCollection = db.getCollection('inventarios');
const inventarioLegacyCollection = db.getCollection('inventario');

const filtroEmpresas = empresaIdObjetivo
  ? { _id: empresaIdObjetivo }
  : {
      tipoEmpresa: { $in: ['Veterinaria', 'veterinaria'] },
      estadoEmpresa: { $in: ['Activo', 'Bloqueado'] },
    };

const empresas = empresasCollection
  .find(filtroEmpresas, { projection: { _id: 1, nombreEmpresa: 1 } })
  .toArray();

const resumen = {
  empresasEvaluadas: empresas.length,
  empresasConInsumos: 0,
  categoriasCreadas: 0,
  categoriasReactivadas: 0,
  articulosCreados: 0,
  articulosExistentes: 0,
  empresasSinTipoInsumo: [],
};

for (const empresa of empresas) {
  const empresaId = empresa._id;

  const tiposInsumo = tiposCollection
    .find({
      empresa_Id: empresaId,
      estado: 'Activo',
      $or: [{ codigo: 'INSUMO' }, { nombre: { $regex: /^insumos?$/i } }],
    })
    .toArray();

  if (!tiposInsumo.length) {
    resumen.empresasSinTipoInsumo.push({
      empresa_Id: empresaId,
      nombreEmpresa: empresa.nombreEmpresa ?? null,
    });
    continue;
  }

  const tipoIds = tiposInsumo.map((item) => item._id);
  const catalogoInsumos = catalogoCollection
    .find({
      empresa_Id: empresaId,
      estado: 'Activo',
      tipoCatalogoClinico_Id: { $in: tipoIds },
    })
    .toArray();

  if (!catalogoInsumos.length) {
    continue;
  }

  resumen.empresasConInsumos += 1;

  let categoriaInsumo = categoriaInventarioCollection.findOne({
    empresa_Id: empresaId,
    estado: 'Activo',
    nombre: { $regex: /^insumos?$/i },
  });

  if (!categoriaInsumo) {
    const categoriaBorrada = categoriaInventarioCollection.findOne({
      empresa_Id: empresaId,
      estado: 'Borrado',
      nombre: { $regex: /^insumos?$/i },
    });

    if (categoriaBorrada) {
      categoriaInventarioCollection.updateOne(
        { _id: categoriaBorrada._id },
        {
          $set: {
            estado: 'Activo',
            fechaHora_Modifica: ahora,
          },
        },
      );
      categoriaInsumo = categoriaInventarioCollection.findOne({ _id: categoriaBorrada._id });
      resumen.categoriasReactivadas += 1;
    } else {
      const insercionCategoria = categoriaInventarioCollection.insertOne({
        nombre: 'Insumo',
        descripcion: 'Insumos migrados desde Catalogo Clinico.',
        empresa_Id: empresaId,
        estado: 'Activo',
        fechaHora_Crea: ahora,
      });
      categoriaInsumo = categoriaInventarioCollection.findOne({ _id: insercionCategoria.insertedId });
      resumen.categoriasCreadas += 1;
    }
  }

  if (!categoriaInsumo?._id) {
    continue;
  }

  const inventarioLegacy = inventarioLegacyCollection
    .find({ empresa_Id: empresaId })
    .toArray()
    .reduce((acc, item) => {
      acc[String(item.insumo_Id)] = item;
      return acc;
    }, {});

  const articulosExistentes = articuloInventarioCollection
    .find({
      empresa_Id: empresaId,
      estado: 'Activo',
      categoriaInventario_Id: categoriaInsumo._id,
    })
    .toArray();

  const nombresExistentes = new Set(
    articulosExistentes.map((item) => normalizeText(item.nombreProducto)),
  );

  for (const insumo of catalogoInsumos) {
    const nombreProducto = String(insumo.nombre ?? '').trim();
    if (!nombreProducto) continue;

    const nombreNormalizado = normalizeText(nombreProducto);
    if (nombresExistentes.has(nombreNormalizado)) {
      resumen.articulosExistentes += 1;
      continue;
    }

    const legacy = inventarioLegacy[String(insumo._id)];
    const precio = Number(insumo.precio);
    const costoLegacy = Number(legacy?.costoUnitario);
    const stockLegacy = Number(legacy?.stock);
    const minimoLegacy = Number(legacy?.stockMinimo);

    articuloInventarioCollection.insertOne({
      categoriaInventario_Id: categoriaInsumo._id,
      nombreProducto,
      empresa_Id: empresaId,
      cantidad: Number.isFinite(stockLegacy) && stockLegacy >= 0 ? stockLegacy : 0,
      stockMinimo: Number.isFinite(minimoLegacy) && minimoLegacy >= 0 ? minimoLegacy : 0,
      costoUnitario:
        Number.isFinite(costoLegacy) && costoLegacy >= 0
          ? costoLegacy
          : Number.isFinite(precio) && precio >= 0
            ? precio
            : 0,
      precioVenta: Number.isFinite(precio) && precio >= 0 ? precio : 0,
      observacion: `Migrado desde Catalogo Clinico (${String(insumo.codigo ?? '-')}).`,
      estado: 'Activo',
      fechaHora_Crea: ahora,
    });

    nombresExistentes.add(nombreNormalizado);
    resumen.articulosCreados += 1;
  }
}

printjson(resumen);
