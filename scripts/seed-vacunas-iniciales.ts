import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const empresaId = '69dda91034ad6e002d043b60';

interface Dosis {
  numeroDosis: number;
  mesesDesdePrimera: number;
  descripcion: string;
}

interface EsquemaVacunaDoc {
  nombre: string;
  descripcion: string;
  dosis: Dosis[];
  empresa_Id: string;
  estado: string;
  usuarioCrea_id?: string;
  fechaHora_Crea: Date;
  usuarioModifica_id?: string;
  fechaHora_Modifica: Date;
}

interface VacunaDoc {
  nombre: string;
  descripcion: string;
  precio: number;
  esquemaVacuna_Id?: string;
  empresa_Id: string;
  estado: string;
  usuarioCrea_id?: string;
  fechaHora_Crea: Date;
  usuarioModifica_id?: string;
  fechaHora_Modifica: Date;
}

// Esquemas de vacunas predeterminados
const esquemasData: EsquemaVacunaDoc[] = [
  {
    nombre: 'Bordetella - 1 dosis',
    descripcion: 'Esquema de vacunación para Bordetella bronchiseptica (Tos de las perreras)',
    dosis: [
      { numeroDosis: 1, mesesDesdePrimera: 0, descripcion: 'Dosis única' },
    ],
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
  {
    nombre: 'Calicivirus felino - 2 dosis',
    descripcion: 'Esquema de vacunación para Calicivirus felino',
    dosis: [
      { numeroDosis: 1, mesesDesdePrimera: 0, descripcion: 'Primera dosis' },
      { numeroDosis: 2, mesesDesdePrimera: 1, descripcion: 'Segunda dosis (1 mes)' },
    ],
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
  {
    nombre: 'Leptospirosis - 2 dosis',
    descripcion: 'Esquema de vacunación para Leptospirosis',
    dosis: [
      { numeroDosis: 1, mesesDesdePrimera: 0, descripcion: 'Primera dosis' },
      { numeroDosis: 2, mesesDesdePrimera: 2, descripcion: 'Segunda dosis (2 meses)' },
    ],
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
  {
    nombre: 'Leucemia Felina (FeLV) - 2 dosis',
    descripcion: 'Esquema de vacunación para Leucemia Felina',
    dosis: [
      { numeroDosis: 1, mesesDesdePrimera: 0, descripcion: 'Primera dosis' },
      { numeroDosis: 2, mesesDesdePrimera: 2, descripcion: 'Segunda dosis (2 meses)' },
    ],
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
  {
    nombre: 'Panleucopenia Felina - 2 dosis',
    descripcion: 'Esquema de vacunación para Panleucopenia felina',
    dosis: [
      { numeroDosis: 1, mesesDesdePrimera: 0, descripcion: 'Primera dosis' },
      { numeroDosis: 2, mesesDesdePrimera: 1, descripcion: 'Segunda dosis (1 mes)' },
    ],
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
  {
    nombre: 'DHPP - 3 dosis',
    descripcion: 'Esquema de vacunación para Parvovirus y Distemper (DHPP)',
    dosis: [
      { numeroDosis: 1, mesesDesdePrimera: 0, descripcion: 'Primera dosis' },
      { numeroDosis: 2, mesesDesdePrimera: 1, descripcion: 'Segunda dosis (1 mes)' },
      { numeroDosis: 3, mesesDesdePrimera: 3, descripcion: 'Tercera dosis (3 meses)' },
    ],
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
  {
    nombre: 'Rabia - 1 dosis',
    descripcion: 'Esquema de vacunación para Rabia',
    dosis: [
      { numeroDosis: 1, mesesDesdePrimera: 0, descripcion: 'Dosis única' },
    ],
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
];

// Vacunas con precios en USD
const vacunasData = [
  {
    nombre: 'Bordetella bronchiseptica',
    descripcion: 'Vacuna contra Bordetella bronchiseptica (Tos de las perreras)',
    precio: 22000,
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
  {
    nombre: 'Calicivirus felino',
    descripcion: 'Vacuna contra Calicivirus felino',
    precio: 28000,
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
  {
    nombre: 'Leptospirosis',
    descripcion: 'Vacuna contra Leptospirosis',
    precio: 20000,
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
  {
    nombre: 'Leucemia felina (FeLV)',
    descripcion: 'Vacuna contra la leucemia felina',
    precio: 32000,
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
  {
    nombre: 'Panleucopenia (Felina)',
    descripcion: 'Vacuna contra Panleucopenia felina',
    precio: 30000,
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
  {
    nombre: 'Parvovirus y Distemper (DHPP)',
    descripcion: 'Vacuna combinada contra Distemper, Hepatitis, Parvovirus y Parainfluenza',
    precio: 35000,
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
  {
    nombre: 'Rabia',
    descripcion: 'Vacuna contra la rabia',
    precio: 25000,
    empresa_Id: empresaId,
    estado: 'Activo',
    fechaHora_Crea: new Date(),
    fechaHora_Modifica: new Date(),
  },
];

async function seedData() {
  try {
    const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/lavet-online';
    
    console.log('🔗 Conectando a MongoDB...');
    await mongoose.connect(mongoUri);
    console.log('✓ Conectado a MongoDB');

    const db = mongoose.connection.db;

    // Limpiar colecciones existentes para esta empresa
    await db?.collection('esquemavacunas').deleteMany({ empresa_Id: empresaId });
    console.log('✓ Esquemas anteriores eliminados');

    // Limpiar vacunas anteriores
    await db?.collection('vacunas').deleteMany({ empresa_Id: empresaId });
    console.log('✓ Vacunas anteriores eliminadas');

    // Insertar esquemas
    const esquemasInsertados = await db?.collection('esquemavacunas').insertMany(esquemasData);
    const esquemaIds: string[] = [];
    if (esquemasInsertados?.insertedIds) {
      Object.values(esquemasInsertados.insertedIds).forEach((id: any) => {
        esquemaIds.push(id.toString());
      });
    }
    console.log(`✓ ${esquemaIds.length} esquemas insertados`);

    // Mapeo de índices: vacuna[i] con esquema[i]
    const vacunasConEsquemas: VacunaDoc[] = vacunasData.map((vacuna, index) => ({
      ...vacuna,
      esquemaVacuna_Id: esquemaIds[index] || undefined,
    }));

    // Insertar vacunas
    await db?.collection('vacunas').insertMany(vacunasConEsquemas);
    console.log(`✓ ${vacunasConEsquemas.length} vacunas insertadas`);

    // Mostrar resultado
    console.log('\n📊 ======== ESQUEMAS Y VACUNAS CARGADAS ========');
    console.log(`Empresa: ${empresaId}\n`);

    console.log('📋 ESQUEMAS CREADOS:');
    esquemasData.forEach((esquema, i) => {
      console.log(`  ${i + 1}. ${esquema.nombre}`);
      esquema.dosis.forEach((d) => {
        const meses = d.mesesDesdePrimera === 0 ? 'Día 0' : `Mes ${d.mesesDesdePrimera}`;
        console.log(`     - Dosis ${d.numeroDosis}: ${meses} (${d.descripcion})`);
      });
    });

    console.log('\n💉 VACUNAS CREADAS (CON ESQUEMAS ASOCIADOS):');
    vacunasConEsquemas.forEach((vacuna, i) => {
      const esquema = esquemasData[i];
      console.log(`  ${i + 1}. ${vacuna.nombre}`);
      console.log(`     Precio: US$${vacuna.precio.toLocaleString()}`);
      console.log(`     Esquema: ${esquema.nombre} (${esquema.dosis.length} dosis)`);
      console.log(`     Descripción: ${vacuna.descripcion}`);
      console.log('');
    });

    console.log('✓ Seed completado exitosamente\n');

    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Error durante el seed:', error);
    process.exit(1);
  }
}

seedData();
