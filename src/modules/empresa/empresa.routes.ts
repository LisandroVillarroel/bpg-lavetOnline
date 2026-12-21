import { Router } from 'express';

import {
  agregarEmpresa,
  modificarEmpresa,
  eliminarEmpresa,
  vaciarDatosEmpresa,
  obtenerEmpresaPorId,
  obtenerEmpresas,
  obtenerEstadoTablasEmpresa,
  modificarMenuEmpresa,
} from './empresa.controller';

const router = Router();

// CRUD principal
router.post('/', agregarEmpresa);
router.put('/modificar/:id', modificarEmpresa);
router.post('/vaciar-datos/:id', vaciarDatosEmpresa);
router.put('/eliminar/:id', eliminarEmpresa); // Eliminación en cascada (PUT)
router.get('/estado-tablas/:id', obtenerEstadoTablasEmpresa);
router.get('/consulta/:id', obtenerEmpresaPorId);
router.get('/consultaTotal', obtenerEmpresas);

// Modificar solo el menú
router.put('/modificar-menu/:id', modificarMenuEmpresa);

export default router;
