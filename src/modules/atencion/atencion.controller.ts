import { createHash } from 'crypto';
import type { Request, Response } from 'express';
import fs from 'fs/promises';
import { Types } from 'mongoose';
import type { ClientSession } from 'mongoose';
import path from 'path';

import Atencion from './atencion.model';
import { getVeterinaryAccess, isAllowedCompany } from '../../core/utils/veterinary-access';
import CargoAdicional from '../cargo-adicional/cargo-adicional.model';
import CatalogoClinico from '../catalogo-clinico/catalogo-clinico.model';
import Empresa from '../empresa/empresa.model';
import Examen from '../examen/examen.model';
import Ficha from '../ficha/ficha.model';
import ArticuloInventario from '../inventario/articulo-inventario.model';
import CategoriaInventario from '../inventario/categoria-inventario.model';
import Inventario from '../inventario/inventario.model';
import MovimientoArticulo from '../inventario/movimiento-articulo.model';
import MovimientoInventario from '../inventario/movimiento-inventario.model';
import Medicamento from '../medicamento/medicamento.model';
import Procedimiento from '../procedimiento/procedimiento.model';
import TipoAtencion from '../tipo-atencion/tipo-atencion.model';
import { UserModel } from '../user/user.model';

const buildResponse = <T>(
  overrides?: Partial<{ error: boolean; data: T | null; codigo: number; mensaje: string }>,
) => ({
  error: false,
  data: null,
  codigo: 200,
  mensaje: 'ok',
  ...overrides,
});

const atencionPopulate = [
  {
    path: 'ficha_Id',
    select: 'nombre especie_Id raza_Id tutor_Id',
    populate: [
      {
        path: 'tutor_Id',
        select: 'nombres apellidoPaterno apellidoMaterno',
      },
      {
        path: 'especie_Id',
        select: 'nombre',
      },
    ],
  },
  {
    path: 'procedimientos.procedimiento_Id',
    select: 'nombre precio',
  },
  {
    path: 'tipoAtencion_Id',
    select: 'nombre',
  },
  {
    path: 'recetas.medicamento_Id',
    select: 'nombre precio',
  },
  {
    path: 'cobros.cargoAdicional_Id',
    select: 'nombre',
  },
  {
    path: 'pagos.usuarioCrea_id',
    select: 'nombres apellidoPaterno apellidoMaterno',
  },
  {
    path: 'documentosClinicos.emitidoPor_id',
    select: 'nombres apellidoPaterno apellidoMaterno',
  },
];

type AtencionProcedimientoPayload = {
  procedimiento_Id?: string;
  nombre?: string;
  cantidad?: number;
  precioUnitario?: number;
};

type AtencionRecetaPayload = {
  medicamento_Id?: string;
  medicamento?: string;
  dosis?: string;
  frecuencia?: string;
  duracionDias?: number;
  cantidad?: number;
  cantidadEntregada?: number | null;
  precioUnitario?: number;
};

type AtencionCobroPayload = {
  cargoAdicional_Id?: string;
  tipo?: string;
  descripcion?: string;
  cantidad?: number;
  precioUnitario?: number;
  descuento?: number;
};

type AtencionExamenPayload = {
  examen_Id?: string;
  nombre?: string;
  estado?: string;
  resultado?: string;
};

type TipoAtencionPayload = {
  tipoAtencion_Id?: string;
  tipoAtencion?: string;
};

type RegistrarPagoPayload = {
  medioPago?: string;
  numeroDocumento?: string;
  descuentoTipo?: 'ninguno' | 'porcentaje' | 'monto';
  descuentoValor?: number;
  datosTransaccionales?: {
    autorizacion?: string;
    referencia?: string;
    banco?: string;
    comprobante?: string;
  };
};

type EmitirDocumentoPayload = {
  tipo?: 'RECETA_INDICACIONES';
  nombreArchivo?: string;
  mimeType?: string;
  contenidoBase64?: string;
  destinatarioEmail?: string;
};

const roundMoney = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

const toNumber = (value: unknown, fallback = 0): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toPositive = (value: unknown, fallback = 0): number => {
  const parsed = toNumber(value, fallback);
  return parsed > 0 ? parsed : 0;
};

const toPositiveOrDefault = (value: unknown, fallback = 1): number => {
  const parsed = toNumber(value, fallback);
  return parsed > 0 ? parsed : fallback;
};

