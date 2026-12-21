import type { Request } from 'express';

import { UserModel } from '../../modules/user/user.model';

export type VeterinaryAccess = {
  userId: string;
  empresaId: string | null;
  tutorId: string | null;
  esTutor: boolean;
  esAdministrador: boolean;
};

export async function getVeterinaryAccess(req: Request): Promise<VeterinaryAccess | null> {
  const userId = req.user?._id || req.user?.id;
  if (!userId) {
    return null;
  }

  const usuario = await UserModel.findById(userId)
    .select('_id tipoUsuario veterinaria empresa.empresaId')
    .lean();
  if (!usuario) {
    return null;
  }

  const esTutor = usuario.tipoUsuario === 'Tutor';
  const rol = usuario.veterinaria?.rolVeterinario?.toLowerCase() ?? '';
  const esAdministrador = usuario.tipoUsuario === 'Administración' || rol.includes('administrador');

  return {
    userId: String(usuario._id),
    empresaId: usuario.empresa?.empresaId ? String(usuario.empresa.empresaId) : null,
    tutorId: esTutor ? String(usuario._id) : null,
    esTutor,
    esAdministrador,
  };
}

export function isAllowedCompany(access: VeterinaryAccess, empresaId: string): boolean {
  return access.esAdministrador || access.empresaId === empresaId;
}
