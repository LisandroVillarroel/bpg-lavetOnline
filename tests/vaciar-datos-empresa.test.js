const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Types, models } = require('mongoose');
const { vaciarDatosEmpresa } = require('../src/modules/empresa/empresa.controller');
const Empresa = require('../src/modules/empresa/empresa.model').default;
const { UserModel } = require('../src/modules/user/user.model');

function preparar(t) {
  const id = new Types.ObjectId();
  const propia = new Types.ObjectId();
  const usuario = {
    tipoUsuario: 'Administración', estadoUsuario: 'Activo', empresa: { empresaId: String(propia) },
  };
  const session = {};
  const borrados = [];
  const consulta = (dato) => ({
    select() { return this; },
    session(valor) { assert.equal(valor, session); return this; },
    lean: async () => dato,
  });
  t.mock.method(Empresa.db, 'transaction', async (fn) => fn(session));
  t.mock.method(UserModel, 'findById', () => consulta(usuario));
  t.mock.method(Empresa, 'findById', () => consulta({ rutEmpresa: '11.111.111-1' }));
  for (const modelo of Object.values(models)) {
    t.mock.method(modelo.collection, 'deleteMany', async (filtro, opciones) => {
      borrados.push({ modelo, filtro, session: opciones.session });
      return { deletedCount: 2 };
    });
  }
  const ejecutar = (destino = String(id), rutEmpresa = '11.111.111-1') => vaciarDatosEmpresa({
    user: { _id: String(new Types.ObjectId()) }, params: { id: destino }, body: { rutEmpresa },
  }, { status() { return this; }, json: (respuesta) => respuesta });
  return { ejecutar, usuario, propia, id, borrados, session };
}

test('solo vacía las colecciones operativas de la empresa confirmada en una transacción', async (t) => {
  const { ejecutar, id, borrados, session } = preparar(t);
  const respuesta = await ejecutar();
  assert.equal(respuesta.error, false);
  const operativos = Object.values(models).filter(m => m.schema.path('empresa_Id') || m.schema.path('idEmpresa'));
  assert.deepEqual(new Set(borrados.map(b => b.modelo)), new Set(operativos));
  assert.equal(borrados.length, operativos.length);
  assert.equal(respuesta.data.eliminados, operativos.length * 2);
  for (const operacion of borrados) {
    assert.equal(operacion.session, session);
    const campo = operacion.modelo.schema.path('idEmpresa') ? 'idEmpresa' : 'empresa_Id';
    assert.deepEqual(operacion.filtro, { [campo]: { $in: [id, String(id)] } });
  }
});

test('rechaza RUT incorrecto, empresa propia, cuenta bloqueada y perfil veterinario sin borrar', async (t) => {
  const { ejecutar, usuario, propia, borrados } = preparar(t);
  assert.equal((await ejecutar(undefined, 'otro')).codigo, 400);
  assert.equal((await ejecutar(String(propia).toUpperCase())).codigo, 403);
  usuario.estadoUsuario = 'Bloqueado';
  assert.equal((await ejecutar()).codigo, 403);
  usuario.estadoUsuario = 'Activo';
  usuario.tipoUsuario = 'Veterinaria';
  assert.equal((await ejecutar()).codigo, 403);
  assert.equal(borrados.length, 0);
});

test('no informa éxito cuando la transacción no se confirma', async (t) => {
  const { ejecutar } = preparar(t);
  Empresa.db.transaction.mock.mockImplementation(async () => { throw new Error('Abortada'); });
  const respuesta = await ejecutar();
  assert.equal(respuesta.error, true);
  assert.equal(respuesta.data, null);
});
