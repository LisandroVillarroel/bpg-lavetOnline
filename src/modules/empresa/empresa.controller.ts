import type { Request, Response } from 'express';
import { Types } from 'mongoose';

import Empresa from './empresa.model';
import type { MenuItem } from '../../shared/modulo/menu-item.interface';
import Atencion from '../atencion/atencion.model';
import CargoAdicional from '../cargo-adicional/cargo-adicional.model';
import CatalogoClinico from '../catalogo-clinico/catalogo-clinico.model';
import Categoria from '../categoria/categoria.model';
import Especie from '../especie/especie.model';
import EsquemaVacunas from '../esquema-vacunas/esquema-vacunas.model';
import Examen from '../examen/examen.model';
import Ficha from '../ficha/ficha.model';
import EvolucionHospitalizacion from '../hospitalizacion/evolucion-hospitalizacion.model';
import Hospitalizacion from '../hospitalizacion/hospitalizacion.model';
import ArticuloInventario from '../inventario/articulo-inventario.model';
import CategoriaInventario from '../inventario/categoria-inventario.model';
import Inventario from '../inventario/inventario.model';
import MovimientoArticulo from '../inventario/movimiento-articulo.model';
import MovimientoInventario from '../inventario/movimiento-inventario.model';
import Medicamento from '../medicamento/medicamento.model';
import Procedimiento from '../procedimiento/procedimiento.model';
import Raza from '../raza/raza.model';
import RolVeterinario from '../rol-veterinario/rol-veterinario.model';
import TipoAtencion from '../tipo-atencion/tipo-atencion.model';
import TipoCatalogoClinico from '../tipo-catalogo-clinico/tipo-catalogo-clinico.model';
import TipoVeterinario from '../tipo-veterinario/tipo-veterinario.model';
import { UserModel } from '../user/user.model';
import Vacuna from '../vacunas/vacunas.model';

type ApiResponse<T> = {
  error: boolean;
  data: T | null;
  codigo: number;
  mensaje: string;
};

export type TablaClonableEmpresa =
  | 'categorias'
  | 'examenes'
  | 'especies'
  | 'razas'
  | 'rolesVeterinario'
  | 'tiposVeterinario'
  | 'medicamentos'
  | 'procedimientos'
  | 'tiposAtencion'
  | 'tiposCatalogoClinico'
  | 'catalogosClinicos'
  | 'cargosAdicionales'
  | 'vacunas'
  | 'esquemasVacunas';

const TABLAS_CLONABLES_VALIDAS = new Set<TablaClonableEmpresa>([
  'categorias',
  'examenes',
  'especies',
  'razas',
  'rolesVeterinario',
  'tiposVeterinario',
  'medicamentos',
  'procedimientos',
  'tiposAtencion',
  'tiposCatalogoClinico',
  'catalogosClinicos',
  'cargosAdicionales',
  'vacunas',
  'esquemasVacunas',
]);

const buildResponse = <T>(overrides?: Partial<ApiResponse<T>>): ApiResponse<T> => ({
  error: false,
  data: null,
  codigo: 200,
  mensaje: 'ok',
  ...overrides,
});

const ordenarMenuUsuario = (items: MenuItem[], ordenEmpresa: Map<string, number>): MenuItem[] =>
  [...items]
    .sort((a, b) => {
      const ordenA = ordenEmpresa.get(String(a._id)) ?? Number.MAX_SAFE_INTEGER;
      const ordenB = ordenEmpresa.get(String(b._id)) ?? Number.MAX_SAFE_INTEGER;
      return ordenA - ordenB;
    })
    .map((item, index) => ({
      ...item,
      orden: index,
      children: item.children?.length
        ? ordenarMenuUsuario(item.children, ordenEmpresa)
        : item.children,
    }));

const construirOrdenMenu = (items: MenuItem[], ordenEmpresa: Map<string, number>): void => {
  items.forEach((item, index) => {
    if (item._id) {
      ordenEmpresa.set(String(item._id), index);
    }
    if (item.children?.length) {
      construirOrdenMenu(item.children, ordenEmpresa);
    }
  });
};

const getDuplicateEmpresaMessage = (keyPattern: Record<string, unknown> = {}): string => {
  if (keyPattern['rutEmpresa']) {
    return 'Ya existe una empresa registrada con ese RUT';
  }

  if (keyPattern['sigla']) {
    return 'Existe un tipo o rol veterinario duplicado para la empresa origen';
  }

  if (keyPattern['codigo']) {
    return 'Existe un código de catálogo clínico duplicado para la empresa destino';
  }

  if (keyPattern['idEmpresa'] || keyPattern['idEmpresa_1'] || keyPattern['sigla_1']) {
    return 'Existe un tipo o rol veterinario duplicado para la empresa destino';
  }

  return 'Ya existe una empresa con esos datos';
};

const getValidationEmpresaMessage = (error: unknown): string | null => {
  if (typeof error !== 'object' || error === null || !('errors' in error)) {
    return null;
  }

  const errors = (error as { errors?: Record<string, { message?: string }> }).errors;
  const firstError = errors ? Object.values(errors)[0] : undefined;
  return firstError?.message?.trim() || null;
};

const getAuthenticatedUserId = (req: Request): string =>
  String(req.user?._id || req.user?.id || 'sistema');

