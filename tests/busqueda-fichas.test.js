const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Types } = require('mongoose');
const acceso = require('../src/core/utils/veterinary-access');
const { UserModel } = require('../src/modules/user/user.model');
const Ficha = require('../src/modules/ficha/ficha.model').default;
const { obtenerFichasPorEmpresa } = require('../src/modules/ficha/ficha.controller');

test('busca fichas activas por mascota, tutor o RUT sin descargar el listado completo', async (t) => {
  const empresaId = String(new Types.ObjectId());
  const tutor = new Types.ObjectId();
  t.mock.method(acceso, 'getVeterinaryAccess', async () => ({ empresaId, tutorId: null }));
  const buscar = (texto) => obtenerFichasPorEmpresa(
    { params: { empresaId }, query: { buscar: texto } },
    { status() { return this; }, json: (respuesta) => respuesta },
  );
  const tutores = t.mock.method(UserModel.collection, 'distinct', async (_, filtro) => {
    assert.equal(filtro['empresa.empresaId'], empresaId);
    const coincide = filtro.$or[0].$expr.$regexMatch.regex.test('José Díaz Silva') ||
      filtro.$or[1]?.rutUsuario.test('12.345.678-K');
    return coincide ? [tutor] : [];
  });
  const fichas = t.mock.method(Ficha.collection, 'find', (filtro, opciones) => {
    assert.equal(String(filtro.empresa_Id), empresaId);
    assert.equal(filtro.estado, 'Activo');
    assert.equal(opciones.limit, 15);
    const coincide = filtro.$or[0].nombre.test('Luna') || filtro.$or[1].tutor_Id.$in.length;
    return { toArray: async () => coincide ? [{ nombre: 'Luna' }] : [] };
  });
  assert.equal((await buscar('lu')).codigo, 400);
  assert.equal(tutores.mock.callCount(), 0);
  assert.equal(fichas.mock.callCount(), 0);
  for (const texto of ['LUN', 'jose diaz', '12345678k', '12.345.678-K']) {
    const respuesta = await buscar(texto);
    assert.equal(respuesta.data?.[0]?.nombre, 'Luna', `${texto}: ${respuesta.mensaje}`);
  }
  assert.deepEqual((await buscar('.*?')).data, []);
});
