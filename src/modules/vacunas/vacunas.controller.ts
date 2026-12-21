import type { Request, Response } from 'express';

import Vacuna from './vacunas.model';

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

export async function getAll(req: Request, res: Response) {
  try {
    const { empresa_Id } = req.query;
    console.log('empresa_Id:', empresa_Id);
    const filter: Record<string, unknown> = { estado: 'Activo' };

    if (typeof empresa_Id === 'string' && empresa_Id) {
      filter.empresa_Id = empresa_Id;
    }
    console.log('filter:', filter);
    const vacunas = await Vacuna.find(filter).sort({ nombre: 1 });
    console.log('vacunas:', vacunas);
    return res.status(200).json(
      buildResponse({
        data: vacunas,
        mensaje: 'Vacunas obtenidas correctamente',
      }),
    );
  } catch (error) {
    console.error('Error fetching vacunas:', error);
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al obtener vacunas',
      }),
    );
  }
}

export async function getById(req: Request, res: Response) {
  try {
    const vacuna = await Vacuna.findById(req.params.id);

    if (!vacuna || vacuna.estado === 'Borrado') {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Vacuna no encontrada',
        }),
      );
    }

    return res.status(200).json(
      buildResponse({
        data: vacuna,
        mensaje: 'Vacuna encontrada',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al buscar vacuna',
      }),
    );
  }
}

export async function create(req: Request, res: Response) {
  try {
    const vacuna = new Vacuna({
      ...req.body,
      estado: 'Activo',
      fechaHora_Crea: new Date(),
    });

    await vacuna.save();

    return res.status(200).json(
      buildResponse({
        data: vacuna,
        mensaje: 'Vacuna creada correctamente',
      }),
    );
  } catch (error) {
    console.error('Error creating vacuna:', error);
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al crear vacuna',
      }),
    );
  }
}

export async function update(req: Request, res: Response) {
  try {
    const usuarioModifica_id = req.user?._id || req.user?.id;
    const vacuna = await Vacuna.findByIdAndUpdate(
      req.params.id,
      {
        ...req.body,
        usuarioModifica_id,
        fechaHora_Modifica: new Date(),
      },
      { new: true },
    );

    if (!vacuna) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Vacuna no encontrada',
        }),
      );
    }

    return res.status(200).json(
      buildResponse({
        data: vacuna,
        mensaje: 'Vacuna actualizada correctamente',
      }),
    );
  } catch (error) {
    console.error('Error updating vacuna:', error);
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al actualizar vacuna',
      }),
    );
  }
}

export async function remove(req: Request, res: Response) {
  try {
    const usuarioModifica_id = req.user?._id || req.user?.id;
    const vacuna = await Vacuna.findByIdAndUpdate(
      req.params.id,
      {
        estado: 'Borrado',
        usuarioModifica_id,
        fechaHora_Modifica: new Date(),
      },
      { new: true },
    );

    if (!vacuna) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Vacuna no encontrada',
        }),
      );
    }

    return res.status(200).json(
      buildResponse({
        data: vacuna,
        mensaje: 'Vacuna eliminada correctamente',
      }),
    );
  } catch (error) {
    console.error('Error deleting vacuna:', error);
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al eliminar vacuna',
      }),
    );
  }
}