const normalizeString = (value: unknown): string => String(value ?? '').trim();
const parseIsoDateOnly = (value: unknown): Date | null => {
  const raw = normalizeString(value);
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const parsed = new Date(`${raw}T00:00:00.000`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};
const mediosPagoBase = ['efectivo', 'debito', 'credito', 'transferencia'] as const;
const mediosPagoConDocumento = new Set(['debito', 'credito', 'transferencia']);
const numeroDocumentoPattern = /^[A-Za-z0-9_/-]{6,30}$/;

const normalizePaymentToken = (value: unknown): string =>
  normalizeString(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const normalizeLooseText = (value: unknown): string =>
  normalizeString(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, ' ');

const cleanOptionalText = (value: unknown): string | undefined => {
  const cleaned = normalizeString(value);
  return cleaned ? cleaned : undefined;
};
const documentoMimeTypePdf = 'application/pdf';
const tipoDocumentoRecetaIndicaciones = 'RECETA_INDICACIONES';
const uploadsRootPath = path.join(__dirname, '..', '..', '..', 'uploads');
const documentosAtencionRootPath = path.join(uploadsRootPath, 'atenciones-documentos');
const normalizeDocumentName = (value: unknown): string =>
  normalizeString(value)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
const decodeBase64Content = (value: unknown): Buffer | null => {
  const raw = normalizeString(value);
  if (!raw) return null;
  const cleaned = raw.includes(',') ? raw.split(',').pop() ?? '' : raw;
  if (!cleaned || cleaned.length % 4 === 1 || /[^A-Za-z0-9+/=]/.test(cleaned)) return null;
  try {
    const parsed = Buffer.from(cleaned, 'base64');
    return parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
};
const obtenerBaseUrlApi = (req: Request): string => {
  const host = normalizeString(req.get('host'));
  if (!host) return '';
  return `${req.protocol}://${host}`;
};

class InsumoInvalido extends Error {}

type InsumoAtencion = {
  articuloInventario_Id?: Types.ObjectId | string | null;
  insumo_Id?: Types.ObjectId | string | null;
  nombre?: string | null;
  cantidad?: number | null;
  costoUnitario?: number | null;
};

async function prepararInsumos(
  items: unknown,
  empresaId: string,
  anteriores: InsumoAtencion[] = [],
) {
  if (items === undefined) return anteriores;
  if (!Array.isArray(items)) throw new InsumoInvalido('Lista de insumos inválida.');
  const ids = items.map((item) => normalizeString(item?.articuloInventario_Id)).filter(Boolean);
  if (ids.some((id) => !Types.ObjectId.isValid(id))) {
    throw new InsumoInvalido('Selecciona un artículo válido de Inventario.');
  }
  const categorias = await CategoriaInventario.find({ empresa_Id: empresaId, estado: 'Activo' })
    .select('_id nombre')
    .lean();
  const categoriaInsumosIds = new Set(
    categorias
      .filter((categoria) => /^(insumo|insumos)$/.test(normalizePaymentToken(categoria.nombre)))
      .map((categoria) => String(categoria._id)),
  );
  if (!categoriaInsumosIds.size) {
    throw new InsumoInvalido(
      'No existe una categoría "Insumos" activa en Inventario. Configura la categoría antes de registrar atención.',
    );
  }
  const articulos = ids.length
    ? await ArticuloInventario.find({
        _id: { $in: ids },
        empresa_Id: empresaId,
        categoriaInventario_Id: { $in: Array.from(categoriaInsumosIds) },
        estado: 'Activo',
      }).lean()
    : [];
  const historicos = anteriores.filter((item) => item.insumo_Id && !item.articuloInventario_Id);
  return items.map((item): InsumoAtencion => {
    const id = normalizeString(item?.articuloInventario_Id);
    const cantidad = Number(item?.cantidad);
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      throw new InsumoInvalido('La cantidad del insumo debe ser mayor que cero.');
    }
    if (!id) {
      const index = historicos.findIndex(
        (prev) => String(prev.insumo_Id) === item.insumo_Id && prev.cantidad === cantidad,
      );
      if (index < 0)
        throw new InsumoInvalido('Selecciona un artículo de Inventario para cada insumo.');
      return historicos.splice(index, 1)[0];
    }
    const articulo = articulos.find((a) => String(a._id) === id);
    if (!articulo)
      throw new InsumoInvalido(
        'El insumo debe estar activo en Inventario y asociado a la categoría Insumos. Vuelve a seleccionarlo.',
      );
    const anterior = anteriores.find((prev) => String(prev.articuloInventario_Id) === id);
    return {
      articuloInventario_Id: articulo._id,
      nombre: articulo.nombreProducto,
      cantidad,
      costoUnitario: anterior?.costoUnitario ?? articulo.precioVenta,
    };
  });
}

async function guardarConStock<T>(
  anteriores: InsumoAtencion[],
  nuevos: InsumoAtencion[],
  empresaId: string,
  atencionId: unknown,
  usuarioId: string,
  guardar: (session?: ClientSession) => Promise<T>,
) {
  if (!anteriores.length && !nuevos.length) return guardar();
  const cambios = new Map<string, number>();
  const historicos = new Set<string>();
  for (const [items, signo] of [
    [anteriores, -1],
    [nuevos, 1],
  ] as const) {
    for (const item of items) {
      if (item.articuloInventario_Id) {
        const id = String(item.articuloInventario_Id);
        cambios.set(id, (cambios.get(id) ?? 0) + signo * (item.cantidad ?? 1));
      } else if (item.insumo_Id) {
        historicos.add(String(item.insumo_Id));
      }
    }
  }
  return Atencion.db
    .transaction(async (session) => {
      for (const [id, diferencia] of cambios) {
        if (!diferencia) continue;
        const articulo = await ArticuloInventario.findOneAndUpdate(
          {
            _id: id,
            empresa_Id: empresaId,
            estado: 'Activo',
            ...(diferencia > 0 ? { cantidad: { $gte: diferencia } } : {}),
          },
          {
            $inc: { cantidad: -diferencia },
            usuarioModifica_id: usuarioId,
            fechaHora_Modifica: new Date(),
          },
          { new: false, session },
        );
        if (!articulo) {
          const item = nuevos.find((i) => String(i.articuloInventario_Id) === id);
          throw new InsumoInvalido(
            `Inventario no disponible o stock insuficiente para ${item?.nombre ?? 'el insumo'}. Revisa Inventario.`,
          );
        }
        await MovimientoArticulo.create(
          [
            {
              articuloInventario_Id: articulo._id,
              empresa_Id: empresaId,
              atencion_Id: atencionId,
              tipo: diferencia > 0 ? 'Salida' : 'Entrada',
              cantidad: Math.abs(diferencia),
              cantidadAnterior: articulo.cantidad,
              cantidadPosterior: articulo.cantidad - diferencia,
              motivo: 'Atención veterinaria',
              usuarioCrea_id: usuarioId,
            },
          ],
          { session },
        );
      }
      // Las ediciones antiguas pudieron guardar la atención aunque fallara la salida.
      for (const insumoId of historicos) {
        const total = (items: InsumoAtencion[]) =>
          items.reduce(
            (suma, item) =>
              String(item.insumo_Id) === insumoId ? suma + (item.cantidad ?? 1) : suma,
            0,
          );
        const retirados = total(anteriores) - total(nuevos);
        if (retirados <= 0) continue;
        const movimientos = await MovimientoInventario.find({
          empresa_Id: empresaId,
          atencion_Id: atencionId,
          insumo_Id: insumoId,
          origen: 'ATENCION',
        })
          .session(session)
          .lean();
        const saldo = movimientos.reduce(
          (suma, mov) => suma + (mov.tipo === 'Salida' ? mov.cantidad : -mov.cantidad),
          0,
        );
        const cantidad = Math.min(retirados, saldo);
        if (cantidad <= 0) continue;
        await devolverInsumoHistorico(
          insumoId,
          cantidad,
          empresaId,
          atencionId,
          usuarioId,
          session,
        );
      }
      const resultado = await guardar(session);
      if (!resultado)
        throw new InsumoInvalido('La atención cambió. Vuelve a abrirla antes de guardar.');
      return resultado;
    })
    .catch((error: unknown) => {
      if (error instanceof Error && 'code' in error && error.code === 20) {
        throw new InsumoInvalido(
          'El servidor MongoDB debe admitir transacciones para guardar insumos. Contacta al administrador.',
        );
      }
      throw error;
    });
}

async function devolverInsumoHistorico(
  insumoId: string,
  cantidad: number,
  empresaId: string,
  atencionId: unknown,
  usuarioId: string,
  session: ClientSession,
) {
  const inventario = await Inventario.findOneAndUpdate(
    { empresa_Id: empresaId, insumo_Id: insumoId, estado: 'Activo' },
    {
      $inc: { stock: cantidad },
      $set: {
        usuarioModifica_id: new Types.ObjectId(usuarioId),
        fechaHora_Modifica: new Date(),
      },
    },
    { new: false, session },
  );
  if (!inventario)
    throw new InsumoInvalido('No se pudo devolver el insumo al inventario histórico.');
  const stockAnterior = inventario.stock;
  const stockPosterior = stockAnterior + cantidad;
  await MovimientoInventario.create(
    [
      {
        inventario_Id: inventario._id,
        insumo_Id: insumoId,
        empresa_Id: empresaId,
        atencion_Id: atencionId,
        origen: 'ATENCION',
        tipo: 'Entrada',
        cantidad,
        stockAnterior,
        stockPosterior,
        costoUnitario: inventario.costoUnitario,
        usuarioCrea_id: usuarioId,
      },
    ],
    { session },
  );
}

async function construirCampoClinico(
  id: unknown,
  texto: unknown,
  tipo: 'MOTIVO_CONSULTA' | 'DIAGNOSTICO',
  empresaId: string,
) {
  const catalogoId = normalizeString(id);
  const registro = catalogoId
    ? await CatalogoClinico.findOne({
        _id: catalogoId,
        tipo,
        empresa_Id: empresaId,
        estado: 'Activo',
      })
        .select('_id nombre')
        .lean()
    : null;

  return {
    id: registro?._id ? String(registro._id) : undefined,
    texto: normalizeString(registro?.nombre) || normalizeString(texto),
  };
}

async function construirSnapshotClinico(fichaId: unknown, profesionalId: unknown) {
  const ficha = await Ficha.findById(fichaId)
    .populate('tutor_Id', 'nombres apellidoPaterno apellidoMaterno rutUsuario')
    .populate('especie_Id', 'nombre')
    .populate('raza_Id', 'nombre')
    .lean();
  if (!ficha) {
    return undefined;
  }

  const tutor = ficha.tutor_Id as unknown as Record<string, unknown>;
  const especie = ficha.especie_Id as unknown as Record<string, unknown>;
  const raza = ficha.raza_Id as unknown as Record<string, unknown>;
  const profesional = profesionalId
    ? await UserModel.findById(profesionalId)
        .select('nombres apellidoPaterno apellidoMaterno')
        .lean()
    : null;

  return {
    mascota: {
      id: ficha._id,
      nombre: ficha.nombre,
      especie: normalizeString(especie?.nombre),
      raza: normalizeString(raza?.nombre),
    },
    tutor: {
      id: tutor?._id,
      nombre: [tutor?.nombres, tutor?.apellidoPaterno, tutor?.apellidoMaterno]
        .filter(Boolean)
        .join(' '),
      rut: normalizeString(tutor?.rutUsuario),
    },
    ...(profesional
      ? {
          profesional: {
            id: profesional._id,
            nombre: [profesional.nombres, profesional.apellidoPaterno, profesional.apellidoMaterno]
              .filter(Boolean)
              .join(' '),
          },
        }
      : {}),
  };
}

class TipoAtencionInvalido extends Error {}

async function construirTipoAtencion(payload: TipoAtencionPayload, empresaId: string) {
  const tipoAtencionId = normalizeString(payload.tipoAtencion_Id);
  const tipoAtencionTexto = normalizeString(payload.tipoAtencion);

  const tipoAtencionCatalogo = await TipoAtencion.findOne({
    ...(tipoAtencionId ? { _id: tipoAtencionId } : { nombre: tipoAtencionTexto }),
    empresa_Id: empresaId,
    estado: 'Activo',
  })
    .select('_id nombre tarifaBase')
    .lean();

  if (!tipoAtencionCatalogo) {
    throw new TipoAtencionInvalido('Selecciona un tipo de atención activo de la empresa');
  }

  return {
    tipoAtencion_Id: String(tipoAtencionCatalogo._id),
    tipoAtencion: normalizeString(tipoAtencionCatalogo.nombre),
    tarifaBase: tipoAtencionCatalogo.tarifaBase ?? 0,
  };
}

const calcularSubtotalVacunas = (vacunas: unknown): number => {
  if (!Array.isArray(vacunas)) {
    return 0;
  }

  return roundMoney(
    vacunas.reduce((total, vacuna) => {
      const costo = toPositive((vacuna as Record<string, unknown>)?.costo, 0);
      return total + costo;
    }, 0),
  );
};

const calcularSubtotalInsumos = (insumos: unknown): number => {
  if (!Array.isArray(insumos)) {
    return 0;
  }

  return roundMoney(
    insumos.reduce((total, insumo) => {
      const cantidad = toPositiveOrDefault((insumo as Record<string, unknown>)?.cantidad, 1);
      const costoUnitario = toPositive((insumo as Record<string, unknown>)?.costoUnitario, 0);
      return total + cantidad * costoUnitario;
    }, 0),
  );
};

async function construirExamenes(examenesPayload: unknown, empresaId: string) {
  const examenes = Array.isArray(examenesPayload)
    ? (examenesPayload as AtencionExamenPayload[])
    : [];
  const ids = Array.from(
    new Set(examenes.map((item) => normalizeString(item.examen_Id)).filter(Boolean)),
  );
  const catalogo = ids.length
    ? await Examen.find({ _id: { $in: ids }, empresa_Id: empresaId, estado: 'Activo' })
        .select('_id nombre precio')
        .lean()
    : [];
  const mapa = new Map(catalogo.map((item) => [String(item._id), item]));
  return examenes
    .map((item) => {
      const id = normalizeString(item.examen_Id);
      const examen = mapa.get(id);
      return {
        ...(id ? { examen_Id: id } : {}),
        nombre: normalizeString(item.nombre) || normalizeString(examen?.nombre),
        estado: normalizeString(item.estado) || 'Pendiente',
        resultado: normalizeString(item.resultado),
        precio: toPositive(examen?.precio, 0),
      };
    })
    .filter((item) => !!item.nombre);
}

async function construirProcedimientos(
  procedimientosPayload: unknown,
  empresaId: string,
): Promise<
  Array<{
    procedimiento_Id?: string;
    nombre: string;
    cantidad: number;
    precioUnitario: number;
    subtotal: number;
  }>
> {
  const procedimientos = Array.isArray(procedimientosPayload)
    ? (procedimientosPayload as AtencionProcedimientoPayload[])
    : [];

  const procedimientoIds = Array.from(
    new Set(
      procedimientos
        .map((item) => normalizeString(item.procedimiento_Id))
        .filter((procedimientoId) => !!procedimientoId),
    ),
  );

  const catalogo = procedimientoIds.length
    ? await Procedimiento.find({
        _id: { $in: procedimientoIds },
        empresa_Id: empresaId,
        estado: 'Activo',
      })
        .select('_id nombre precio')
        .lean()
    : [];

  const catalogoMap = new Map(
    catalogo.map((item) => [String(item._id), { nombre: item.nombre, precio: item.precio }]),
  );

  return procedimientos
    .map((item) => {
      const procedimientoId = normalizeString(item.procedimiento_Id);
      const procedCatalogo = catalogoMap.get(procedimientoId);
      const nombre =
        normalizeString(item.nombre) || normalizeString(procedCatalogo?.nombre) || 'Procedimiento';
      const cantidad = toPositiveOrDefault(item.cantidad, 1);
      const precioUnitario = toPositive(item.precioUnitario, toPositive(procedCatalogo?.precio, 0));
      const subtotal = roundMoney(cantidad * precioUnitario);

      return {
        ...(procedimientoId ? { procedimiento_Id: procedimientoId } : {}),
        nombre,
        cantidad,
        precioUnitario,
        subtotal,
      };
    })
    .filter((item) => !!item.nombre || !!item.procedimiento_Id);
}

class EntregaRecetaInvalida extends Error {}

async function construirRecetas(
  recetasPayload: unknown,
  empresaId: string,
  esEdicion = false,
): Promise<
  Array<{
    medicamento_Id?: string;
    medicamento: string;
    dosis: string;
    frecuencia: string;
    duracionDias: number;
    cantidad: number;
    cantidadEntregada: number | null;
    precioUnitario: number;
    subtotal: number;
  }>
> {
  const recetas = Array.isArray(recetasPayload) ? (recetasPayload as AtencionRecetaPayload[]) : [];
  const medicamentoIds = Array.from(
    new Set(recetas.map((item) => normalizeString(item.medicamento_Id)).filter(Boolean)),
  );
  const catalogo = medicamentoIds.length
    ? await Medicamento.find({
        _id: { $in: medicamentoIds },
        empresa_Id: empresaId,
        estado: 'Activo',
      })
        .select('_id nombre precio')
        .lean()
    : [];
  const catalogoMap = new Map(
    catalogo.map((item) => [String(item._id), { nombre: item.nombre, precio: item.precio }]),
  );

  return recetas
    .map((item) => {
      const medicamentoId = normalizeString(item.medicamento_Id);
      const medicamentoCatalogo = catalogoMap.get(medicamentoId);
      const medicamento =
        normalizeString(item.medicamento) || normalizeString(medicamentoCatalogo?.nombre);
      const dosis = normalizeString(item.dosis);
      const frecuencia = normalizeString(item.frecuencia);
      const duracionDias = Math.max(0, Math.round(toNumber(item.duracionDias, 0)));
      const cantidad = toPositiveOrDefault(item.cantidad, 1);
      if (esEdicion && item.cantidadEntregada === undefined) {
        throw new EntregaRecetaInvalida('Actualiza el formulario para confirmar la entrega de medicamentos');
      }
      const cantidadEntregada = item.cantidadEntregada ?? null;
      if (cantidadEntregada !== null && (!Number.isFinite(cantidadEntregada) ||
          cantidadEntregada <= 0 || cantidadEntregada > cantidad)) {
        throw new EntregaRecetaInvalida('La cantidad entregada debe ser mayor que cero y no superar la recetada');
      }
      const precioUnitario = toPositive(
        item.precioUnitario,
        toPositive(medicamentoCatalogo?.precio, 0),
      );
      const subtotal = roundMoney((cantidadEntregada ?? 0) * precioUnitario);

      return {
        ...(medicamentoId ? { medicamento_Id: medicamentoId } : {}),
        medicamento,
        dosis,
        frecuencia,
        duracionDias,
        cantidad,
        cantidadEntregada,
        precioUnitario,
        subtotal,
      };
    })
    .filter((item) => !!item.medicamento || item.subtotal > 0);
}

async function construirCobros(
  cobrosPayload: unknown,
  empresaId: string,
): Promise<
  Array<{
    cargoAdicional_Id?: string;
    tipo: string;
    descripcion: string;
    cantidad: number;
    precioUnitario: number;
    descuento: number;
    subtotal: number;
  }>
> {
  const cobros = Array.isArray(cobrosPayload) ? (cobrosPayload as AtencionCobroPayload[]) : [];
  const cargoAdicionalIds = Array.from(
    new Set(
      cobros
        .map((item) => normalizeString(item.cargoAdicional_Id))
        .filter(Boolean),
    ),
  );
  const catalogo = cargoAdicionalIds.length
    ? await CargoAdicional.find({
        _id: { $in: cargoAdicionalIds },
        empresa_Id: empresaId,
        estado: 'Activo',
      })
        .select('_id nombre')
        .lean()
    : [];
  const catalogoMap = new Map(catalogo.map((item) => [String(item._id), item.nombre]));

  return cobros
    .map((item) => {
      const cargoAdicionalId = normalizeString(item.cargoAdicional_Id);
      const tipo =
        normalizeString(item.tipo) ||
        normalizeString(catalogoMap.get(cargoAdicionalId)) ||
        'Servicio';
      const descripcion = normalizeString(item.descripcion);
      const cantidad = toPositiveOrDefault(item.cantidad, 1);
      const precioUnitario = toPositive(item.precioUnitario, 0);
      const descuento = toPositive(item.descuento, 0);
      const bruto = roundMoney(cantidad * precioUnitario);
      const subtotal = roundMoney(Math.max(0, bruto - descuento));

      return {
        ...(cargoAdicionalId ? { cargoAdicional_Id: cargoAdicionalId } : {}),
        tipo,
        descripcion,
        cantidad,
        precioUnitario,
        descuento,
        subtotal,
      };
    })
    .filter((item) => !!item.descripcion || item.subtotal > 0 || item.descuento > 0);
}

function construirResumenCobro(payload: {
  tarifaBase: number;
  vacunas: unknown;
  insumos: unknown;
  procedimientos: Array<{ subtotal: number }>;
  recetas: Array<{ subtotal: number }>;
  examenes: Array<{ precio: number }>;
  cobros: Array<{ cantidad: number; precioUnitario: number; descuento: number }>;
  pagado: unknown;
}) {
  const subtotalVacunas = calcularSubtotalVacunas(payload.vacunas);
  const subtotalInsumos = calcularSubtotalInsumos(payload.insumos);
  const subtotalProcedimientos = roundMoney(
    payload.procedimientos.reduce((total, item) => total + toPositive(item.subtotal, 0), 0),
  );
  const subtotalRecetas = roundMoney(
    payload.recetas.reduce((total, item) => total + toPositive(item.subtotal, 0), 0),
  );
  const subtotalExamenes = roundMoney(
    payload.examenes.reduce((total, item) => total + toPositive(item.precio, 0), 0),
  );
  const subtotalCobrosBruto = roundMoney(
    payload.cobros.reduce(
      (total, item) => total + toPositive(item.cantidad, 0) * toPositive(item.precioUnitario, 0),
      0,
    ),
  );
  const descuentoTotal = roundMoney(
    payload.cobros.reduce((total, item) => total + toPositive(item.descuento, 0), 0),
  );
  const subtotal = roundMoney(
    payload.tarifaBase + subtotalVacunas +
      subtotalInsumos +
      subtotalProcedimientos +
      subtotalRecetas +
      subtotalExamenes +
      subtotalCobrosBruto,
  );
  const total = roundMoney(Math.max(0, subtotal - descuentoTotal));
  const pagado = toPositive(payload.pagado, 0);
  const saldo = roundMoney(Math.max(0, total - pagado));
  const estadoCobro =
    pagado >= total && total > 0 ? 'Pagado' : pagado > 0 ? 'Parcial' : 'Pendiente';

  return {
    subtotal,
    descuentoTotal,
    total,
    pagado,
    saldo,
    estadoCobro,
  };
}

const calcularAcumuladosPagos = (pagos: unknown): { pagado: number; descuentoTotal: number } => {
  const pagosLista = Array.isArray(pagos) ? pagos : [];
  return pagosLista.reduce(
    (acumulado, pago) => {
      const current = typeof pago === 'object' && pago ? (pago as Record<string, unknown>) : {};
      return {
        pagado: roundMoney(acumulado.pagado + toPositive(current.totalPagado, 0)),
        descuentoTotal: roundMoney(acumulado.descuentoTotal + toPositive(current.descuentoMonto, 0)),
      };
    },
    { pagado: 0, descuentoTotal: 0 },
  );
};

const recomputarResumenCobroConHistorial = (
  resumenCobro: unknown,
  valorTotal: unknown,
  pagos: unknown,
): {
  subtotal: number;
  descuentoTotal: number;
  total: number;
  pagado: number;
  saldo: number;
  estadoCobro: 'Pendiente' | 'Parcial' | 'Pagado';
} => {
  const resumen = typeof resumenCobro === 'object' && resumenCobro
    ? (resumenCobro as Record<string, unknown>)
    : {};

  const total = roundMoney(toPositive(resumen.total, toPositive(valorTotal, 0)));
  const subtotal = roundMoney(toPositive(resumen.subtotal, total));
  const acumuladosHistorial = calcularAcumuladosPagos(pagos);
  const tieneHistorialPagos = Array.isArray(pagos) && pagos.length > 0;
  const pagado = roundMoney(
    tieneHistorialPagos ? acumuladosHistorial.pagado : toPositive(resumen.pagado, 0),
  );
  const descuentoTotal = roundMoney(
    tieneHistorialPagos
      ? acumuladosHistorial.descuentoTotal
      : toPositive(resumen.descuentoTotal, 0),
  );
  const saldo = roundMoney(Math.max(0, total - descuentoTotal - pagado));
  const estadoCobro: 'Pendiente' | 'Parcial' | 'Pagado' = total > 0 && saldo <= 0
    ? 'Pagado'
    : pagado > 0
      ? 'Parcial'
      : 'Pendiente';

  return {
    subtotal,
    descuentoTotal,
    total,
    pagado,
    saldo,
    estadoCobro,
  };
};

export async function obtenerAtencionesPorEmpresa(req: Request, res: Response) {
  try {
    const { empresaId } = req.params;
    const estadoCobroQuery = normalizeString(req.query.estadoCobro);
    const fechaDesde = parseIsoDateOnly(req.query.fechaDesde);
    const fechaHasta = parseIsoDateOnly(req.query.fechaHasta);
    const access = await getVeterinaryAccess(req);
    if (!access || !isAllowedCompany(access, empresaId)) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Empresa no autorizada' }));
    }
    const filtro = {
      estado: 'Activo',
      empresa_Id: empresaId,
      ...(access.esTutor ? { tutor_Id: access.userId } : {}),
      ...(fechaDesde || fechaHasta
        ? {
            fechaAtencion: {
              ...(fechaDesde ? { $gte: fechaDesde } : {}),
              ...(fechaHasta
                ? {
                    $lte: new Date(
                      fechaHasta.getFullYear(),
                      fechaHasta.getMonth(),
                      fechaHasta.getDate(),
                      23,
                      59,
                      59,
                      999,
                    ),
                  }
                : {}),
            },
          }
        : {}),
    };
    const atenciones = await Atencion.find(filtro)
      .populate({
        path: 'ficha_Id',
        match: access.esTutor ? { tutor_Id: access.userId } : {},
      })
      .populate(atencionPopulate)
      .sort({ fechaAtencion: -1 });
    const atencionesNormalizadas = atenciones.map((atencion) => {
      const current = atencion.toObject();
      return {
        ...current,
        resumenCobro: recomputarResumenCobroConHistorial(
          current.resumenCobro,
          current.valorTotal,
          current.pagos,
        ),
      };
    });
    const estadoCobroNormalizado = normalizePaymentToken(estadoCobroQuery);
    const atencionesFiltradas = atencionesNormalizadas.filter((atencion) => {
      const estadoCobro = atencion.resumenCobro?.estadoCobro ?? 'Pendiente';
      if (!estadoCobroNormalizado || estadoCobroNormalizado === 'todos') return true;
      if (estadoCobroNormalizado === 'nopagado') {
        return estadoCobro !== 'Pagado';
      }
      if (estadoCobroNormalizado === 'pendiente') return estadoCobro === 'Pendiente';
      if (estadoCobroNormalizado === 'parcial') return estadoCobro === 'Parcial';
      if (estadoCobroNormalizado === 'pagado') return estadoCobro === 'Pagado';
      return true;
    });

    return res.status(200).json(
      buildResponse({
        data: atencionesFiltradas,
        mensaje: 'Atenciones obtenidas correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al obtener atenciones',
      }),
    );
  }
}

export async function obtenerAtencionesPorFicha(req: Request, res: Response) {
  try {
    const { fichaId } = req.params;
    const access = await getVeterinaryAccess(req);
    const ficha = await Ficha.findById(fichaId).select('empresa_Id tutor_Id').lean();
    if (
      !access ||
      !ficha ||
      !isAllowedCompany(access, String(ficha.empresa_Id)) ||
      (access.esTutor && String(ficha.tutor_Id) !== access.userId)
    ) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Ficha no autorizada' }));
    }
    const filtro = { estado: 'Activo', ficha_Id: fichaId };
    const atenciones = await Atencion.find(filtro)
      .populate(atencionPopulate)
      .sort({ fechaAtencion: -1 });
    const atencionesNormalizadas = atenciones.map((atencion) => {
      const current = atencion.toObject();
      return {
        ...current,
        resumenCobro: recomputarResumenCobroConHistorial(
          current.resumenCobro,
          current.valorTotal,
          current.pagos,
        ),
      };
    });

    return res.status(200).json(
      buildResponse({
        data: atencionesNormalizadas,
        mensaje: 'Atenciones obtenidas correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al obtener atenciones de la ficha',
      }),
    );
  }
}

