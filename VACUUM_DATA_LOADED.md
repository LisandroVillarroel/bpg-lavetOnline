# Datos de Vacunas y Esquemas Cargados

## Empresa: `69dda91034ad6e002d043b60`

### Esquemas de Vacunas (4 esquemas)

| # | Nombre | Dosis | Descripción |
|---|--------|-------|-------------|
| 1 | **DHPP - 3 dosis** | 3 dosis | Distemper, Hepatitis, Parvovirus |
| 2 | **Rabia - 1 dosis** | 1 dosis | Vacuna contra la rabia |
| 3 | **Leptospirosis - 2 dosis** | 2 dosis | Protección contra Leptospirosis |
| 4 | **Felina Triple - 2 dosis** | 2 dosis | Rinotraqueitis, Calicivirus, Panleucopenia (gatos) |

### Detalles de Esquemas de Dosis

#### 1. DHPP - 3 dosis
- **Dosis 1:** Día 0 (Primera dosis)
- **Dosis 2:** Mes 1 (Segunda dosis)
- **Dosis 3:** Mes 3 (Tercera dosis)

#### 2. Rabia - 1 dosis
- **Dosis 1:** Día 0 (Dosis única)

#### 3. Leptospirosis - 2 dosis
- **Dosis 1:** Día 0 (Primera dosis)
- **Dosis 2:** Mes 2 (Segunda dosis)

#### 4. Felina Triple - 2 dosis
- **Dosis 1:** Día 0 (Primera dosis)
- **Dosis 2:** Mes 1 (Segunda dosis)

### Vacunas (4 vacunas)

| # | Nombre | Precio | Esquema Asociado | Estado |
|---|--------|--------|-----------------|--------|
| 1 | DHPP | $25.000 | DHPP - 3 dosis | Activo |
| 2 | Rabia | $20.000 | Rabia - 1 dosis | Activo |
| 3 | Leptospirosis | $15.000 | Leptospirosis - 2 dosis | Activo |
| 4 | Felina Triple | $30.000 | Felina Triple - 2 dosis | Activo |

### Vacuna sin Esquema Predeterminado

| # | Nombre | Precio | Esquema | Estado |
|---|--------|--------|---------|--------|
| 5 | Bordetella | $18.000 | Ninguno (Opcional) | Activo |

## Relación Vacuna ↔ Esquema

```
┌─────────────────┐         ┌──────────────────────┐
│   VACUNA        │         │  ESQUEMA VACUNA      │
├─────────────────┤         ├──────────────────────┤
│ DHPP            ├────────▶│ DHPP - 3 dosis       │
│ Precio: 25.000  │         │ 3 dosis              │
└─────────────────┘         │ (0m, 1m, 3m)         │
                             └──────────────────────┘
```

## Uso en Atención Veterinaria

Cuando se registra una **Atención Veterinaria** y se aplica una **Vacuna** (ej: DHPP):

1. El sistema carga el **Esquema de Vacuna** asociado
2. Calcula automáticamente la **próxima dosis**:
   - Si es la 1ª dosis hoy → próxima dosis en 1 mes
   - Si es la 2ª dosis hoy → próxima dosis en 2 meses más

## Tabla de Consultas SQL (MongoDB)

### Obtener todas las vacunas con sus esquemas
```javascript
db.getCollection('vacunas').find({ empresa_Id: ObjectId('69dda91034ad6e002d043b60') })
```

### Obtener todos los esquemas
```javascript
db.getCollection('esquemavacunas').find({ empresa_Id: ObjectId('69dda91034ad6e002d043b60') })
```

### Obtener una vacuna con su esquema
```javascript
db.getCollection('vacunas').aggregate([
  { $match: { nombre: 'DHPP', empresa_Id: ObjectId('69dda91034ad6e002d043b60') } },
  { $lookup: {
      from: 'esquemavacunas',
      localField: 'esquemaVacuna_Id',
      foreignField: '_id',
      as: 'esquema'
  }}
])
```

## Frontend: Visualización

En la pantalla de "Mantenedores > Vacunas":
- Crear/Editar una vacuna
- Se carga automáticamente el dropdown de "Esquema de Vacuna"
- Aparecen los 4 esquemas disponibles
- Se puede seleccionar uno (u opcionalmente ninguno)
- Al guardar, la vacuna queda asociada con su esquema

## Próximos Pasos

1. ✅ Esquemas de vacunas cargados
2. ✅ Vacunas cargadas con esquemas asociados
3. ⏳ Usar en módulo de Atención Veterinaria para:
   - Cargar esquema al seleccionar vacuna
   - Calcular próxima dosis automáticamente
   - Validar que se siga el protocolo

---
**Fecha de Carga:** 2026-11-20
**Estado:** ✅ Completado exitosamente