const consultarEstadoTablas = async (
  empresaId: string,
): Promise<Record<TablaClonableEmpresa, boolean>> => {
  const objectId = new Types.ObjectId(empresaId);
  const idEmpresaVariantes = [empresaId, objectId];

  const [
    categorias,
    examenes,
    especies,
    razas,
    rolesVeterinario,
    tiposVeterinario,
    medicamentos,
    procedimientos,
    tiposAtencion,
    tiposCatalogoClinico,
    catalogosClinicos,
    cargosAdicionales,
    vacunas,
    esquemasVacunas,
  ] = await Promise.all([
    Categoria.exists({ empresa_Id: empresaId, estado: 'Activo' }),
    Examen.exists({ empresa_Id: empresaId, estado: 'Activo' }),
    Especie.exists({ empresa_Id: empresaId, estado: 'Activo' }),
    Raza.exists({ empresa_Id: empresaId, estado: 'Activo' }),
    RolVeterinario.collection.findOne(
      { idEmpresa: { $in: idEmpresaVariantes }, estado: 'Activo' },
      { projection: { _id: 1 } },
    ),
    TipoVeterinario.collection.findOne(
      { idEmpresa: { $in: idEmpresaVariantes }, estado: 'Activo' },
      { projection: { _id: 1 } },
    ),
    Medicamento.exists({ empresa_Id: empresaId, estado: 'Activo' }),
    Procedimiento.exists({ empresa_Id: empresaId, estado: 'Activo' }),
    TipoAtencion.exists({ empresa_Id: empresaId, estado: 'Activo' }),
    TipoCatalogoClinico.exists({ empresa_Id: empresaId, estado: 'Activo' }),
    CatalogoClinico.exists({ empresa_Id: empresaId, estado: 'Activo' }),
    CargoAdicional.exists({ empresa_Id: empresaId, estado: 'Activo' }),
    Vacuna.exists({ empresa_Id: empresaId, estado: 'Activo' }),
    EsquemaVacunas.exists({ empresa_Id: empresaId, estado: 'Activo' }),
  ]);

  return {
    categorias: Boolean(categorias),
    examenes: Boolean(examenes),
    especies: Boolean(especies),
    razas: Boolean(razas),
    rolesVeterinario: Boolean(rolesVeterinario),
    tiposVeterinario: Boolean(tiposVeterinario),
    medicamentos: Boolean(medicamentos),
    procedimientos: Boolean(procedimientos),
    tiposAtencion: Boolean(tiposAtencion),
    tiposCatalogoClinico: Boolean(tiposCatalogoClinico),
    catalogosClinicos: Boolean(catalogosClinicos),
    cargosAdicionales: Boolean(cargosAdicionales),
    vacunas: Boolean(vacunas),
    esquemasVacunas: Boolean(esquemasVacunas),
  };
};

const rollbackClonedData = async (params: {
  empresaId: string;
  eliminarEmpresaEnRollback?: boolean;
  categoriaIds: string[];
  examenIds: string[];
  especieIds: string[];
  razaIds: string[];
  rolVeterinarioIds: string[];
  tipoVeterinarioIds: string[];
  medicamentoIds: string[];
  procedimientoIds: string[];
  tipoAtencionIds: string[];
  tipoCatalogoClinicoIds: string[];
  catalogoClinicoIds: string[];
  cargoAdicionalIds: string[];
  vacunaIds: string[];
  esquemasVacunasIds: string[];
}) => {
  const {
    empresaId,
    eliminarEmpresaEnRollback = true,
    categoriaIds,
    examenIds,
    especieIds,
    razaIds,
    rolVeterinarioIds,
    tipoVeterinarioIds,
    medicamentoIds,
    procedimientoIds,
    tipoAtencionIds,
    tipoCatalogoClinicoIds,
    catalogoClinicoIds,
    cargoAdicionalIds,
    vacunaIds,
    esquemasVacunasIds,
  } = params;

  await Promise.all([
    examenIds.length ? Examen.deleteMany({ _id: { $in: examenIds } }) : Promise.resolve(),
    categoriaIds.length ? Categoria.deleteMany({ _id: { $in: categoriaIds } }) : Promise.resolve(),
    especieIds.length ? Especie.deleteMany({ _id: { $in: especieIds } }) : Promise.resolve(),
    razaIds.length ? Raza.deleteMany({ _id: { $in: razaIds } }) : Promise.resolve(),
    rolVeterinarioIds.length
      ? RolVeterinario.deleteMany({ _id: { $in: rolVeterinarioIds } })
      : Promise.resolve(),
    tipoVeterinarioIds.length
      ? TipoVeterinario.deleteMany({ _id: { $in: tipoVeterinarioIds } })
      : Promise.resolve(),
    medicamentoIds.length
      ? Medicamento.deleteMany({ _id: { $in: medicamentoIds } })
      : Promise.resolve(),
    procedimientoIds.length
      ? Procedimiento.deleteMany({ _id: { $in: procedimientoIds } })
      : Promise.resolve(),
    tipoAtencionIds.length
      ? TipoAtencion.deleteMany({ _id: { $in: tipoAtencionIds } })
      : Promise.resolve(),
    catalogoClinicoIds.length
      ? CatalogoClinico.deleteMany({ _id: { $in: catalogoClinicoIds } })
      : Promise.resolve(),
    tipoCatalogoClinicoIds.length
      ? TipoCatalogoClinico.deleteMany({ _id: { $in: tipoCatalogoClinicoIds } })
      : Promise.resolve(),
    cargoAdicionalIds.length
      ? CargoAdicional.deleteMany({ _id: { $in: cargoAdicionalIds } })
      : Promise.resolve(),
    vacunaIds.length ? Vacuna.deleteMany({ _id: { $in: vacunaIds } }) : Promise.resolve(),
    esquemasVacunasIds.length
      ? EsquemaVacunas.deleteMany({ _id: { $in: esquemasVacunasIds } })
      : Promise.resolve(),
    eliminarEmpresaEnRollback ? Empresa.findByIdAndDelete(empresaId) : Promise.resolve(),
  ]);
};