export async function obtenerVacunasProximas(req: Request, res: Response) {
  try {
    const access = await getVeterinaryAccess(req);
    const empresaId = String(req.query.empresa_Id ?? access?.empresaId ?? '');
    const dias = Math.min(365, Math.max(0, Number(req.query.dias ?? 30)));
    if (!access || !empresaId || !isAllowedCompany(access, empresaId)) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Empresa no autorizada' }));
    }

    const desde = new Date();
    desde.setHours(0, 0, 0, 0);
    const hasta = new Date(desde);
    hasta.setDate(hasta.getDate() + dias);
    const fichas = access.esTutor
      ? await Ficha.find({ empresa_Id: empresaId, tutor_Id: access.userId }).select('_id').lean()
      : [];
    const filtro: Record<string, unknown> = {
      empresa_Id: empresaId,
      estado: 'Activo',
      'vacunas.proximaFechaDosis': { $gte: desde, $lte: hasta },
    };
    if (access.esTutor) {
      filtro.ficha_Id = { $in: fichas.map((ficha) => ficha._id) };
    }

    const atenciones = await Atencion.find(filtro)
      .select('ficha_Id fechaAtencion vacunas snapshotClinico')
      .sort({ 'vacunas.proximaFechaDosis': 1 })
      .lean();
    const vacunas = atenciones.flatMap((atencion) =>
      (atencion.vacunas ?? [])
        .filter((vacuna) => {
          const fecha = vacuna.proximaFechaDosis ? new Date(vacuna.proximaFechaDosis) : null;
          return fecha && fecha >= desde && fecha <= hasta;
        })
        .map((vacuna) => ({
          ...vacuna,
          atencion_Id: atencion._id,
          ficha_Id: atencion.ficha_Id,
          vacunaIndex: atencion.vacunas?.indexOf(vacuna),
          fichaNombre: atencion.snapshotClinico?.mascota?.nombre,
          tutorNombre: atencion.snapshotClinico?.tutor?.nombre,
        })),
    );

    return res
      .status(200)
      .json(buildResponse({ data: vacunas, mensaje: 'Próximas vacunas obtenidas correctamente' }));
  } catch {
    return res
      .status(200)
      .json(
        buildResponse({ error: true, codigo: 500, mensaje: 'Error al obtener próximas vacunas' }),
      );
  }
}

