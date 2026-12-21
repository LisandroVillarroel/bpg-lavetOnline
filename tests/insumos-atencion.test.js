const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Types } = require('mongoose');
const acceso = require('../src/core/utils/veterinary-access');
const Atencion = require('../src/modules/atencion/atencion.model').default;
const Ficha = require('../src/modules/ficha/ficha.model').default;
const Articulo = require('../src/modules/inventario/articulo-inventario.model').default;
const Movimiento = require('../src/modules/inventario/movimiento-articulo.model').default;
const { modificarAtencion } = require('../src/modules/atencion/atencion.controller');

test('al editar descuenta solo la diferencia y no guarda la atención si falta stock', async (t) => {
  const id = new Types.ObjectId();
  const articulo = new Types.ObjectId();
  const session = {};
  const item = { articuloInventario_Id: articulo, cantidad: 1, costoUnitario: 500 };
  const actual = new Atencion({
    _id: id, empresa_Id: id, ficha_Id: id, tipoAtencion: 'Consulta', insumos: [item],
  });
  t.mock.method(acceso, 'getVeterinaryAccess', async () => ({ userId: String(id), empresaId: String(id) }));
  t.mock.method(Ficha, 'findById', () => ({
    _id: id, empresa_Id: id, populate() { return this; }, lean: async () => null,
  }));
  t.mock.method(Atencion, 'findById', async () => actual);
  t.mock.method(Atencion.db, 'transaction', async fn => fn(session));
  t.mock.method(Articulo, 'find', () => ({
    lean: async () => [{ _id: articulo, nombreProducto: 'Gasa', precioVenta: 700 }],
  }));
  const stock = t.mock.method(Articulo, 'findOneAndUpdate', async filtro =>
    filtro.cantidad.$gte > 1 ? null : { _id: articulo, cantidad: 1 });
  const movimiento = t.mock.method(Movimiento, 'create', async () => []);
  const guardar = t.mock.method(Atencion, 'findOneAndUpdate', (_, data) => ({
    populate: async () => data,
  }));
  const editar = cantidad => modificarAtencion({
    params: { id: String(id) },
    body: { tipoAtencion: 'Consulta', insumos: [item, { ...item, cantidad }] },
  }, { status() { return this; }, json: respuesta => respuesta });
  const rechazo = await editar(2);
  assert.match(rechazo.mensaje, /stock insuficiente.*Gasa/i);
  assert.equal(guardar.mock.callCount(), 0);
  assert.equal(movimiento.mock.callCount(), 0);
  const resultado = await editar(1);
  assert.equal(resultado.error, false, resultado.mensaje);
  assert.equal(resultado.data.valorTotal, 1000);
  assert.equal(stock.mock.calls[1].arguments[1].$inc.cantidad, -1);
  assert.equal(stock.mock.calls[1].arguments[2].session, session);
  assert.equal(movimiento.mock.calls[0].arguments[1].session, session);
  assert.equal(guardar.mock.calls[0].arguments[2].session, session);
});
