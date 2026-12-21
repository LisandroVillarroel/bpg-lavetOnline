import type { Request, Response } from 'express';

import tipoveterinarios from './tipo-veterinarios.model';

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
    console.log('Fetching all tipos veterinarios', req.query);
    const { idEmpresa } = req.query;
    console.log(`Fetching tipo veterinarios for idEmpresa: ${idEmpresa}`);
    const filter: Record<string, unknown> = { estado: 'Activo' };

    if (typeof idEmpresa === 'string' && idEmpresa) {
      filter.idEmpresa = idEmpresa;
    }

    console.log(`Filter applied: ${JSON.stringify(filter)}`);
    const tiposVeterinarios = await tipoveterinarios.find(filter).sort({ descripcion: 1 });
    console.log(`Found ${tiposVeterinarios.length} tipos veterinarios`);

    return res.status(200).json(
      buildResponse({
        data: tiposVeterinarios,
        mensaje: 'Tipos de veterinarios obtenidos correctamente',
      }),
    );
  } catch (error) {
    console.error('Error fetching tipos veterinarios:', error);
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al obtener tipos de veterinarios',
      }),
    );
  }
}

export async function getById(req: Request, res: Response) {
  try {
    console.log(`Fetching tipo veterinarios for idEmpresa 222: ${req.params.id}`);
    const tipoVeterinario = await tipoveterinarios.findById(req.params.id);

    console.log(`Found tipo veterinario: ${JSON.stringify(tipoVeterinario)}`);
    if (!tipoVeterinario || tipoVeterinario.estado === 'Borrado') {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Tipo de veterinario no encontrado',
        }),
      );
    }

    return res.status(200).json(
      buildResponse({
        data: tipoVeterinario,
        mensaje: 'Tipo de veterinario encontrado',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al buscar tipo de veterinario',
      }),
    );
  }
}

export async function create(req: Request, res: Response) {
  try {
    const tipoVeterinario = new tipoveterinarios({
      ...req.body,
      estado: 'Activo',
      fechaHora_crea: new Date(),
    });

    await tipoVeterinario.save();

    return res.status(200).json(
      buildResponse({
        data: tipoVeterinario,
        mensaje: 'Tipo de veterinario creado correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al crear tipo de veterinario',
      }),
    );
  }
}

export async function update(req: Request, res: Response) {
  try {
    const usuarioModifica = req.user?._id || req.user?.id;
    const tipoVeterinario = await tipoveterinarios.findByIdAndUpdate(
      req.params.id,
      {
        ...req.body,
        usuarioModifica,
        fechaHora_modifica: new Date(),
      },
      { new: true },
    );

    if (!tipoVeterinario) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Tipo de veterinario no encontrado',
        }),
      );
    }

    return res.status(200).json(
      buildResponse({
        data: tipoVeterinario,
        mensaje: 'Tipo de veterinario actualizado correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al actualizar tipo de veterinario',
      }),
    );
  }
}

export async function remove(req: Request, res: Response) {
  try {
    const usuarioModifica = req.user?._id || req.user?.id;
    const tipoVeterinario = await tipoveterinarios.findByIdAndUpdate(
      req.params.id,
      {
        estado: 'Borrado',
        usuarioModifica,
        fechaHora_modifica: new Date(),
      },
      { new: true },
    );

    if (!tipoVeterinario) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Tipo de veterinario no encontrado',
        }),
      );
    }

    return res.status(200).json(
      buildResponse({
        data: tipoVeterinario,
        mensaje: 'Tipo de veterinario eliminado correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al eliminar tipo de veterinario',
      }),
    );
  }
}