export async function marcarVacunaNotificada(req: Request, res: Response) {
  try {
    const access = await getVeterinaryAccess(req);
    const indice = Number(req.params.indice);
    const atencion = await Atencion.findById(req.params.atencionId);
    if (
      !access ||
      !atencion ||
      !Number.isInteger(indice) ||
      indice < 0 ||
      !isAllowedCompany(access, String(atencion.empresa_Id))
    ) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Vacuna no autorizada' }));
    }
    const ficha = await Ficha.findById(atencion.ficha_Id).select('tutor_Id').lean();
    if (access.esTutor && String(ficha?.tutor_Id) !== access.userId) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Vacuna no autorizada' }));
    }
    const vacuna = atencion.vacunas?.[indice];
    if (!vacuna)
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Vacuna no encontrada' }));
    vacuna.notificoTutor = true;
    atencion.usuarioModifica_id = new Types.ObjectId(access.userId);
    atencion.fechaHora_Modifica = new Date();
    await atencion.save();
    return res
      .status(200)
      .json(buildResponse({ data: atencion, mensaje: 'Vacuna marcada como notificada' }));
  } catch {
    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al marcar vacuna' }));
  }
}

export async function obtenerResumenReporteria(req: Request, res: Response) {
  try {
    const access = await getVeterinaryAccess(req);
    const empresaId = String(req.query.empresa_Id ?? access?.empresaId ?? '');
    if (!access || !empresaId || !isAllowedCompany(access, empresaId)) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Empresa no autorizada' }));
    }

    const desde = req.query.desde ? new Date(String(req.query.desde)) : new Date(0);
    const hasta = req.query.hasta ? new Date(String(req.query.hasta)) : new Date();
    hasta.setHours(23, 59, 59, 999);
    const filtro: Record<string, unknown> = {
      empresa_Id: empresaId,
      estado: 'Activo',
      fechaAtencion: { $gte: desde, $lte: hasta },
    };
    if (access.esTutor) filtro['snapshotClinico.tutor.id'] = access.userId;

    const [totales, diagnosticos, motivos] = await Promise.all([
      Atencion.aggregate([
        { $match: filtro },
        { $group: { _id: null, atenciones: { $sum: 1 }, ingresos: { $sum: '$valorTotal' } } },
      ]),
      Atencion.aggregate([
        { $match: filtro },
        { $match: { diagnostico: { $nin: ['', null] } } },
        { $group: { _id: '$diagnostico', cantidad: { $sum: 1 } } },
        { $sort: { cantidad: -1 } },
        { $limit: 10 },
      ]),
      Atencion.aggregate([
        { $match: filtro },
        { $match: { motivo: { $nin: ['', null] } } },
        { $group: { _id: '$motivo', cantidad: { $sum: 1 } } },
        { $sort: { cantidad: -1 } },
        { $limit: 10 },
      ]),
    ]);

    return res.status(200).json(
      buildResponse({
        data: {
          periodo: { desde, hasta },
          totales: totales[0] ?? { atenciones: 0, ingresos: 0 },
          diagnosticos,
          motivos,
        },
        mensaje: 'Resumen de reportería obtenido correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al obtener resumen de reportería',
      }),
    );
  }
}

