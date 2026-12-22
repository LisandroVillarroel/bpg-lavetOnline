import type { Request, Response } from 'express';
import { Types } from 'mongoose';

import ArticuloInventario from './articulo-inventario.model';
import CategoriaProducto from './categoria-producto.model';
import Inventario from './inventario.model';
import MovimientoArticulo from './movimiento-articulo.model';
import MovimientoInventario from './movimiento-inventario.model';
import { getVeterinaryAccess, isAllowedCompany } from '../../core/utils/veterinary-access';
import CatalogoClinico from '../catalogo-clinico/catalogo-clinico.model';
import TipoCatalogoClinico from '../tipo-catalogo-clinico/tipo-catalogo-clinico.model';

const response = <T>(data: T | null, mensaje: string, error = false, codigo = 200) => ({
  error,
  data,
  codigo,
  mensaje,
});

async function accessCompany(req: Request, empresaId: string) {
  const access = await getVeterinaryAccess(req);
  return access && isAllowedCompany(access, empresaId) ? access : null;
}

export async function listar(req: Request, res: Response) {
  const empresaId = String(req.query.empresa_Id ?? '');
  const access = await accessCompany(req, empresaId);
  if (!access) return res.status(200).json(response(null, 'Empresa no autorizada', true, 403));

  const registros = await Inventario.find({ empresa_Id: empresaId, estado: 'Activo' })
    .populate('insumo_Id', 'codigo nombre precio')
    .sort({ stock: 1 });
  return res.status(200).json(response(registros, 'Inventario obtenido correctamente'));
}

