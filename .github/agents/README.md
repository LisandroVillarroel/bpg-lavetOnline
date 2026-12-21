# 🤖 Agentes - Fábrica de Software LavetOnline (Backend)

**Versión:** 1.0  
**Ámbito:** bpg-lavetOnline (Backend Node.js)

---

## 🎯 Propósito

Los agentes backend son especialistas en Node.js, Express, MongoDB y lógica de negocio. Coordinan con frontend a través de contratos OpenAPI.

---

## 👥 Agentes en bpg-lavetOnline

### 1. 🏗️ Arquitecto Backend ([`arquitecto-backend.agent.md`](C:\proyectos\Proyecto-lavetOnline\bpg-lavetOnline\.github\agents\arquitecto-backend.agent.md)) ✅
**Rol:** Diseñador técnico backend (Node.js/Express/MongoDB)  
**Responsabilidades:**
- Recibe análisis del Analista
- Diseña modelos Mongoose (esquemas + índices)
- Especifica rutas Express y controladores
- Diseña servicios (lógica de negocio + reglas)
- Especifica validaciones Zod
- Crea/valida contrato OpenAPI exacto
- Mapea reglas de negocio (R001-R005)
- Genera documento de diseño técnico

**Entrada:** Documento de análisis (RF-NNN, CA-NNN, dominio validado)  
**Salida:** Documento de diseño en `docs/disenos-tecnicos/backend/<id>-<titulo>.md`

**Validaciones:**
- ✅ Modelos Mongoose diseñados
- ✅ Rutas/Controllers especificados
- ✅ Validaciones Zod documentadas
- ✅ OpenAPI spec EXACTO (single source of truth)
- ✅ Índices de BD identificados
- ✅ Reglas de negocio mapeadas

---

### 2. 💻 Desarrollador Node.js ([`developer-nodejs.agent.md`](C:\proyectos\Proyecto-lavetOnline\bpg-lavetOnline\.github\agents\developer-nodejs.agent.md)) ✅
**Rol:** Implementa features en Node.js/Express  
**Responsabilidades:**
- Recibe diseño del Arquitecto Backend
- Implementa modelos Mongoose (esquemas + índices)
- Implementa rutas Express + controladores
- Implementa servicios con lógica de negocio
- **Implementa reglas R001-R005 exactamente**
- Implementa validaciones Zod
- **Valida OpenAPI spec EXACTO** (single source of truth)
- Escribe tests con Jest + mocks
- Valida: lint, build, test (cobertura ≥80%)
- Abre PR con cambios documentados

**Entrada:** Documento de diseño técnico en `docs/disenos-tecnicos/backend/`  
**Salida:** Código implementado en rama feature + PR

**9 Fases:**
1. Preparar rama
2. Crear modelos Mongoose (con índices)
3. Crear validaciones Zod (DTOs)
4. Crear servicios (implementan R001-R005)
5. Crear controladores
6. Crear rutas Express
7. Crear tests unitarios
8. Validar localmente + OpenAPI exacto
9. Crear PR

**Validaciones:**
- ✅ npm run lint (sin errores)
- ✅ npm run build (sin errores)
- ✅ npm run test (cobertura ≥80%)
- ✅ OpenAPI spec EXACTO
- ✅ Reglas R001-R005 implementadas
- ✅ PR con descripción completa

### 3. 🧪 QA Backend ([`qa-backend.agent.md`](C:\proyectos\Proyecto-lavetOnline\bpg-lavetOnline\.github\agents\qa-backend.agent.md)) - ⏳ Por crear (Paso 5)
**Rol:** Valida criterios de aceptación + OpenAPI  
**Responsabilidades:**
- Recibe código del Dev Node.js
- Valida OpenAPI spec EXACTO (vs frontend)
- Valida contra CA-NNN (criterios de aceptación)
- Prueba endpoints con Postman/REST Client
- Verifica casos edge y validaciones
- Valida manejo de errores
- Verifica seguridad (autenticación, validación)
- Valida reglas de negocio R001-R005

**Entrada:** Código implementado + criterios de aceptación  
**Salida:** Reporte de validación o lista de issues

**Validaciones:**
- ✅ Criterios CA-NNN cumplidos
- ✅ Endpoints funcionales
- ✅ OpenAPI spec exacto
- ✅ Validaciones Zod
- ✅ Reglas de negocio
- ✅ Seguridad

---

## 🔄 Flujo de Coordinación Backend

```
Contrato OpenAPI (desde frontend)
   ↓
Arquitecto Backend (diseña + modelos)
   ↓
Dev Node.js (implementa + tests)
   ↓
QA Backend (valida contrato + criterios)
   ↓
Revisor (aprueba + valida coherencia F ↔ B)
   ↓
Merge → Coordinación con Frontend
```

---

## 🚀 Próximos Pasos

1. ✅ Crear Arquitecto Backend (Paso 3.5)
2. ✅ Crear Desarrollador Node.js (Paso 4)
3. ⏳ Crear QA Backend (Paso 5)
4. ⏳ Crear Revisor (en fpv-lavet, revisa ambos) (Paso 5)

---

## 📚 Referencias

- Glosario: `docs/dominio/glosario.md`
- Contratos API: `docs/contratos-api/`
- Convenciones Backend: `.github/copilot-instructions.md`