export async function obtenerAtencionPorId(req: Request, res: Response) {
  try {
    const access = await getVeterinaryAccess(req);
    const atencionBase = await Atencion.findById(req.params.id)
      .select('empresa_Id ficha_Id')
      .lean();
    const ficha = atencionBase
      ? await Ficha.findById(atencionBase.ficha_Id).select('tutor_Id').lean()
      : null;
    if (
      !access ||
      !atencionBase ||
      !isAllowedCompany(access, String(atencionBase.empresa_Id)) ||
      (access.esTutor && String(ficha?.tutor_Id) !== access.userId)
    ) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Atención no autorizada' }));
    }
    const atencion = await Atencion.findById(req.params.id).populate(atencionPopulate);

    if (!atencion || atencion.estado === 'Borrado') {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Atención no encontrada',
        }),
      );
    }

    const atencionNormalizada = atencion.toObject();
    atencionNormalizada.resumenCobro = recomputarResumenCobroConHistorial(
      atencionNormalizada.resumenCobro,
      atencionNormalizada.valorTotal,
      atencionNormalizada.pagos,
    );

    return res.status(200).json(
      buildResponse({
        data: atencionNormalizada,
        mensaje: 'Atención encontrada',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al buscar atención',
      }),
    );
  }
}

async function obtenerAtencionAutorizada(req: Request) {
  const access = await getVeterinaryAccess(req);
  if (!access) {
    return { access: null, atencion: null };
  }

  const atencion = await Atencion.findById(req.params.id)
    .select('empresa_Id ficha_Id estado documentosClinicos')
    .lean();
  if (!atencion) {
    return { access, atencion: null };
  }

  const ficha = await Ficha.findById(atencion.ficha_Id).select('tutor_Id estado').lean();
  if (
    !ficha ||
    ficha.estado === 'Borrado' ||
    !isAllowedCompany(access, String(atencion.empresa_Id)) ||
    (access.esTutor && String(ficha.tutor_Id) !== access.userId)
  ) {
    return { access: null, atencion: null };
  }

  return { access, atencion };
}

