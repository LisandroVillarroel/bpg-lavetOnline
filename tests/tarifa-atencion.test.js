const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Types } = require('mongoose');
const acceso = require('../src/core/utils/veterinary-access');
const Atencion = require('../src/modules/atencion/atencion.model').default;
const Ficha = require('../src/modules/ficha/ficha.model').default;
const Tipo = require('../src/modules/tipo-atencion/tipo-atencion.model').default;
const { crearAtencion, modificarAtencion } = require('../src/modules/atencion/atencion.controller');

test('cobra la tarifa del catálogo una vez y conserva la histórica al editar', async (t) => {
  const id = new Types.ObjectId();
  const otro = new Types.ObjectId();
  let tarifa = 15000;
  let guardada;
  t.mock.method(acceso, 'getVeterinaryAccess', async () => ({ userId: String(id) }));
  t.mock.method(acceso, 'isAllowedCompany', () => true);
  t.mock.method(Ficha, 'findById', () => ({
    _id: id, empresa_Id: id, populate() { return this; }, lean: async () => null,
  }));
  t.mock.method(Tipo, 'findOne', (q) => ({
    select() { return this; }, lean: async () => ({ _id: q._id, nombre: 'Consulta', tarifaBase: tarifa }),
  }));
  t.mock.method(Atencion.prototype, 'save', async function () { guardada = this; });
  t.mock.method(Atencion.prototype, 'populate', async function () { return this; });
  t.mock.method(Atencion, 'findById', async () => guardada);
  t.mock.method(Atencion, 'findOneAndUpdate', (_, data) => ({ populate: async () => new Atencion(data) }));
  const ejecutar = (accion, tipo) => accion({
    params: { id: String(id) },
    body: {
      ficha_Id: id, tipoAtencion_Id: String(tipo), tarifaBase: 1,
      vacunas: [{ costo: 5000 }], cobros: [{ tipo: 'Traslado', cantidad: 1, precioUnitario: 2000, descuento: 500 }],
    },
  }, {
    status() { return this; },
    json(r) { assert.equal(r.error, false, r.mensaje); return r.data; },
  });
  assert.equal((await ejecutar(crearAtencion, id)).valorTotal, 21500);
  tarifa = 25000;
  assert.equal((await ejecutar(modificarAtencion, id)).valorTotal, 21500);
  assert.equal((await ejecutar(modificarAtencion, otro)).valorTotal, 31500);
  guardada.tarifaBase = undefined;
  assert.equal((await ejecutar(modificarAtencion, id)).valorTotal, 6500);
});