const clonarDatosEmpresaOrigen = async (params: {
  empresaOrigenId: string;
  empresaDestinoId: string;
  usuarioId: string;
  tablas?: TablaClonableEmpresa[];
  eliminarEmpresaEnRollback?: boolean;
}) => {
  const {
    empresaOrigenId,
    empresaDestinoId,
    usuarioId,
    tablas,
    eliminarEmpresaEnRollback = true,
  } = params;
  const tablasSet = new Set<TablaClonableEmpresa>(tablas ?? TABLAS_CLONABLES_VALIDAS);
  if (!tablasSet.size || empresaOrigenId === empresaDestinoId) {
    return;
  }

  const ahora = new Date();
  const origenObjectId = Types.ObjectId.isValid(empresaOrigenId)
    ? new Types.ObjectId(empresaOrigenId)
    : null;
  const idEmpresaOrigenVariantes = origenObjectId
    ? [empresaOrigenId, origenObjectId]
    : [empresaOrigenId];

  const [
    categoriasOrigen,
    examenesOrigen,
    especiesOrigen,
    razasOrigen,
    rolesVeterinarioOrigen,
    tiposVeterinarioOrigen,
    medicamentosOrigen,
    procedimientosOrigen,
    tiposAtencionOrigen,
    tiposCatalogoClinicoOrigen,
    catalogosClinicosOrigen,
    cargosAdicionalesOrigen,
    vacunasOrigen,
    esquemasVacunasOrigen,
  ] = await Promise.all([
    tablasSet.has('categorias') || tablasSet.has('examenes')
      ? Categoria.find({ empresa_Id: empresaOrigenId, estado: 'Activo' }).lean()
      : Promise.resolve([]),
    tablasSet.has('examenes')
      ? Examen.find({ empresa_Id: empresaOrigenId, estado: 'Activo' }).lean()
      : Promise.resolve([]),
    tablasSet.has('especies')
      ? Especie.find({ empresa_Id: empresaOrigenId, estado: 'Activo' }).lean()
      : Promise.resolve([]),
    tablasSet.has('razas')
      ? Raza.find({ empresa_Id: empresaOrigenId, estado: 'Activo' }).lean()
      : Promise.resolve([]),
    tablasSet.has('rolesVeterinario')
      ? RolVeterinario.collection
          .find({ idEmpresa: { $in: idEmpresaOrigenVariantes }, estado: 'Activo' })
          .toArray()
      : Promise.resolve([]),
    tablasSet.has('tiposVeterinario')
      ? TipoVeterinario.collection
          .find({ idEmpresa: { $in: idEmpresaOrigenVariantes }, estado: 'Activo' })
          .toArray()
      : Promise.resolve([]),
    tablasSet.has('medicamentos')
      ? Medicamento.find({ empresa_Id: empresaOrigenId, estado: 'Activo' }).lean()
      : Promise.resolve([]),
    tablasSet.has('procedimientos')
      ? Procedimiento.find({ empresa_Id: empresaOrigenId, estado: 'Activo' }).lean()
      : Promise.resolve([]),
    tablasSet.has('tiposAtencion')
      ? TipoAtencion.find({ empresa_Id: empresaOrigenId, estado: 'Activo' }).lean()
      : Promise.resolve([]),
    tablasSet.has('tiposCatalogoClinico') || tablasSet.has('catalogosClinicos')
      ? TipoCatalogoClinico.find({ empresa_Id: empresaOrigenId, estado: 'Activo' }).lean()
      : Promise.resolve([]),
    tablasSet.has('catalogosClinicos')
      ? CatalogoClinico.find({ empresa_Id: empresaOrigenId, estado: 'Activo' }).lean()
      : Promise.resolve([]),
    tablasSet.has('cargosAdicionales')
      ? CargoAdicional.find({ empresa_Id: empresaOrigenId, estado: 'Activo' }).lean()
      : Promise.resolve([]),
    tablasSet.has('vacunas')
      ? Vacuna.find({ empresa_Id: empresaOrigenId, estado: 'Activo' }).lean()
      : Promise.resolve([]),
    tablasSet.has('esquemasVacunas')
      ? EsquemaVacunas.find({ empresa_Id: empresaOrigenId, estado: 'Activo' }).lean()
      : Promise.resolve([]),
  ]);

  const categoriaIds: string[] = [];
  const examenIds: string[] = [];
  const especieIds: string[] = [];
  const razaIds: string[] = [];
  const rolVeterinarioIds: string[] = [];
  const tipoVeterinarioIds: string[] = [];
  const medicamentoIds: string[] = [];
  const procedimientoIds: string[] = [];
  const tipoAtencionIds: string[] = [];
  const tipoCatalogoClinicoIds: string[] = [];
  const catalogoClinicoIds: string[] = [];
  const cargoAdicionalIds: string[] = [];
  const vacunaIds: string[] = [];
  const esquemasVacunasIds: string[] = [];

  try {
    const categoriaMap = new Map<string, string>();

    if (tablasSet.has('categorias')) {
      const categoriasCreadas = categoriasOrigen.length
        ? await Categoria.insertMany(
            categoriasOrigen.map(
              ({
                _id,
                usuarioCrea_id,
                usuarioModifica_id,
                fechaHora_Crea,
                fechaHora_Modifica,
                ...categoria
              }) => ({
                ...categoria,
                empresa_Id: empresaDestinoId,
                usuarioCrea_id: usuarioId,
                usuarioModifica_id: usuarioId,
                fechaHora_Crea: ahora,
                fechaHora_Modifica: ahora,
              }),
            ),
          )
        : [];

      categoriaIds.push(...categoriasCreadas.map((categoria) => String(categoria._id)));
      categoriasOrigen.forEach((categoria, index) => {
        const destinoId = categoriasCreadas[index]?._id;
        if (destinoId) {
          categoriaMap.set(String(categoria._id), String(destinoId));
        }
      });
    } else if (tablasSet.has('examenes') && categoriasOrigen.length) {
      const categoriasDestino = await Categoria.find({
        empresa_Id: empresaDestinoId,
        estado: 'Activo',
      }).lean();
      const categoriasReferenciadas = new Set(
        examenesOrigen.map((examen) => String(examen.categoria)),
      );
      const faltantesOrigen: Array<(typeof categoriasOrigen)[number]> = [];

      for (const catOrigen of categoriasOrigen) {
        const siglaNorm = catOrigen.sigla.trim().toLowerCase();
        const nombreNorm = catOrigen.nombre.trim().toLowerCase();
        const existente = categoriasDestino.find(
          (catDestino) =>
            catDestino.sigla.trim().toLowerCase() === siglaNorm ||
            catDestino.nombre.trim().toLowerCase() === nombreNorm,
        );

        if (existente) {
          categoriaMap.set(String(catOrigen._id), String(existente._id));
        } else if (categoriasReferenciadas.has(String(catOrigen._id))) {
          faltantesOrigen.push(catOrigen);
        }
      }

      if (faltantesOrigen.length) {
        const categoriasFaltantesCreadas = await Categoria.insertMany(
          faltantesOrigen.map(
            ({
              _id,
              usuarioCrea_id,
              usuarioModifica_id,
              fechaHora_Crea,
              fechaHora_Modifica,
              ...categoria
            }) => ({
              ...categoria,
              empresa_Id: empresaDestinoId,
              usuarioCrea_id: usuarioId,
              usuarioModifica_id: usuarioId,
              fechaHora_Crea: ahora,
              fechaHora_Modifica: ahora,
            }),
          ),
        );

        categoriaIds.push(...categoriasFaltantesCreadas.map((cat) => String(cat._id)));
        faltantesOrigen.forEach((catOrigen, index) => {
          const destinoId = categoriasFaltantesCreadas[index]?._id;
          if (destinoId) {
            categoriaMap.set(String(catOrigen._id), String(destinoId));
          }
        });
      }
    }

    if (tablasSet.has('examenes')) {
      const examenesParaInsertar = examenesOrigen
        .map(
          ({
            _id,
            usuarioCrea_id,
            usuarioModifica_id,
            fechaHora_Crea,
            fechaHora_Modifica,
            ...examen
          }) => {
            const categoriaDestinoId = categoriaMap.get(String(examen.categoria));
            if (!categoriaDestinoId) {
              return null;
            }

            return {
              ...examen,
              categoria: categoriaDestinoId,
              empresa_Id: empresaDestinoId,
              usuarioCrea_id: usuarioId,
              usuarioModifica_id: usuarioId,
              fechaHora_Crea: ahora,
              fechaHora_Modifica: ahora,
            };
          },
        )
        .filter((examen): examen is NonNullable<typeof examen> => examen !== null);

      const examenesCreados = examenesParaInsertar.length
        ? await Examen.insertMany(examenesParaInsertar)
        : [];

      examenIds.push(...examenesCreados.map((examen) => String(examen._id)));
    }

    if (tablasSet.has('especies')) {
      const especiesCreadas = especiesOrigen.length
        ? await Especie.insertMany(
            especiesOrigen.map(
              ({
                _id,
                usuarioCrea_id,
                usuarioModifica_id,
                fechaHora_Crea,
                fechaHora_Modifica,
                ...especie
              }) => ({
                ...especie,
                empresa_Id: empresaDestinoId,
                usuarioCrea_id: usuarioId,
                usuarioModifica_id: usuarioId,
                fechaHora_Crea: ahora,
                fechaHora_Modifica: ahora,
              }),
            ),
          )
        : [];

      especieIds.push(...especiesCreadas.map((especie) => String(especie._id)));
    }

    if (tablasSet.has('razas')) {
      const razasCreadas = razasOrigen.length
        ? await Raza.insertMany(
            razasOrigen.map(
              ({
                _id,
                usuarioCrea_id,
                usuarioModifica_id,
                fechaHora_Crea,
                fechaHora_Modifica,
                ...raza
              }) => ({
                ...raza,
                empresa_Id: empresaDestinoId,
                usuarioCrea_id: usuarioId,
                usuarioModifica_id: usuarioId,
                fechaHora_Crea: ahora,
                fechaHora_Modifica: ahora,
              }),
            ),
          )
        : [];

      razaIds.push(...razasCreadas.map((raza) => String(raza._id)));
    }

    if (tablasSet.has('rolesVeterinario')) {
      const rolesVeterinarioCreados = rolesVeterinarioOrigen.length
        ? await RolVeterinario.insertMany(
            rolesVeterinarioOrigen.map(
              ({
                _id,
                usuarioCrea,
                usuarioModifica,
                fechaHora_crea,
                fechaHora_modifica,
                ...rolVeterinario
              }) => ({
                ...rolVeterinario,
                idEmpresa: empresaDestinoId,
                usuarioCrea: usuarioId,
                usuarioModifica: usuarioId,
                fechaHora_crea: ahora,
                fechaHora_modifica: ahora,
              }),
            ),
          )
        : [];

      rolVeterinarioIds.push(
        ...rolesVeterinarioCreados.map((rolVeterinario) => String(rolVeterinario._id)),
      );
    }

    if (tablasSet.has('tiposVeterinario')) {
      const tiposVeterinarioCreados = tiposVeterinarioOrigen.length
        ? await TipoVeterinario.insertMany(
            tiposVeterinarioOrigen.map(
              ({
                _id,
                usuarioCreo,
                usuarioCrea,
                usuarioModifica,
                fechaHora_crea,
                fechaHora_modifica,
                ...tipoVeterinario
              }) => ({
                ...tipoVeterinario,
                idEmpresa: empresaDestinoId,
                usuarioCrea: usuarioId,
                usuarioModifica: usuarioId,
                fechaHora_crea: ahora,
                fechaHora_modifica: ahora,
              }),
            ),
          )
        : [];

      tipoVeterinarioIds.push(
        ...tiposVeterinarioCreados.map((tipoVeterinario) => String(tipoVeterinario._id)),
      );
    }

    if (tablasSet.has('medicamentos')) {
      const medicamentosCreados = medicamentosOrigen.length
        ? await Medicamento.insertMany(
            medicamentosOrigen.map(
              ({
                _id,
                usuarioCrea_id,
                usuarioModifica_id,
                fechaHora_Crea,
                fechaHora_Modifica,
                ...medicamento
              }) => ({
                ...medicamento,
                empresa_Id: empresaDestinoId,
                usuarioCrea_id: usuarioId,
                usuarioModifica_id: usuarioId,
                fechaHora_Crea: ahora,
                fechaHora_Modifica: ahora,
              }),
            ),
          )
        : [];

      medicamentoIds.push(...medicamentosCreados.map((medicamento) => String(medicamento._id)));
    }

    if (tablasSet.has('procedimientos')) {
      const procedimientosCreados = procedimientosOrigen.length
        ? await Procedimiento.insertMany(
            procedimientosOrigen.map(
              ({
                _id,
                usuarioCrea_id,
                usuarioModifica_id,
                fechaHora_Crea,
                fechaHora_Modifica,
                ...procedimiento
              }) => ({
                ...procedimiento,
                empresa_Id: empresaDestinoId,
                usuarioCrea_id: usuarioId,
                usuarioModifica_id: usuarioId,
                fechaHora_Crea: ahora,
                fechaHora_Modifica: ahora,
              }),
            ),
          )
        : [];

      procedimientoIds.push(
        ...procedimientosCreados.map((procedimiento) => String(procedimiento._id)),
      );
    }

    if (tablasSet.has('tiposAtencion')) {
      const tiposAtencionCreados = tiposAtencionOrigen.length
        ? await TipoAtencion.insertMany(
            tiposAtencionOrigen.map(
              ({
                _id,
                usuarioCrea_id,
                usuarioModifica_id,
                fechaHora_Crea,
                fechaHora_Modifica,
                ...tipoAtencion
              }) => ({
                ...tipoAtencion,
                empresa_Id: empresaDestinoId,
                usuarioCrea_id: usuarioId,
                usuarioModifica_id: usuarioId,
                fechaHora_Crea: ahora,
                fechaHora_Modifica: ahora,
              }),
            ),
          )
        : [];

      tipoAtencionIds.push(...tiposAtencionCreados.map((tipoAtencion) => String(tipoAtencion._id)));
    }

    const tipoCatalogoClinicoMap = new Map<string, string>();

    if (tablasSet.has('tiposCatalogoClinico')) {
      const tiposCatalogoClinicoCreados = tiposCatalogoClinicoOrigen.length
        ? await TipoCatalogoClinico.insertMany(
            tiposCatalogoClinicoOrigen.map(
              ({
                _id,
                usuarioCrea_id,
                usuarioModifica_id,
                fechaHora_Crea,
                fechaHora_Modifica,
                ...tipoCatalogoClinico
              }) => ({
                ...tipoCatalogoClinico,
                empresa_Id: empresaDestinoId,
                usuarioCrea_id: usuarioId,
                usuarioModifica_id: usuarioId,
                fechaHora_Crea: ahora,
                fechaHora_Modifica: ahora,
              }),
            ),
          )
        : [];

      tipoCatalogoClinicoIds.push(
        ...tiposCatalogoClinicoCreados.map((tipoCatalogoClinico) =>
          String(tipoCatalogoClinico._id),
        ),
      );

      tiposCatalogoClinicoOrigen.forEach((tipoCatalogoClinico, index) => {
        const destinoId = tiposCatalogoClinicoCreados[index]?._id;
        if (destinoId) {
          tipoCatalogoClinicoMap.set(String(tipoCatalogoClinico._id), String(destinoId));
        }
      });
    } else if (tablasSet.has('catalogosClinicos') && tiposCatalogoClinicoOrigen.length) {
      const tiposDestino = await TipoCatalogoClinico.find({
        empresa_Id: empresaDestinoId,
      }).lean();
      const tiposReferenciados = new Set(
        catalogosClinicosOrigen.map((item) => String(item.tipoCatalogoClinico_Id)),
      );
      const faltantesOrigen: Array<(typeof tiposCatalogoClinicoOrigen)[number]> = [];

      for (const tipoOrigen of tiposCatalogoClinicoOrigen) {
        const codigoNorm = tipoOrigen.codigo.trim().toUpperCase();
        const nombreNorm = tipoOrigen.nombre.trim().toLowerCase();
        const existente = tiposDestino.find(
          (tipoDestino) =>
            tipoDestino.codigo.trim().toUpperCase() === codigoNorm ||
            (tipoDestino.estado === 'Activo' &&
              tipoDestino.nombre.trim().toLowerCase() === nombreNorm),
        );

        if (existente) {
          if (existente.estado !== 'Activo' && tiposReferenciados.has(String(tipoOrigen._id))) {
            await TipoCatalogoClinico.findByIdAndUpdate(existente._id, {
              estado: 'Activo',
              usuarioModifica_id: usuarioId,
              fechaHora_Modifica: ahora,
            });
          }
          tipoCatalogoClinicoMap.set(String(tipoOrigen._id), String(existente._id));
        } else if (tiposReferenciados.has(String(tipoOrigen._id))) {
          faltantesOrigen.push(tipoOrigen);
        }
      }

      if (faltantesOrigen.length) {
        const tiposFaltantesCreados = await TipoCatalogoClinico.insertMany(
          faltantesOrigen.map(
            ({
              _id,
              usuarioCrea_id,
              usuarioModifica_id,
              fechaHora_Crea,
              fechaHora_Modifica,
              ...tipoCatalogoClinico
            }) => ({
              ...tipoCatalogoClinico,
              empresa_Id: empresaDestinoId,
              usuarioCrea_id: usuarioId,
              usuarioModifica_id: usuarioId,
              fechaHora_Crea: ahora,
              fechaHora_Modifica: ahora,
            }),
          ),
        );

        tipoCatalogoClinicoIds.push(...tiposFaltantesCreadasIdStrings(tiposFaltantesCreados));
        faltantesOrigen.forEach((tipoOrigen, index) => {
          const destinoId = tiposFaltantesCreados[index]?._id;
          if (destinoId) {
            tipoCatalogoClinicoMap.set(String(tipoOrigen._id), String(destinoId));
          }
        });
      }
    }

    if (tablasSet.has('catalogosClinicos')) {
      const catalogosClinicosParaInsertar = catalogosClinicosOrigen
        .map(
          ({
            _id,
            usuarioCrea_id,
            usuarioModifica_id,
            fechaHora_Crea,
            fechaHora_Modifica,
            ...catalogoClinico
          }) => {
            const tipoCatalogoClinicoDestinoId = tipoCatalogoClinicoMap.get(
              String(catalogoClinico.tipoCatalogoClinico_Id),
            );
            if (!tipoCatalogoClinicoDestinoId) {
              return null;
            }

            return {
              ...catalogoClinico,
              tipoCatalogoClinico_Id: tipoCatalogoClinicoDestinoId,
              empresa_Id: empresaDestinoId,
              usuarioCrea_id: usuarioId,
              usuarioModifica_id: usuarioId,
              fechaHora_Crea: ahora,
              fechaHora_Modifica: ahora,
            };
          },
        )
        .filter(
          (catalogoClinico): catalogoClinico is NonNullable<typeof catalogoClinico> =>
            catalogoClinico !== null,
        );

      const catalogosClinicosCreados = catalogosClinicosParaInsertar.length
        ? await CatalogoClinico.insertMany(catalogosClinicosParaInsertar)
        : [];

      catalogoClinicoIds.push(
        ...catalogosClinicosCreados.map((catalogoClinico) => String(catalogoClinico._id)),
      );
    }

    if (tablasSet.has('cargosAdicionales')) {
      const cargosAdicionalesCreados = cargosAdicionalesOrigen.length
        ? await CargoAdicional.insertMany(
            cargosAdicionalesOrigen.map(
              ({
                _id,
                usuarioCrea_id,
                usuarioModifica_id,
                fechaHora_Crea,
                fechaHora_Modifica,
                ...cargoAdicional
              }) => ({
                ...cargoAdicional,
                empresa_Id: empresaDestinoId,
                usuarioCrea_id: usuarioId,
                usuarioModifica_id: usuarioId,
                fechaHora_Crea: ahora,
                fechaHora_Modifica: ahora,
              }),
            ),
          )
        : [];

      cargoAdicionalIds.push(
        ...cargosAdicionalesCreados.map((cargoAdicional) => String(cargoAdicional._id)),
      );
    }

    if (tablasSet.has('vacunas')) {
      const vacunasCreadas = vacunasOrigen.length
        ? await Vacuna.insertMany(
            vacunasOrigen.map(
              ({
                _id,
                usuarioCrea_id,
                usuarioModifica_id,
                fechaHora_Crea,
                fechaHora_Modifica,
                ...vacuna
              }: any) => ({
                ...vacuna,
                empresa_Id: empresaDestinoId,
                usuarioCrea_id: usuarioId,
                usuarioModifica_id: usuarioId,
                fechaHora_Crea: ahora,
                fechaHora_Modifica: ahora,
              }),
            ),
          )
        : [];

      vacunaIds.push(...vacunasCreadas.map((vacuna) => String(vacuna._id)));
    }

    if (tablasSet.has('esquemasVacunas')) {
      const esquemasVacunasCreados = esquemasVacunasOrigen.length
        ? await EsquemaVacunas.insertMany(
            esquemasVacunasOrigen.map(
              ({
                _id,
                usuarioCrea_id,
                usuarioModifica_id,
                fechaHora_Crea,
                fechaHora_Modifica,
                ...esquema
              }: any) => ({
                ...esquema,
                empresa_Id: empresaDestinoId,
                usuarioCrea_id: usuarioId,
                usuarioModifica_id: usuarioId,
                fechaHora_Crea: ahora,
                fechaHora_Modifica: ahora,
              }),
            ),
          )
        : [];

      esquemasVacunasIds.push(...esquemasVacunasCreados.map((esquema) => String(esquema._id)));
    }
  } catch (error) {
    await rollbackClonedData({
      empresaId: empresaDestinoId,
      eliminarEmpresaEnRollback,
      categoriaIds,
      examenIds,
      especieIds,
      razaIds,
      rolVeterinarioIds,
      tipoVeterinarioIds,
      medicamentoIds,
      procedimientoIds,
      tipoAtencionIds,
      tipoCatalogoClinicoIds,
      catalogoClinicoIds,
      cargoAdicionalIds,
      vacunaIds,
      esquemasVacunasIds,
    });
    throw error;
  }
};

