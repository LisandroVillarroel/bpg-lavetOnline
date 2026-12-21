import type { Request, Response } from 'express';

import Ficha from './ficha.model';
import { getVeterinaryAccess, isAllowedCompany } from '../../core/utils/veterinary-access';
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

const fichaPopulate = [
  {
    path: 'tutor_Id',
    select: 'nombres apellidoPaterno apellidoMaterno rutUsuario telefono email',
  },
  { path: 'especie_Id', select: 'nombre' },
  { path: 'raza_Id', select: 'nombre' },
];

function patronNombre(texto: string): RegExp {
  const letras: Record<string, string> = {
    a: '[aá]', e: '[eé]', i: '[ií]', o: '[oó]', u: '[uúü]', n: '[nñ]',
  };
  const patron = texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/[aeioun]/g, (letra) => letras[letra])
    .replace(/\s+/g, '\\s+');
  return new RegExp(patron, 'i');
}

async function buscarFichas(empresaId: string, texto: string, tutorId: string | null) {
  const nombre = patronNombre(texto);
  const criterios: Record<string, unknown>[] = [
    {
      $expr: {
        $regexMatch: {
          input: { $concat: [
            { $ifNull: ['$nombres', ''] }, ' ',
            { $ifNull: ['$apellidoPaterno', ''] }, ' ',
            { $ifNull: ['$apellidoMaterno', ''] },
          ] },
          regex: nombre,
        },
      },
    },
  ];
  const rut = texto.replace(/[.\s-]/g, '');
  if (/^\d{2,}[kK]?$/.test(rut)) {
    criterios.push({ rutUsuario: new RegExp(rut.split('').join('[.\\s-]?'), 'i') });
  }
  const tutores = await UserModel.distinct('_id', {
    'empresa.empresaId': empresaId,
    ...(tutorId ? { _id: tutorId } : {}),
    $or: criterios,
  });
  return Ficha.find({
    empresa_Id: empresaId,
    estado: 'Activo',
    ...(tutorId ? { tutor_Id: tutorId } : {}),
    $or: [{ nombre }, { tutor_Id: { $in: tutores } }],
  })
    .select('nombre tutor_Id especie_Id')
    .sort({ nombre: 1, _id: 1 })
    .limit(15)
    .populate('tutor_Id', 'nombres apellidoPaterno apellidoMaterno rutUsuario')
    .populate('especie_Id', 'nombre')
    .lean();
}

export async function obtenerFichasPorEmpresa(req: Request, res: Response) {
  try {
    const { empresaId } = req.params;
    const access = await getVeterinaryAccess(req);
    if (!access || !isAllowedCompany(access, empresaId)) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Empresa no autorizada' }));
    }
    if (req.query.buscar !== undefined) {
      const texto = typeof req.query.buscar === 'string' ? req.query.buscar.trim() : '';
      if (texto.length < 3 || texto.length > 100) {
        return res.status(200).json(buildResponse({
          error: true, codigo: 400, mensaje: 'La búsqueda debe tener entre 3 y 100 caracteres',
        }));
      }
      const fichas = await buscarFichas(empresaId, texto, access.tutorId);
      return res.status(200).json(buildResponse({ data: fichas }));
    }
    const filtro: Record<string, unknown> = {
      estado: 'Activo',
      empresa_Id: empresaId,
    };

    const fichas = await Ficha.find(filtro).populate(fichaPopulate).sort({ nombre: 1 });

    return res.status(200).json(
      buildResponse({
        data: fichas,
        mensaje: 'Fichas obtenidas correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al obtener fichas',
      }),
    );
  }
}

export async function obtenerFichasPorTutor(req: Request, res: Response) {
  try {
    const { tutorId } = req.params;
    const access = await getVeterinaryAccess(req);
    if (!access || (access.esTutor && access.userId !== tutorId)) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Tutor no autorizado' }));
    }
    const filtro = {
      estado: 'Activo',
      tutor_Id: tutorId,
    };
    if (access.empresaId) {
      Object.assign(filtro, { empresa_Id: access.empresaId });
    }

    const fichas = await Ficha.find(filtro).populate(fichaPopulate).sort({ nombre: 1 });

    return res.status(200).json(
      buildResponse({
        data: fichas,
        mensaje: 'Fichas obtenidas correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al obtener fichas del tutor',
      }),
    );
  }
}