export async function listarDocumentosAtencion(req: Request, res: Response) {
  try {
    const { atencion } = await obtenerAtencionAutorizada(req);
    if (!atencion || atencion.estado === 'Borrado') {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Atención no encontrada',
        }),
      );
    }

    const documentos = [...(atencion.documentosClinicos ?? [])].sort((a, b) => {
      const fechaA = new Date(a.fechaEmision ?? 0).getTime();
      const fechaB = new Date(b.fechaEmision ?? 0).getTime();
      return fechaB - fechaA;
    });

    return res.status(200).json(
      buildResponse({
        data: documentos,
        mensaje: 'Documentos obtenidos correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al obtener documentos de la atención',
      }),
    );
  }
}

export async function obtenerDocumentoAtencion(req: Request, res: Response) {
  try {
    const { atencion } = await obtenerAtencionAutorizada(req);
    if (!atencion || atencion.estado === 'Borrado') {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Atención no encontrada',
        }),
      );
    }

    const documentoId = normalizeString(req.params.documentoId);
    const documento = (atencion.documentosClinicos ?? []).find(
      (item) => String(item._id) === documentoId,
    );
    if (!documento) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Documento no encontrado',
        }),
      );
    }

    return res.status(200).json(
      buildResponse({
        data: documento,
        mensaje: 'Documento obtenido correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al obtener documento de la atención',
      }),
    );
  }
}

export async function emitirDocumentoAtencion(req: Request, res: Response) {
  try {
    const { access, atencion } = await obtenerAtencionAutorizada(req);
    const usuarioId = req.user?._id || req.user?.id;
    if (!access || !atencion || atencion.estado === 'Borrado') {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Atención no encontrada',
        }),
      );
    }

    const payload = (req.body ?? {}) as EmitirDocumentoPayload;
    const tipo = payload.tipo ?? tipoDocumentoRecetaIndicaciones;
    if (tipo !== tipoDocumentoRecetaIndicaciones) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 400,
          mensaje: 'Tipo de documento no soportado.',
        }),
      );
    }

    const contenidoPdf = decodeBase64Content(payload.contenidoBase64);
    if (!contenidoPdf) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 400,
          mensaje: 'El contenido PDF en base64 es obligatorio.',
        }),
      );
    }

    const mimeType = normalizeString(payload.mimeType) || documentoMimeTypePdf;
    if (mimeType !== documentoMimeTypePdf) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 400,
          mensaje: 'Solo se permite contenido en formato PDF.',
        }),
      );
    }

    const versionActual = Math.max(
      0,
      ...(atencion.documentosClinicos ?? [])
        .filter((documento) => documento.tipo === tipoDocumentoRecetaIndicaciones)
        .map((documento) => toPositive(documento.version, 0)),
    );
    const version = versionActual + 1;
    const nombreBase =
      normalizeDocumentName(payload.nombreArchivo) ||
      `receta-indicaciones-${String(atencion._id)}-v${version}.pdf`;
    const nombreArchivo = nombreBase.toLowerCase().endsWith('.pdf') ? nombreBase : `${nombreBase}.pdf`;
    const carpetaDocumento = path.join(
      documentosAtencionRootPath,
      String(atencion.empresa_Id),
      String(atencion._id),
    );
    await fs.mkdir(carpetaDocumento, { recursive: true });

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const nombreGuardado = `${timestamp}-v${version}-${nombreArchivo}`;
    const rutaArchivo = path.join(carpetaDocumento, nombreGuardado);
    await fs.writeFile(rutaArchivo, contenidoPdf);

    const hashSha256 = createHash('sha256').update(contenidoPdf).digest('hex');
    const relativePath = path
      .relative(uploadsRootPath, rutaArchivo)
      .split(path.sep)
      .join('/');
    const urlArchivo = `${obtenerBaseUrlApi(req)}/uploads/${relativePath}`;
    const emitidoPorId = usuarioId && Types.ObjectId.isValid(String(usuarioId))
      ? new Types.ObjectId(String(usuarioId))
      : undefined;

    const documento = {
      tipo: tipoDocumentoRecetaIndicaciones,
      version,
      nombreArchivo,
      rutaArchivo: rutaArchivo.split(path.sep).join('/'),
      urlArchivo,
      mimeType: documentoMimeTypePdf,
      tamanoBytes: contenidoPdf.length,
      hashSha256,
      destinatarioEmail: cleanOptionalText(payload.destinatarioEmail),
      emitidoPor_id: emitidoPorId,
      fechaEmision: new Date(),
    };

    const atencionActualizada = await Atencion.findByIdAndUpdate(
      atencion._id,
      {
        $push: { documentosClinicos: documento },
        $set: { usuarioModifica_id: emitidoPorId, fechaHora_Modifica: new Date() },
      },
      { new: true },
    ).populate(atencionPopulate);

    return res.status(200).json(
      buildResponse({
        data: {
          documento,
          atencion: atencionActualizada,
        },
        mensaje: 'Documento emitido correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al emitir documento de la atención',
      }),
    );
  }
}

