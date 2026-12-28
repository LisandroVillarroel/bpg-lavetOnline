require('dotenv/config');
const mongoose = require('mongoose');

const empresaIdInput = String(process.env.EMPRESA_ID ?? '').trim();
const empresaIdObjetivo = /^[a-f\d]{24}$/i.test(empresaIdInput)
  ? new mongoose.Types.ObjectId(empresaIdInput)
  : null;
const ahora = new Date();

const normalizeText = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

async function main() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGO_DB;
  const user = process.env.MONGO_USER;
  const pass = process.env.MONGO_PASS;
  const authSource = process.env.MONGO_AUTH_SOURCE;
  if (!uri || !dbName || !user || !pass || !authSource) {
    throw new Error('Faltan variables de entorno MongoDB para ejecutar la migración.');
  }

  await mongoose.connect(uri, {
    dbName,
    user,
    pass,
    authSource,
    autoIndex: false,
    maxPoolSize: 5,
  });

  const db = mongoose.connection.db;
  const empresasCollection = db.collection('empresas');
  const tiposCollection = db.collection('tipocatalogoclinicos');
  const catalogoCollection = db.collection('catalogoclinicos');
  const categoriaInventarioCollection = db.collection('categoriainventarios');
  const articuloInventarioCollection = db.collection('inventarios');
  const inventarioLegacyCollection = db.collection('inventario');

  const filtroEmpresas = empresaIdObjetivo
    ? { _id: empresaIdObjetivo }
    : {
        tipoEmpresa: { $in: ['Veterinaria', 'veterinaria'] },
        estadoEmpresa: { $in: ['Activo', 'Bloqueado'] },
      };

  const empresas = await empresasCollection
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

    const tiposInsumo = await tiposCollection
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
    const catalogoInsumos = await catalogoCollection
      .find({
        empresa_Id: empresaId,
        estado: 'Activo',
        tipoCatalogoClinico_Id: { $in: tipoIds },
      })
      .toArray();
    if (!catalogoInsumos.length) continue;

    resumen.empresasConInsumos += 1;

    let categoriaInsumo = await categoriaInventarioCollection.findOne({
      empresa_Id: empresaId,
      estado: 'Activo',
      nombre: { $regex: /^insumos?$/i },
    });

    if (!categoriaInsumo) {
      const categoriaBorrada = await categoriaInventarioCollection.findOne({
        empresa_Id: empresaId,
        estado: 'Borrado',
        nombre: { $regex: /^insumos?$/i },
      });
      if (categoriaBorrada) {
        await categoriaInventarioCollection.updateOne(
          { _id: categoriaBorrada._id },
          { $set: { estado: 'Activo', fechaHora_Modifica: ahora } },
        );
        categoriaInsumo = await categoriaInventarioCollection.findOne({ _id: categoriaBorrada._id });
        resumen.categoriasReactivadas += 1;
      } else {
        const insercionCategoria = await categoriaInventarioCollection.insertOne({
          nombre: 'Insumo',
          descripcion: 'Insumos migrados desde Catalogo Clinico.',
          empresa_Id: empresaId,
          estado: 'Activo',
          fechaHora_Crea: ahora,
        });
        categoriaInsumo = await categoriaInventarioCollection.findOne({
          _id: insercionCategoria.insertedId,
        });
        resumen.categoriasCreadas += 1;
      }
    }
    if (!categoriaInsumo?._id) continue;

    const inventarioLegacyList = await inventarioLegacyCollection.find({ empresa_Id: empresaId }).toArray();
    const inventarioLegacy = inventarioLegacyList.reduce((acc, item) => {
      acc[String(item.insumo_Id)] = item;
      return acc;
    }, {});

    const articulosExistentes = await articuloInventarioCollection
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

      await articuloInventarioCollection.insertOne({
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

  console.log(JSON.stringify(resumen, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await mongoose.disconnect();
    } catch (error) {
      console.error('Error cerrando conexion MongoDB:', error);
    }
  });