const tiposFaltantesCreadasIdStrings = (items: Array<{ _id: unknown }>): string[] =>
  items.map((item) => String(item._id));

const eliminarDatosAsociadosEmpresa = async (empresaId: string) => {
  await Promise.all([
    Categoria.deleteMany({ empresa_Id: empresaId }),
    Examen.deleteMany({ empresa_Id: empresaId }),
    Especie.deleteMany({ empresa_Id: empresaId }),
    Raza.deleteMany({ empresa_Id: empresaId }),
    TipoVeterinario.deleteMany({ idEmpresa: empresaId }),
    RolVeterinario.deleteMany({ idEmpresa: empresaId }),
    Medicamento.deleteMany({ empresa_Id: empresaId }),
    Procedimiento.deleteMany({ empresa_Id: empresaId }),
    TipoAtencion.deleteMany({ empresa_Id: empresaId }),
    CatalogoClinico.deleteMany({ empresa_Id: empresaId }),
    TipoCatalogoClinico.deleteMany({ empresa_Id: empresaId }),
    CargoAdicional.deleteMany({ empresa_Id: empresaId }),
    Vacuna.deleteMany({ empresa_Id: empresaId }),
    EsquemaVacunas.deleteMany({ empresa_Id: empresaId }),
    UserModel.deleteMany({ 'empresa.empresaId': empresaId }),
  ]);
};