export async function crearAtencion(req: Request, res: Response) {
  try {
    const access = await getVeterinaryAccess(req);
    const fichaId = req.body?.ficha_Id;
    if (!fichaId) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 400,
          mensaje: 'Ficha es requerida',
        }),
      );
    }

    const ficha = await Ficha.findById(fichaId);
    if (
      !access ||
      !ficha ||
      ficha.estado === 'Borrado' ||
      !isAllowedCompany(access, String(ficha.empresa_Id)) ||
      (access.esTutor && String(ficha.tutor_Id) !== access.userId)
    ) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Ficha no encontrada',
        }),
      );
    }

    const procedimientos = await construirProcedimientos(
      req.body?.procedimientos,
      String(ficha.empresa_Id),
    );
    const tipoAtencion = await construirTipoAtencion(
      {
        tipoAtencion_Id: req.body?.tipoAtencion_Id,
        tipoAtencion: req.body?.tipoAtencion,
      },
      String(ficha.empresa_Id),
    );
    const motivo = await construirCampoClinico(
      req.body?.motivo_Id,
      req.body?.motivo,
      'MOTIVO_CONSULTA',
      String(ficha.empresa_Id),
    );
    const diagnostico = await construirCampoClinico(
      req.body?.diagnostico_Id,
      req.body?.diagnostico,
      'DIAGNOSTICO',
      String(ficha.empresa_Id),
    );
    const recetas = await construirRecetas(req.body?.recetas, String(ficha.empresa_Id));
    const cobros = await construirCobros(req.body?.cobros, String(ficha.empresa_Id));
    const examenes = await construirExamenes(req.body?.examenes, String(ficha.empresa_Id));
    const insumos = await prepararInsumos(req.body?.insumos, String(ficha.empresa_Id));
    const resumenCobro = construirResumenCobro({
      tarifaBase: tipoAtencion.tarifaBase,
      vacunas: req.body?.vacunas,
      insumos,
      procedimientos,
      recetas,
      examenes,
      cobros,
      pagado: req.body?.resumenCobro?.pagado,
    });
    const snapshotClinico = await construirSnapshotClinico(ficha._id, access?.userId);

    const atencion = new Atencion({
      ...req.body,
      insumos,
      ficha_Id: ficha._id,
      empresa_Id: ficha.empresa_Id,
      tipoAtencion_Id: tipoAtencion.tipoAtencion_Id,
      tipoAtencion: tipoAtencion.tipoAtencion,
      tarifaBase: tipoAtencion.tarifaBase,
      motivo_Id: motivo.id,
      motivo: motivo.texto,
      diagnostico_Id: diagnostico.id,
      diagnostico: diagnostico.texto,
      procedimientos,
      recetas,
      examenes,
      cobros,
      resumenCobro,
      snapshotClinico,
      valorTotal: resumenCobro.total,
      estado: 'Activo',
      fechaHora_Crea: new Date(),
    });
    await guardarConStock(
      [], insumos, String(ficha.empresa_Id), atencion._id, access.userId,
      (session) => atencion.save({ session }),
    );
    await atencion.populate(atencionPopulate);

    return res.status(200).json(
      buildResponse({
        data: atencion,
        mensaje: 'Atención creada correctamente',
      }),
    );
  } catch (error) {
    if (error instanceof InsumoInvalido)
      return res.status(200).json(buildResponse({ error: true, codigo: 409, mensaje: error.message }));
    if (error instanceof EntregaRecetaInvalida || error instanceof TipoAtencionInvalido)
      return res.status(400).json(buildResponse({ error: true, codigo: 400, mensaje: error.message }));
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al crear atención',
      }),
    );
  }
}

export async function modificarAtencion(req: Request, res: Response) {
  try {
    const access = await getVeterinaryAccess(req);
    const usuarioModifica_id = req.user?._id || req.user?.id;
    const atencionActual = await Atencion.findById(req.params.id);
    if (!access || !atencionActual) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Atención no encontrada',
        }),
      );
    }

    const fichaId = atencionActual.ficha_Id;
    const ficha = await Ficha.findById(fichaId);
    if (
      !ficha ||
      ficha.estado === 'Borrado' ||
      !isAllowedCompany(access, String(ficha.empresa_Id)) ||
      (access.esTutor && String(ficha.tutor_Id) !== access.userId)
    ) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Ficha no encontrada',
        }),
      );
    }

    const procedimientos = await construirProcedimientos(
      req.body?.procedimientos,
      String(ficha.empresa_Id),
    );
    const tipoAtencion = await construirTipoAtencion(
      {
        tipoAtencion_Id: req.body?.tipoAtencion_Id ?? atencionActual.tipoAtencion_Id,
        tipoAtencion: req.body?.tipoAtencion ?? atencionActual.tipoAtencion,
      },
      String(ficha.empresa_Id),
    );
    const motivo = await construirCampoClinico(
      req.body?.motivo_Id,
      req.body?.motivo,
      'MOTIVO_CONSULTA',
      String(ficha.empresa_Id),
    );
    const diagnostico = await construirCampoClinico(
      req.body?.diagnostico_Id,
      req.body?.diagnostico,
      'DIAGNOSTICO',
      String(ficha.empresa_Id),
    );
    const recetas = await construirRecetas(req.body?.recetas, String(ficha.empresa_Id), true);
    const insumos = await prepararInsumos(req.body?.insumos, String(ficha.empresa_Id), atencionActual.insumos);
    const cobros = await construirCobros(req.body?.cobros, String(ficha.empresa_Id));
    const examenes = await construirExamenes(req.body?.examenes, String(ficha.empresa_Id));
    const resumenCobro = construirResumenCobro({
      tarifaBase: tipoAtencion.tarifaBase,
      vacunas: req.body?.vacunas,
      insumos,
      procedimientos,
      recetas,
      examenes,
      cobros,
      pagado: req.body?.resumenCobro?.pagado,
    });
    const snapshotClinico = await construirSnapshotClinico(ficha._id, access?.userId);

    const atencion = await guardarConStock(
      atencionActual.insumos,
      insumos,
      String(ficha.empresa_Id),
      atencionActual._id,
      access.userId,
      async (session) =>
        Atencion.findOneAndUpdate(
          {
            _id: req.params.id,
            empresa_Id: ficha.empresa_Id,
            ficha_Id: ficha._id,
            estado: 'Activo',
            fechaHora_Modifica: atencionActual.fechaHora_Modifica ?? null,
          },
          {
            ...req.body,
            insumos,
            ficha_Id: ficha._id,
            empresa_Id: ficha.empresa_Id,
            tipoAtencion_Id: tipoAtencion.tipoAtencion_Id,
            tipoAtencion: tipoAtencion.tipoAtencion,
            tarifaBase: tipoAtencion.tarifaBase,
            motivo_Id: motivo.id,
            motivo: motivo.texto,
            diagnostico_Id: diagnostico.id,
            diagnostico: diagnostico.texto,
            procedimientos,
            recetas,
            examenes,
            cobros,
            resumenCobro,
            snapshotClinico,
            valorTotal: resumenCobro.total,
            usuarioModifica_id,
            fechaHora_Modifica: new Date(),
          },
          { new: true, session },
        ).populate(atencionPopulate),
    );

    if (!atencion) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Atención no encontrada',
        }),
      );
    }

    return res.status(200).json(
      buildResponse({
        data: atencion,
        mensaje: 'Atención actualizada correctamente',
      }),
    );
  } catch (error) {
    if (error instanceof InsumoInvalido)
      return res.status(200).json(buildResponse({ error: true, codigo: 409, mensaje: error.message }));
    if (error instanceof EntregaRecetaInvalida || error instanceof TipoAtencionInvalido)
      return res.status(400).json(buildResponse({ error: true, codigo: 400, mensaje: error.message }));
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al actualizar atención',
      }),
    );
  }
}