export async function crear(req: Request, res: Response) {
  const empresaId = String(req.body?.empresa_Id ?? '');
  const access = await accessCompany(req, empresaId);
  const insumoId = String(req.body?.insumo_Id ?? '');
  const tipoInsumo = await TipoCatalogoClinico.findOne({
    codigo: 'INSUMO',
    empresa_Id: empresaId,
    estado: 'Activo',
  })
    .select('_id')
    .lean();
  const insumo = await CatalogoClinico.findOne({
    _id: insumoId,
    empresa_Id: empresaId,
    tipoCatalogoClinico_Id: tipoInsumo?._id,
    estado: 'Activo',
  }).lean();
  if (!access || !insumo)
    return res.status(200).json(response(null, 'Insumo no autorizado', true, 403));

  const registro = await Inventario.findOneAndUpdate(
    { empresa_Id: empresaId, insumo_Id: insumoId },
    {
      ...req.body,
      empresa_Id: empresaId,
      insumo_Id: insumoId,
      estado: 'Activo',
      usuarioModifica_id: access.userId,
      fechaHora_Modifica: new Date(),
    },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  return res.status(201).json(response(registro, 'Stock creado o actualizado correctamente'));
}

export async function mover(req: Request, res: Response) {
  const empresaId = String(req.body?.empresa_Id ?? '');
  const access = await accessCompany(req, empresaId);
  const insumoId = String(req.body?.insumo_Id ?? '');
  const cantidad = Number(req.body?.cantidad);
  const tipo = req.body?.tipo;
  if (
    !access ||
    !insumoId ||
    !['Entrada', 'Salida'].includes(tipo) ||
    !Number.isFinite(cantidad) ||
    cantidad <= 0
  ) {
    return res.status(200).json(response(null, 'Movimiento inválido', true, 400));
  }

  const tipoInsumo = await TipoCatalogoClinico.findOne({
    codigo: 'INSUMO',
    empresa_Id: empresaId,
    estado: 'Activo',
  })
    .select('_id')
    .lean();
  const insumo = await CatalogoClinico.findOne({
    _id: insumoId,
    empresa_Id: empresaId,
    tipoCatalogoClinico_Id: tipoInsumo?._id,
    estado: 'Activo',
  }).lean();
  const filtroInventario = {
    empresa_Id: empresaId,
    insumo_Id: insumoId,
    estado: 'Activo',
    ...(tipo === 'Salida' ? { stock: { $gte: cantidad } } : {}),
  };
  const inventario = await Inventario.findOneAndUpdate(
    filtroInventario,
    {
      $inc: { stock: tipo === 'Entrada' ? cantidad : -cantidad },
      $set: {
        usuarioModifica_id: new Types.ObjectId(access.userId),
        fechaHora_Modifica: new Date(),
      },
    },
    { new: false },
  );
  if (!insumo || !inventario)
    return res.status(200).json(response(null, 'Insumo sin inventario', true, 404));

  const stockAnterior = inventario.stock;
  const stockPosterior = tipo === 'Entrada' ? stockAnterior + cantidad : stockAnterior - cantidad;
  const movimiento = await MovimientoInventario.create({
    ...req.body,
    inventarioInsumo_Id: inventario._id,
    insumo_Id: insumoId,
    empresa_Id: empresaId,
    cantidad,
    tipo,
    stockAnterior,
    stockPosterior,
    usuarioCrea_id: access.userId,
  });
  return res
    .status(201)
    .json(response({ inventario, movimiento }, 'Movimiento aplicado correctamente'));
}

export async function movimientos(req: Request, res: Response) {
  const empresaId = String(req.query.empresa_Id ?? '');
  const access = await accessCompany(req, empresaId);
  if (!access) return res.status(200).json(response(null, 'Empresa no autorizada', true, 403));
  const filtro = {
    empresa_Id: empresaId,
    ...(req.query.insumo_Id ? { insumo_Id: String(req.query.insumo_Id) } : {}),
  };
  const registros = await MovimientoInventario.find(filtro).sort({ fechaHora_Crea: -1 });
  return res.status(200).json(response(registros, 'Movimientos obtenidos correctamente'));
}

export async function listarCategorias(req: Request, res: Response) {
  const empresaId = String(req.query.empresa_Id ?? '');
  const access = await accessCompany(req, empresaId);
  if (!access) return res.status(200).json(response(null, 'Empresa no autorizada', true, 403));

  const registros = await CategoriaProducto.find({ empresa_Id: empresaId, estado: 'Activo' }).sort({
    nombre: 1,
  });
  return res.status(200).json(response(registros, 'Categorías obtenidas correctamente'));
}

export async function crearCategoria(req: Request, res: Response) {
  const empresaId = String(req.body?.empresa_Id ?? '');
  const access = await accessCompany(req, empresaId);
  if (!access) return res.status(200).json(response(null, 'Empresa no autorizada', true, 403));

  const registro = await CategoriaProducto.create({
    nombre: req.body?.nombre,
    descripcion: req.body?.descripcion,
    empresa_Id: empresaId,
    estado: 'Activo',
    usuarioCrea_id: access.userId,
  });
  return res.status(201).json(response(registro, 'Categoría creada correctamente'));
}

export async function actualizarCategoria(req: Request, res: Response) {
  const empresaId = String(req.body?.empresa_Id ?? '');
  const access = await accessCompany(req, empresaId);
  if (!access) return res.status(200).json(response(null, 'Empresa no autorizada', true, 403));

  const registro = await CategoriaProducto.findOneAndUpdate(
    { _id: req.params.id, empresa_Id: empresaId, estado: 'Activo' },
    {
      nombre: req.body?.nombre,
      descripcion: req.body?.descripcion,
      usuarioModifica_id: access.userId,
      fechaHora_Modifica: new Date(),
    },
    { new: true },
  );
  if (!registro)
    return res.status(200).json(response(null, 'Categoría no encontrada', true, 404));
  return res.status(200).json(response(registro, 'Categoría actualizada correctamente'));
}

export async function eliminarCategoria(req: Request, res: Response) {
  const empresaId = String(req.query.empresa_Id ?? '');
  const access = await accessCompany(req, empresaId);
  if (!access) return res.status(200).json(response(null, 'Empresa no autorizada', true, 403));

  const registro = await CategoriaProducto.findOneAndUpdate(
    { _id: req.params.id, empresa_Id: empresaId, estado: 'Activo' },
    {
      estado: 'Borrado',
      usuarioModifica_id: access.userId,
      fechaHora_Modifica: new Date(),
    },
    { new: true },
  );
  if (!registro)
    return res.status(200).json(response(null, 'Categoría no encontrada', true, 404));
  return res.status(200).json(response(registro, 'Categoría eliminada correctamente'));
}

export async function listarArticulos(req: Request, res: Response) {
  const empresaId = String(req.query.empresa_Id ?? '');
  const access = await accessCompany(req, empresaId);
  if (!access) return res.status(200).json(response(null, 'Empresa no autorizada', true, 403));

  const registros = await ArticuloInventario.find({ empresa_Id: empresaId, estado: 'Activo' })
    .populate('categoriaProducto_Id', 'nombre')
    .sort({ nombreProducto: 1 })
    .lean();
  const data = registros.map((articulo) => ({
    ...articulo,
    categoriaProducto_Id: (articulo.categoriaProducto_Id as { _id?: Types.ObjectId })?._id,
    categoriaProducto: articulo.categoriaProducto_Id,
  }));
  return res.status(200).json(response(data, 'Artículos obtenidos correctamente'));
}

function camposArticulo(body: Record<string, unknown>) {
  return {
    categoriaProducto_Id: body.categoriaProducto_Id,
    nombreProducto: body.nombreProducto,
    stockMinimo: body.stockMinimo,
    costoUnitario: body.costoUnitario,
    precioVenta: body.precioVenta,
    observacion: body.observacion,
  };
}

async function categoriaValida(categoriaId: unknown, empresaId: string) {
  if (!categoriaId) return false;
  return Boolean(
    await CategoriaProducto.exists({
      _id: String(categoriaId),
      empresa_Id: empresaId,
      estado: 'Activo',
    }),
  );
}

export async function crearArticulo(req: Request, res: Response) {
  const empresaId = String(req.body?.empresa_Id ?? '');
  const access = await accessCompany(req, empresaId);
  if (!access) return res.status(200).json(response(null, 'Empresa no autorizada', true, 403));
  if (!(await categoriaValida(req.body?.categoriaProducto_Id, empresaId)))
    return res.status(200).json(response(null, 'Categoría no válida', true, 400));

  const registro = await ArticuloInventario.create({
    ...camposArticulo(req.body),
    empresa_Id: empresaId,
    cantidad: 0,
    estado: 'Activo',
    usuarioCrea_id: access.userId,
  });
  return res.status(201).json(response(registro, 'Artículo creado correctamente'));
}

export async function actualizarArticulo(req: Request, res: Response) {
  const empresaId = String(req.body?.empresa_Id ?? '');
  const access = await accessCompany(req, empresaId);
  if (!access) return res.status(200).json(response(null, 'Empresa no autorizada', true, 403));
  if (!(await categoriaValida(req.body?.categoriaProducto_Id, empresaId)))
    return res.status(200).json(response(null, 'Categoría no válida', true, 400));

  // La cantidad solo cambia mediante movimientos para mantener el historial.
  const registro = await ArticuloInventario.findOneAndUpdate(
    { _id: req.params.id, empresa_Id: empresaId, estado: 'Activo' },
    {
      ...camposArticulo(req.body),
      usuarioModifica_id: access.userId,
      fechaHora_Modifica: new Date(),
    },
    { new: true },
  );
  if (!registro)
    return res.status(200).json(response(null, 'Artículo no encontrado', true, 404));
  return res.status(200).json(response(registro, 'Artículo actualizado correctamente'));
}

export async function moverArticulo(req: Request, res: Response) {
  const empresaId = String(req.body?.empresa_Id ?? '');
  const access = await accessCompany(req, empresaId);
  const articuloId = String(req.body?.articuloInventario_Id ?? '');
  const cantidad = Number(req.body?.cantidad);
  const tipo = req.body?.tipo;
  if (
    !access ||
    !articuloId ||
    !['Entrada', 'Salida'].includes(tipo) ||
    !Number.isFinite(cantidad) ||
    cantidad <= 0
  ) {
    return res.status(200).json(response(null, 'Movimiento inválido', true, 400));
  }

  const filtroArticulo = {
    _id: articuloId,
    empresa_Id: empresaId,
    estado: 'Activo',
    ...(tipo === 'Salida' ? { cantidad: { $gte: cantidad } } : {}),
  };
  const articuloAnterior = await ArticuloInventario.findOneAndUpdate(
    filtroArticulo,
    {
      $inc: { cantidad: tipo === 'Entrada' ? cantidad : -cantidad },
      $set: { usuarioModifica_id: access.userId, fechaHora_Modifica: new Date() },
    },
    { new: false },
  );
  if (!articuloAnterior)
    return res.status(200).json(response(null, 'Artículo no encontrado o stock insuficiente', true, 404));

  const cantidadAnterior = articuloAnterior.cantidad;
  const cantidadPosterior =
    tipo === 'Entrada' ? cantidadAnterior + cantidad : cantidadAnterior - cantidad;
  const movimiento = await MovimientoArticulo.create({
    articuloInventario_Id: articuloId,
    empresa_Id: empresaId,
    tipo,
    cantidad,
    cantidadAnterior,
    cantidadPosterior,
    motivo: req.body?.motivo,
    observacion: req.body?.observacion,
    usuarioCrea_id: access.userId,
  });
  const articulo = await ArticuloInventario.findById(articuloId);
  return res
    .status(201)
    .json(response({ articulo, movimiento }, 'Movimiento aplicado correctamente'));
}

export async function movimientosArticulo(req: Request, res: Response) {
  const empresaId = String(req.query.empresa_Id ?? '');
  const access = await accessCompany(req, empresaId);
  if (!access) return res.status(200).json(response(null, 'Empresa no autorizada', true, 403));
  const filtro = {
    empresa_Id: empresaId,
    ...(req.query.articuloInventario_Id
      ? { articuloInventario_Id: String(req.query.articuloInventario_Id) }
      : {}),
  };
  const registros = await MovimientoArticulo.find(filtro).sort({ fechaHora_Crea: -1 });
  return res.status(200).json(response(registros, 'Movimientos obtenidos correctamente'));
}

