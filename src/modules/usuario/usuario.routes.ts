import { Router } from 'express';

import {
  obtenerUsuarios,
  obtenerUsuarioPorUsuario,
  agregarUsuario,
  modificarUsuario,
  eliminarUsuario,
  modificarMenuUsuario,
  modificarTemaColorSistema,
} from './usuario.controller';

const router = Router();

// Consultar todos los usuarios activos
router.get('/empresa/:empresaId', obtenerUsuarios);
// Consultar usuario por nombre de usuario
router.get('/por-usuario/:usuario', obtenerUsuarioPorUsuario);
// Agregar usuario
router.post('/', agregarUsuario);
// Modificar usuario
router.put('/:id', modificarUsuario);
// Modificar solo el menú del usuario
router.put('/:id/menu', modificarMenuUsuario);
// Modificar solo el tema del sistema del usuario
router.put('/:id/tema-color', modificarTemaColorSistema);
// Eliminar usuario (lógico)
router.delete('/:id', eliminarUsuario);

export default router;