export async function registrarPagoAtencion(req: Request, res: Response) {
  try {
    const access = await getVeterinaryAccess(req);
    const usuarioId = req.user?._id || req.user?.id;
    const atencion = await Atencion.findById(req.params.id);
    if (!access || !atencion) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Atención no encontrada',
        }),
      );
    }

    const ficha = await Ficha.findById(atencion.ficha_Id).select('empresa_Id tutor_Id estado').lean();
    if (
      !ficha ||
      ficha.estado === 'Borrado' ||
      !isAllowedCompany(access, String(ficha.empresa_Id)) ||
      (access.esTutor && String(ficha.tutor_Id) !== access.userId)
    ) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Atención no autorizada' }));
    }

    if (atencion.estado === 'Borrado') {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Atención no encontrada' }));
    }

    const empresa = await Empresa.findById(ficha.empresa_Id)
      .select('DatosGlobales.ivaPorcentaje DatosGlobales.descuentoTopePorcentaje DatosGlobales.descuentoTopeMonto DatosGlobales.MedioPago DatosGlobales.Bancos')
      .lean();
    const ivaPorcentaje = toPositive(empresa?.DatosGlobales?.ivaPorcentaje, -1);
    if (ivaPorcentaje < 0 || ivaPorcentaje > 100) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 409,
          mensaje: 'La empresa no tiene configurado un IVA válido en DatosGlobales.',
        }),
      );
    }

    const payload = (req.body ?? {}) as RegistrarPagoPayload;
    const medioPago = normalizePaymentToken(payload.medioPago);
    const mediosConfigurados = (empresa?.DatosGlobales?.MedioPago ?? []).map(normalizePaymentToken);
    const bancosConfigurados = (empresa?.DatosGlobales?.Bancos ?? [])
      .map((item) => normalizeString(item))
      .filter(Boolean);
    const mediosPermitidos = new Set(
      (mediosConfigurados.length ? mediosConfigurados : [...mediosPagoBase]).filter((medio) =>
        mediosPagoBase.includes(medio as (typeof mediosPagoBase)[number]),
      ),
    );

    if (!mediosPermitidos.has(medioPago)) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 400,
          mensaje: 'El medio de pago no está habilitado para la empresa.',
        }),
      );
    }

    const numeroDocumento = normalizeString(payload.numeroDocumento);
    if (mediosPagoConDocumento.has(medioPago)) {
      if (!numeroDocumentoPattern.test(numeroDocumento)) {
        return res.status(200).json(
          buildResponse({
            error: true,
            codigo: 400,
            mensaje:
              'El N° de documento es obligatorio para débito, crédito y transferencia (6-30; A-Z, 0-9, -, _, /).',
          }),
        );
      }
    }
    const bancoIngresado = cleanOptionalText(payload.datosTransaccionales?.banco);
    if (medioPago !== 'efectivo' && bancosConfigurados.length > 0) {
      if (!bancoIngresado) {
        return res.status(200).json(
          buildResponse({
            error: true,
            codigo: 400,
            mensaje: 'Debe seleccionar un banco para el medio de pago indicado.',
          }),
        );
      }

      const bancoValido = bancosConfigurados.some(
        (banco) => normalizeLooseText(banco) === normalizeLooseText(bancoIngresado),
      );
      if (!bancoValido) {
        return res.status(200).json(
          buildResponse({
            error: true,
            codigo: 400,
            mensaje: 'El banco seleccionado no está habilitado para la empresa.',
          }),
        );
      }
    }

    const resumenActual = recomputarResumenCobroConHistorial(
      atencion.resumenCobro,
      atencion.valorTotal,
      atencion.pagos,
    );
    const total = resumenActual.total;
    const saldoActual = resumenActual.saldo;
    if (saldoActual <= 0) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 409,
          mensaje: 'La atención ya se encuentra pagada.',
        }),
      );
    }

    const descuentoTipo = payload.descuentoTipo ?? 'ninguno';
    const descuentoValor = toPositive(payload.descuentoValor, 0);
    let descuentoMonto = 0;
    if (descuentoTipo === 'porcentaje') {
      if (descuentoValor > 100) {
        return res.status(200).json(
          buildResponse({
            error: true,
            codigo: 400,
            mensaje: 'El descuento en porcentaje no puede ser mayor a 100.',
          }),
        );
      }
      descuentoMonto = roundMoney((saldoActual * descuentoValor) / 100);
      const topePorcentaje = toPositive(empresa?.DatosGlobales?.descuentoTopePorcentaje, 0);
      if (topePorcentaje > 0 && descuentoValor > topePorcentaje) {
        return res.status(200).json(
          buildResponse({
            error: true,
            codigo: 400,
            mensaje: `El descuento excede el tope permitido de ${topePorcentaje}%.`,
          }),
        );
      }
    } else if (descuentoTipo === 'monto') {
      descuentoMonto = roundMoney(descuentoValor);
      const topeMonto = toPositive(empresa?.DatosGlobales?.descuentoTopeMonto, 0);
      if (topeMonto > 0 && descuentoMonto > topeMonto) {
        return res.status(200).json(
          buildResponse({
            error: true,
            codigo: 400,
            mensaje: `El descuento excede el tope permitido de ${topeMonto}.`,
          }),
        );
      }
    } else if (descuentoTipo !== 'ninguno') {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 400,
          mensaje: 'Tipo de descuento inválido.',
        }),
      );
    }

    if (descuentoMonto > saldoActual) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 400,
          mensaje: 'El descuento no puede ser mayor al saldo pendiente.',
        }),
      );
    }

    const totalPagado = roundMoney(Math.max(0, saldoActual - descuentoMonto));
    const neto = ivaPorcentaje > 0
      ? roundMoney(totalPagado / (1 + ivaPorcentaje / 100))
      : totalPagado;
    const ivaMonto = roundMoney(Math.max(0, totalPagado - neto));

    if (!atencion.pagos) {
      atencion.set('pagos', []);
    }
    const usuarioCreaId = usuarioId && Types.ObjectId.isValid(String(usuarioId))
      ? new Types.ObjectId(String(usuarioId))
      : undefined;
    atencion.pagos.push({
      fechaPago: new Date(),
      medioPago,
      ...(numeroDocumento ? { numeroDocumento } : {}),
      descuentoTipo,
      descuentoValor: roundMoney(descuentoValor),
      descuentoMonto,
      subtotalConIva: saldoActual,
      totalPagado,
      ivaPorcentaje: roundMoney(ivaPorcentaje),
      neto,
      ivaMonto,
      datosTransaccionales: {
        autorizacion: cleanOptionalText(payload.datosTransaccionales?.autorizacion),
        referencia: cleanOptionalText(payload.datosTransaccionales?.referencia),
        banco: bancoIngresado,
        comprobante: cleanOptionalText(payload.datosTransaccionales?.comprobante),
      },
      usuarioCrea_id: usuarioCreaId,
    });

    atencion.resumenCobro = recomputarResumenCobroConHistorial(
      {
        ...atencion.resumenCobro,
        subtotal: roundMoney(toPositive(atencion.resumenCobro?.subtotal, total)),
        total,
      },
      atencion.valorTotal,
      atencion.pagos,
    );
    atencion.usuarioModifica_id = usuarioCreaId;
    atencion.fechaHora_Modifica = new Date();
    await atencion.save();
    await atencion.populate(atencionPopulate);

    return res.status(200).json(
      buildResponse({
        data: atencion,
        mensaje: 'Pago registrado correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al registrar pago de la atención',
      }),
    );
  }
}

export async function eliminarAtencion(req: Request, res: Response) {
  try {
    const access = await getVeterinaryAccess(req);
    const usuarioModifica_id = req.user?._id || req.user?.id;
    const atencionActual = await Atencion.findById(req.params.id)
      .select('empresa_Id ficha_Id insumos estado fechaHora_Modifica')
      .lean();
    const ficha = atencionActual
      ? await Ficha.findById(atencionActual.ficha_Id).select('tutor_Id').lean()
      : null;
    if (
      !access ||
      !atencionActual ||
      !isAllowedCompany(access, String(atencionActual.empresa_Id)) ||
      (access.esTutor && String(ficha?.tutor_Id) !== access.userId)
    ) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Atención no autorizada' }));
    }
    if (atencionActual.estado === 'Borrado') {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Atención no encontrada' }));
    }
    const atencion = await guardarConStock(
      atencionActual.insumos ?? [],
      [],
      String(atencionActual.empresa_Id),
      atencionActual._id,
      access.userId,
      async (session) =>
        Atencion.findOneAndUpdate(
          {
            _id: req.params.id,
            empresa_Id: atencionActual.empresa_Id,
            estado: 'Activo',
            fechaHora_Modifica: atencionActual.fechaHora_Modifica ?? null,
          },
          {
            estado: 'Borrado',
            usuarioModifica_id,
            fechaHora_Modifica: new Date(),
          },
          { new: true, session },
        ).populate(atencionPopulate),
    );

    if (!atencion) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Atención no encontrada',
        }),
      );
    }

    return res.status(200).json(
      buildResponse({
        data: atencion,
        mensaje: 'Atención eliminada correctamente',
      }),
    );
  } catch (error) {
    if (error instanceof InsumoInvalido)
      return res.status(200).json(buildResponse({ error: true, codigo: 409, mensaje: error.message }));
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al eliminar atención',
      }),
    );
  }
}
