import { hash } from 'bcryptjs';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';

import { UserModel } from '../user/user.model';

type ApiResponse<T> = {
  error: boolean;
  data: T | null;
  codigo: number;
  mensaje: string;
};

const uploadsDir = path.join(__dirname, '..', '..', '..', 'uploads', 'usuarios');
fs.mkdirSync(uploadsDir, { recursive: true });

const saveBase64Image = async (base64String: string): Promise<string> => {
  const matches = base64String.match(/^data:(image\/[^;]+);base64,(.*)$/);
  const mimeType = matches?.[1] ?? 'image/png';
  const data = matches?.[2] ?? base64String;
  const extension = mimeType.split('/')[1] ?? 'png';
  const filename = `tutor-${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
  const filePath = path.join(uploadsDir, filename);
  const buffer = Buffer.from(data, 'base64');
  await fs.promises.writeFile(filePath, buffer);
  return `/uploads/usuarios/${filename}`;
};

const buildFotoUrl = (req: Request, relativePath: string): string => {
  const host = req.get('host') ?? 'localhost';
  return `${req.protocol}://${host}${relativePath}`;
};

const buildResponse = <T>(overrides?: Partial<ApiResponse<T>>): ApiResponse<T> => ({
  error: false,
  data: null,
  codigo: 200,
  mensaje: 'ok',
  ...overrides,
});

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const sanitizeTutor = <T extends { toObject?: () => object; contrasena?: string } | null>(
  tutor: T,
) => {
  if (!tutor) {
    return null;
  }

  const data = typeof tutor.toObject === 'function' ? tutor.toObject() : { ...tutor };
  delete (data as { contrasena?: string }).contrasena;
  return data;
};

const sanitizeTutores = <T extends { toObject?: () => object; contrasena?: string }>(
  tutores: T[],
) => tutores.map((tutor) => sanitizeTutor(tutor));

const getDuplicateUsuarioMessage = () => 'El Tutor ya existe';

const TUTOR_FILTER = { tipoUsuario: 'Tutor' as const };

export async function obtenerTutores(req: Request, res: Response) {
  try {
    const { empresaId } = req.params;
    const filtro: Record<string, string> = {
      estado: 'Activo',
      tipoUsuario: TUTOR_FILTER.tipoUsuario,
    };

    if (empresaId) {
      filtro['empresa.empresaId'] = empresaId;
    }

    const tutores = await UserModel.find(filtro);
    return res.status(200).json(
      buildResponse({
        data: sanitizeTutores(tutores),
        mensaje: 'Tutores obtenidos correctamente',
      }),
    );
  } catch (error) {
    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al obtener tutores' }));
  }
}

export async function obtenerTutorPorId(req: Request, res: Response) {
  try {
    const { id } = req.params;

    if (!id) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'ID requerido' }));
    }

    const tutor = await UserModel.findOne({
      _id: id,
      estado: 'Activo',
      tipoUsuario: TUTOR_FILTER.tipoUsuario,
    });

    if (!tutor) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Tutor no encontrado' }));
    }

    return res.status(200).json(
      buildResponse({
        data: sanitizeTutor(tutor),
        mensaje: 'Tutor encontrado',
      }),
    );
  } catch (error) {
    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al buscar tutor' }));
  }
}

export async function obtenerTutorPorUsuario(req: Request, res: Response) {
  try {
    const { usuario } = req.params;

    if (!usuario) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'Usuario requerido' }));
    }

    const tutor = await UserModel.findOne({
      usuario,
      estado: 'Activo',
      tipoUsuario: TUTOR_FILTER.tipoUsuario,
    });

    if (!tutor) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Tutor no encontrado' }));
    }

    return res.status(200).json(
      buildResponse({
        data: sanitizeTutor(tutor),
        mensaje: 'Tutor encontrado',
      }),
    );
  } catch (error) {
    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al buscar tutor' }));
  }
}

export async function agregarTutor(req: Request, res: Response) {
  try {
    const body = { ...req.body, tipoUsuario: TUTOR_FILTER.tipoUsuario };
    const usuarioNormalizado = typeof body.usuario === 'string' ? body.usuario.trim() : '';

    if (usuarioNormalizado) {
      body.usuario = usuarioNormalizado;
      const usuarioExistente = await UserModel.findOne({
        usuario: { $regex: `^${escapeRegex(usuarioNormalizado)}$`, $options: 'i' },
      })
        .select('usuario')
        .lean();

      if (usuarioExistente) {
        return res.status(200).json(
          buildResponse({
            error: true,
            codigo: 409,
            mensaje: getDuplicateUsuarioMessage(),
          }),
        );
      }
    }

    if (body.contrasena) {
      body.contrasena = await hash(body.contrasena, 10);
    }

    if (body.fotoBase64) {
      const relativeFotoUrl = await saveBase64Image(body.fotoBase64);
      body.fotoUrl = buildFotoUrl(req, relativeFotoUrl);
      delete body.fotoBase64;
    }

    const nuevoTutor = new UserModel(body);
    await nuevoTutor.save();

    return res.status(201).json(
      buildResponse({
        data: sanitizeTutor(nuevoTutor),
        mensaje: 'Tutor creado correctamente',
        codigo: 201,
      }),
    );
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 409,
          mensaje: getDuplicateUsuarioMessage(),
        }),
      );
    }

    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al crear tutor' }));
  }
}

export async function modificarTutor(req: Request, res: Response) {
  try {
    const { id } = req.params;

    if (!id) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'ID requerido' }));
    }

    const body = { ...req.body, tipoUsuario: TUTOR_FILTER.tipoUsuario };

    if (body.contrasena) {
      body.contrasena = await hash(body.contrasena, 10);
    }

    if (body.fotoBase64) {
      const relativeFotoUrl = await saveBase64Image(body.fotoBase64);
      body.fotoUrl = buildFotoUrl(req, relativeFotoUrl);
      delete body.fotoBase64;
    }

    const usuarioModifica = req.user?._id || req.user?.id || 'sistema';
    const tutorActualizado = await UserModel.findOneAndUpdate(
      { _id: id, tipoUsuario: TUTOR_FILTER.tipoUsuario },
      { ...body, usuarioModifica },
      { new: true },
    );

    if (!tutorActualizado) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Tutor no encontrado' }));
    }

    return res.status(200).json(
      buildResponse({
        data: sanitizeTutor(tutorActualizado),
        mensaje: 'Tutor actualizado correctamente',
      }),
    );
  } catch (error) {
    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al actualizar tutor' }));
  }
}

export async function eliminarTutor(req: Request, res: Response) {
  try {
    const { id } = req.params;

    if (!id) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'ID requerido' }));
    }

    const usuarioModifica = req.user?._id || req.user?.id || 'sistema';
    const tutorEliminado = await UserModel.findOneAndUpdate(
      { _id: id, tipoUsuario: TUTOR_FILTER.tipoUsuario },
      { estadoUsuario: 'Bloqueado', usuarioModifica },
      { new: true },
    );

    if (!tutorEliminado) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Tutor no encontrado' }));
    }

    return res.status(200).json(
      buildResponse({
        data: sanitizeTutor(tutorEliminado),
        mensaje: 'Tutor eliminado correctamente',
      }),
    );
  } catch (error) {
    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al eliminar tutor' }));
  }
}