// Consultar todas las empresas (solo activas)
export async function obtenerEmpresas(_req: Request, res: Response) {
  try {
    const empresas = await Empresa.find({ estadoEmpresa: 'Activo' });
    return res
      .status(200)
      .json(buildResponse({ data: empresas, mensaje: 'Empresas obtenidas correctamente' }));
  } catch (error) {
    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al obtener empresas' }));
  }
}

// Consultar empresa por ID
export async function obtenerEmpresaPorId(req: Request, res: Response) {
  try {
    const { id } = req.params;
    if (!id) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'ID requerido' }));
    }
    const empresa = await Empresa.findById(id);
    if (!empresa || empresa.estadoEmpresa !== 'Activo') {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Empresa no encontrada' }));
    }
    return res.status(200).json(buildResponse({ data: empresa, mensaje: 'Empresa encontrada' }));
  } catch (error) {
    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al buscar empresa' }));
  }
}

// Agregar empresa
export async function agregarEmpresa(req: Request, res: Response) {
  try {
    const now = new Date();
    const usuarioId = getAuthenticatedUserId(req);
    const { copiarDatosOrigen, ...empresaPayload } = req.body as { copiarDatosOrigen?: boolean };
    const nuevaEmpresa = new Empresa({
      ...empresaPayload,
      usuarioCrea: usuarioId,
      fechaHora_crea: now,
      usuarioModifica: usuarioId,
      fechaHora_modifica: now,
    });
    await nuevaEmpresa.save();

    if (copiarDatosOrigen) {
      const usuarioLogueado = await UserModel.findById(usuarioId).lean();
      const empresaOrigenId = usuarioLogueado?.empresa?.empresaId?.trim();

      if (!empresaOrigenId) {
        await Empresa.findByIdAndDelete(nuevaEmpresa._id);
        return res.status(200).json(
          buildResponse({
            error: true,
            codigo: 400,
            mensaje: 'No se pudo determinar la empresa origen del usuario logueado',
          }),
        );
      }

      await clonarDatosEmpresaOrigen({
        empresaOrigenId,
        empresaDestinoId: String(nuevaEmpresa._id),
        usuarioId,
      });
    }

    return res
      .status(201)
      .json(
        buildResponse({ data: nuevaEmpresa, mensaje: 'Empresa creada correctamente', codigo: 201 }),
      );
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000 &&
      'keyPattern' in error
    ) {
      const duplicatedError = error as {
        keyPattern?: Record<string, unknown>;
      };

      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 409,
          mensaje: getDuplicateEmpresaMessage(duplicatedError.keyPattern ?? {}),
        }),
      );
    }

    const validationMessage = getValidationEmpresaMessage(error);
    if (validationMessage) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 400,
          mensaje: validationMessage,
        }),
      );
    }

    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al crear empresa' }));
  }
}

