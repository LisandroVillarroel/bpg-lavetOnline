import type { Request, Response } from 'express';

import EsquemaVacuna from './esquema-vacunas.model';

type ApiResponse<T> = {
  error: boolean;
  data: T | null;
  codigo: number;
  mensaje: string;
};

const buildResponse = <T>(overrides?: Partial<ApiResponse<T>>): ApiResponse<T> => ({
  error: false,
  data: null,
  codigo: 200,
  mensaje: 'ok',
  ...overrides,
});

const getAuthenticatedUserId = (req: Request): string =>
  (req.user as any)?.id || (req.user as any)?._id || '';

export async function obtenerEsquemasVacunas(req: Request, res: Response) {
  try {
    const { empresaId, empresa_Id } = req.query;
    const idEmpresa = empresaId || empresa_Id;

    if (!idEmpresa) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'empresaId es requerido' }));
    }

    const esquemas = await EsquemaVacuna.find({
      empresa_Id: idEmpresa,
      estado: 'Activo',
    }).select('-usuarioCrea_id -usuarioModifica_id');

    return res.status(200).json(buildResponse({ data: esquemas }));
  } catch (error) {
    return res
      .status(200)
      .json(
        buildResponse({ error: true, codigo: 500, mensaje: 'Error al obtener esquemas de vacunas' }),
      );
  }
}

export async function obtenerEsquemaVacunaPorId(req: Request, res: Response) {
  try {
    const { id } = req.params;

    if (!id) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'ID requerido' }));
    }

    const esquema = await EsquemaVacuna.findById(id);

    if (!esquema || esquema.estado !== 'Activo') {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Esquema no encontrado' }));
    }

    return res.status(200).json(buildResponse({ data: esquema }));
  } catch (error) {
    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al obtener esquema' }));
  }
}

export async function agregarEsquemaVacuna(req: Request, res: Response) {
  try {
    const usuarioId = getAuthenticatedUserId(req);
    const { nombre, descripcion, dosis, empresa_Id } = req.body;

    if (!nombre || !empresa_Id || !dosis || !Array.isArray(dosis) || dosis.length === 0) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 400,
          mensaje: 'nombre, empresa_Id y dosis (array no vacío) son requeridos',
        }),
      );
    }

    const ahora = new Date();
    const nuevoEsquema = new EsquemaVacuna({
      nombre: nombre.trim(),
      descripcion: descripcion?.trim() || '',
      dosis,
      empresa_Id,
      estado: 'Activo',
      usuarioCrea_id: usuarioId,
      fechaHora_Crea: ahora,
      usuarioModifica_id: usuarioId,
      fechaHora_Modifica: ahora,
    });

    await nuevoEsquema.save();

    return res
      .status(200)
      .json(
        buildResponse({ data: nuevoEsquema, mensaje: 'Esquema de vacuna creado correctamente' }),
      );
  } catch (error) {
    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al crear esquema' }));
  }
}

export async function modificarEsquemaVacuna(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const usuarioId = getAuthenticatedUserId(req);
    const { nombre, descripcion, dosis, estado } = req.body;

    if (!id) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'ID requerido' }));
    }

    const ahora = new Date();
    const actualizacion: any = {
      usuarioModifica_id: usuarioId,
      fechaHora_Modifica: ahora,
    };

    if (nombre !== undefined) actualizacion.nombre = nombre.trim();
    if (descripcion !== undefined) actualizacion.descripcion = descripcion?.trim() || '';
    if (dosis !== undefined && Array.isArray(dosis)) actualizacion.dosis = dosis;
    if (estado !== undefined) actualizacion.estado = estado;

    const esquemaActualizado = await EsquemaVacuna.findByIdAndUpdate(id, actualizacion, {
      new: true,
    });

    if (!esquemaActualizado) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Esquema no encontrado' }));
    }

    return res
      .status(200)
      .json(buildResponse({ data: esquemaActualizado, mensaje: 'Esquema actualizado correctamente' }));
  } catch (error) {
    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al actualizar esquema' }));
  }
}

export async function eliminarEsquemaVacuna(req: Request, res: Response) {
  try {
    const { id } = req.params;

    if (!id) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'ID requerido' }));
    }

    const esquemaEliminado = await EsquemaVacuna.findByIdAndUpdate(
      id,
      { estado: 'Borrado' },
      { new: true },
    );

    if (!esquemaEliminado) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Esquema no encontrado' }));
    }

    return res
      .status(200)
      .json(buildResponse({ data: esquemaEliminado, mensaje: 'Esquema eliminado correctamente' }));
  } catch (error) {
    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al eliminar esquema' }));
  }
}
