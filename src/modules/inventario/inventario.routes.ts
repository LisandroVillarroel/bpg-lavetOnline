import { Router } from 'express';

import * as inventarioCtrl from './inventario.controller';

const router = Router();

router.get('/', inventarioCtrl.listar);
router.post('/', inventarioCtrl.crear);
router.post('/movimientos', inventarioCtrl.mover);
router.get('/movimientos', inventarioCtrl.movimientos);

router.get('/categorias', inventarioCtrl.listarCategorias);
router.post('/categorias', inventarioCtrl.crearCategoria);
router.put('/categorias/:id', inventarioCtrl.actualizarCategoria);
router.delete('/categorias/:id', inventarioCtrl.eliminarCategoria);

router.get('/articulos', inventarioCtrl.listarArticulos);
router.post('/articulos', inventarioCtrl.crearArticulo);
router.put('/articulos/:id', inventarioCtrl.actualizarArticulo);
router.post('/articulos/movimientos', inventarioCtrl.moverArticulo);
router.get('/articulos/movimientos', inventarioCtrl.movimientosArticulo);

export default router;