// Consultar estado de datos en tablas clonables para una empresa
export async function obtenerEstadoTablasEmpresa(req: Request, res: Response) {
  try {
    const { id } = req.params;
    if (!id || !Types.ObjectId.isValid(id)) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'ID de empresa no válido' }));
    }

    const estadoTablas = await consultarEstadoTablas(id);
    return res.status(200).json(
      buildResponse({
        data: estadoTablas,
        mensaje: 'Estado de tablas obtenido correctamente',
      }),
    );
  } catch {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al consultar el estado de las tablas de la empresa',
      }),
    );
  }
}

// Modificar empresa
export async function modificarEmpresa(req: Request, res: Response) {
  try {
    const { id } = req.params;
    if (!id) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'ID requerido' }));
    }
    const now = new Date();
    const usuarioModifica = getAuthenticatedUserId(req);
    const {
      copiarDatosOrigen: _copiarDatosOrigen,
      tablasACopiar,
      ...empresaPayload
    } = req.body as {
      copiarDatosOrigen?: boolean;
      tablasACopiar?: unknown[];
    };
    const updateData = {
      ...empresaPayload,
      usuarioModifica,
      fechaHora_modifica: now,
    };
    const empresaActualizada = await Empresa.findByIdAndUpdate(id, updateData, { new: true });
    if (!empresaActualizada) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Empresa no encontrada' }));
    }

    if (Array.isArray(tablasACopiar) && tablasACopiar.length > 0) {
      const tablasValidas = tablasACopiar.filter(
        (tabla): tabla is TablaClonableEmpresa =>
          typeof tabla === 'string' && TABLAS_CLONABLES_VALIDAS.has(tabla as TablaClonableEmpresa),
      );

      if (tablasValidas.length > 0) {
        const usuarioLogueado = Types.ObjectId.isValid(usuarioModifica)
          ? await UserModel.findById(usuarioModifica).lean()
          : null;
        const empresaOrigenId = usuarioLogueado?.empresa?.empresaId?.trim();

        if (!empresaOrigenId) {
          return res.status(200).json(
            buildResponse({
              error: true,
              codigo: 400,
              mensaje: 'No se pudo determinar la empresa origen del usuario logueado',
            }),
          );
        }

        if (empresaOrigenId !== String(id)) {
          const estadoActual = await consultarEstadoTablas(String(id));
          const tablasPendientes = tablasValidas.filter((tabla) => !estadoActual[tabla]);

          if (tablasPendientes.length > 0) {
            await clonarDatosEmpresaOrigen({
              empresaOrigenId,
              empresaDestinoId: String(id),
              usuarioId: usuarioModifica,
              tablas: tablasPendientes,
              eliminarEmpresaEnRollback: false,
            });
          }
        }
      }
    }

    return res
      .status(200)
      .json(
        buildResponse({ data: empresaActualizada, mensaje: 'Empresa actualizada correctamente' }),
      );
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000 &&
      'keyPattern' in error
    ) {
      const duplicatedError = error as {
        keyPattern?: Record<string, unknown>;
      };

      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 409,
          mensaje: getDuplicateEmpresaMessage(duplicatedError.keyPattern ?? {}),
        }),
      );
    }

    const validationMessage = getValidationEmpresaMessage(error);
    if (validationMessage) {
      return res.status(200).json(
        buildResponse({
          error: true,
          codigo: 400,
          mensaje: validationMessage,
        }),
      );
    }

    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al actualizar empresa' }));
  }
}