export async function obtenerFichaPorId(req: Request, res: Response) {
  try {
    const access = await getVeterinaryAccess(req);
    const fichaBase = await Ficha.findById(req.params.id).select('empresa_Id tutor_Id').lean();
    if (
      !access ||
      !fichaBase ||
      (access.empresaId && !isAllowedCompany(access, String(fichaBase.empresa_Id))) ||
      (access.esTutor && String(fichaBase.tutor_Id) !== access.userId)
    ) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Ficha no autorizada' }));
    }
    const ficha = await Ficha.findById(req.params.id).populate(fichaPopulate);

    if (!ficha || ficha.estado === 'Borrado') {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Ficha no encontrada',
        }),
      );
    }

    return res.status(200).json(
      buildResponse({
        data: ficha,
        mensaje: 'Ficha encontrada',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al buscar ficha',
      }),
    );
  }
}

export async function crearFicha(req: Request, res: Response) {
  try {
    const access = await getVeterinaryAccess(req);
    const empresaId = access?.empresaId;
    if (!access || !empresaId) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Empresa no autorizada' }));
    }
    const tutorId = access.esTutor ? access.userId : req.body?.tutor_Id;
    if (!tutorId) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'Tutor es requerido' }));
    }
    const ficha = new Ficha({
      ...req.body,
      empresa_Id: empresaId,
      tutor_Id: tutorId,
      estado: 'Activo',
      fechaHora_Crea: new Date(),
    });

    await ficha.save();
    await ficha.populate(fichaPopulate);

    return res.status(200).json(
      buildResponse({
        data: ficha,
        mensaje: 'Ficha creada correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al crear ficha',
      }),
    );
  }
}

export async function modificarFicha(req: Request, res: Response) {
  try {
    const access = await getVeterinaryAccess(req);
    const usuarioModifica_id = req.user?._id || req.user?.id;
    const fichaBase = await Ficha.findById(req.params.id).select('empresa_Id tutor_Id').lean();
    if (
      !access ||
      !fichaBase ||
      !isAllowedCompany(access, String(fichaBase.empresa_Id)) ||
      (access.esTutor && String(fichaBase.tutor_Id) !== access.userId)
    ) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Ficha no autorizada' }));
    }
    const ficha = await Ficha.findOneAndUpdate(
      {
        _id: req.params.id,
        empresa_Id: fichaBase.empresa_Id,
        ...(access.esTutor ? { tutor_Id: access.userId } : {}),
      },
      {
        ...req.body,
        empresa_Id: fichaBase.empresa_Id,
        ...(access.esTutor ? { tutor_Id: access.userId } : {}),
        usuarioModifica_id,
        fechaHora_Modifica: new Date(),
      },
      { new: true },
    ).populate(fichaPopulate);

    if (!ficha) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Ficha no encontrada',
        }),
      );
    }

    return res.status(200).json(
      buildResponse({
        data: ficha,
        mensaje: 'Ficha actualizada correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al actualizar ficha',
      }),
    );
  }
}

export async function eliminarFicha(req: Request, res: Response) {
  try {
    const access = await getVeterinaryAccess(req);
    const usuarioModifica_id = req.user?._id || req.user?.id;
    const fichaBase = await Ficha.findById(req.params.id).select('empresa_Id tutor_Id').lean();
    if (
      !access ||
      !fichaBase ||
      !isAllowedCompany(access, String(fichaBase.empresa_Id)) ||
      (access.esTutor && String(fichaBase.tutor_Id) !== access.userId)
    ) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 403, mensaje: 'Ficha no autorizada' }));
    }
    const ficha = await Ficha.findOneAndUpdate(
      {
        _id: req.params.id,
        empresa_Id: fichaBase.empresa_Id,
        ...(access.esTutor ? { tutor_Id: access.userId } : {}),
      },
      {
        estado: 'Borrado',
        usuarioModifica_id,
        fechaHora_Modifica: new Date(),
      },
      { new: true },
    ).populate(fichaPopulate);

    if (!ficha) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 404,
          mensaje: 'Ficha no encontrada',
        }),
      );
    }

    return res.status(200).json(
      buildResponse({
        data: ficha,
        mensaje: 'Ficha eliminada correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al eliminar ficha',
      }),
    );
  }
}