// Conserva la empresa, sus usuarios y los menús de ambos.
export async function vaciarDatosEmpresa(req: Request, res: Response) {
  const fallo = (codigo: number, mensaje: string) =>
    res.status(200).json(buildResponse({ error: true, codigo, mensaje }));
  const { id } = req.params;
  const rut = req.body?.rutEmpresa;
  if (!/^[a-f\d]{24}$/i.test(id) || typeof rut !== 'string' || !rut.trim()) {
    return fallo(400, 'Indica una empresa y confirma su RUT.');
  }
  const usuarioId = getAuthenticatedUserId(req);
  if (!Types.ObjectId.isValid(usuarioId)) return fallo(403, 'Operación no autorizada.');

  try {
    const empresaId = new Types.ObjectId(id);
    const resultado = await Empresa.db.transaction(async (session) => {
      const usuario = await UserModel.findById(usuarioId)
        .select('tipoUsuario estadoUsuario estado empresa.empresaId')
        .session(session)
        .lean();
      const propia = usuario?.empresa?.empresaId?.trim();
      if (
        usuario?.tipoUsuario !== 'Administración' ||
        usuario.estadoUsuario !== 'Activo' ||
        usuario.estado === 'Borrado' ||
        !propia || !Types.ObjectId.isValid(propia) || empresaId.equals(propia)
      ) {
        return { codigo: 403, mensaje: 'Solo Administración puede vaciar datos de otra empresa.' };
      }
      const empresa = await Empresa.findById(empresaId).select('rutEmpresa').session(session).lean();
      if (!empresa) return { codigo: 404, mensaje: 'Empresa no encontrada.' };
      if (rut.trim().toUpperCase() !== empresa.rutEmpresa.trim().toUpperCase()) {
        return { codigo: 400, mensaje: 'El RUT no coincide con la empresa seleccionada.' };
      }

      // Hay registros históricos con el identificador como texto y otros como ObjectId.
      const ids = { $in: [empresaId, empresaId.toHexString()] };
      const modelos = [
        EvolucionHospitalizacion, Hospitalizacion, MovimientoArticulo, MovimientoInventario,
        Atencion, Ficha, Inventario, ArticuloInventario, CategoriaInventario,
        EsquemaVacunas, Vacuna, CatalogoClinico, TipoCatalogoClinico, CargoAdicional,
        TipoAtencion, Procedimiento, Medicamento, Examen, Categoria, Raza, Especie,
      ];
      let eliminados = 0;
      for (const modelo of modelos) {
        const resultado = await modelo.collection.deleteMany({ empresa_Id: ids }, { session });
        eliminados += resultado.deletedCount;
      }
      for (const modelo of [TipoVeterinario, RolVeterinario]) {
        const resultado = await modelo.collection.deleteMany({ idEmpresa: ids }, { session });
        eliminados += resultado.deletedCount;
      }
      return { codigo: 200, mensaje: 'Datos eliminados correctamente.', eliminados };
    });
    if (!('eliminados' in resultado)) return fallo(resultado.codigo, resultado.mensaje);
    return res.status(200).json(buildResponse({
      data: { eliminados: resultado.eliminados },
      mensaje: resultado.mensaje,
    }));
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 20) {
      return fallo(500, 'No se puede vaciar la empresa: MongoDB debe admitir transacciones.');
    }
    return fallo(500, 'No se pudo completar el vaciado. Verifica los datos antes de reintentar.');
  }
}

// Eliminar empresa y todos sus datos asociados
export async function eliminarEmpresa(req: Request, res: Response) {
  try {
    const { id } = req.params;
    if (!id) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'ID requerido' }));
    }

    const empresaEliminada = await Empresa.findById(id);
    if (!empresaEliminada) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Empresa no encontrada' }));
    }

    await eliminarDatosAsociadosEmpresa(id);
    await Empresa.findByIdAndDelete(id);

    return res
      .status(200)
      .json(buildResponse({ data: empresaEliminada, mensaje: 'Empresa eliminada correctamente' }));
  } catch (error) {
    return res
      .status(200)
      .json(buildResponse({ error: true, codigo: 500, mensaje: 'Error al eliminar empresa' }));
  }
}

// Modificar solo el menú de la empresa
export async function modificarMenuEmpresa(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { MenuItem } = req.body;
    if (!id) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'ID requerido' }));
    }
    if (!MenuItem || !Array.isArray(MenuItem)) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 400, mensaje: 'MenuItem debe ser un array' }));
    }
    const empresaActualizada = await Empresa.findByIdAndUpdate(id, { MenuItem }, { new: true });
    if (!empresaActualizada) {
      return res
        .status(200)
        .json(buildResponse({ error: true, codigo: 404, mensaje: 'Empresa no encontrada' }));
    }

    const ordenEmpresa = new Map<string, number>();
    construirOrdenMenu(MenuItem as MenuItem[], ordenEmpresa);
    const usuariosEmpresa = await UserModel.find({ 'empresa.empresaId': String(id) })
      .select('_id MenuItem')
      .lean();
    const actualizacionesUsuarios = usuariosEmpresa
      .filter((usuario) => usuario.MenuItem?.length)
      .map((usuario) => ({
        updateOne: {
          filter: { _id: usuario._id },
          update: {
            $set: {
              MenuItem: ordenarMenuUsuario(usuario.MenuItem as MenuItem[], ordenEmpresa),
            },
          },
        },
      }));

    if (actualizacionesUsuarios.length) {
      await UserModel.bulkWrite(actualizacionesUsuarios);
    }

    return res.status(200).json(
      buildResponse({
        data: empresaActualizada,
        mensaje: 'Menú de la empresa actualizado correctamente',
      }),
    );
  } catch (error) {
    return res.status(200).json(
      buildResponse({
        error: true,
        codigo: 500,
        mensaje: 'Error al actualizar el menú de la empresa',
      }),
    );
  }
}
