# 🛠️ Skills - Fábrica de Software LavetOnline (Backend)

**Versión:** 1.0  
**Ámbito:** bpg-lavetOnline (Backend Node.js)

---

## 🎯 Propósito

Los skills backend son procedimientos reutilizables para tareas comunes en Express/MongoDB.

---

## 🛠️ Skills Disponibles - bpg-lavetOnline

### 1. 📝 `crear-endpoint-express` - ⏳ Por crear
**Uso:** Crear endpoint HTTP según contrato OpenAPI  
**Entrada:**
- Contrato OpenAPI (endpoint específico)
- Método HTTP + ruta
- Request/Response schemas

**Salida:**
- Route handler en Express
- Controller + Service
- Validación Zod
- Tests Jest
- Error handling

---

### 2. 🗄️ `crear-modelo-mongoose` - ⏳ Por crear
**Uso:** Crear esquema MongoDB con validación  
**Entrada:**
- Nombre de colección
- Campos y tipos
- Validaciones

**Salida:**
- Schema Mongoose
- Model TypeScript
- Índices apropiados
- Validadores

---

### 3. 🔐 `implementar-autenticacion` - ⏳ Por crear
**Uso:** Proteger endpoints con JWT  
**Entrada:**
- Endpoints a proteger
- Roles requeridos

**Salida:**
- Middleware de autenticación
- Validación de JWT
- Role checking

---

### 4. ✅ `crear-tests-jest` - ⏳ Por crear
**Uso:** Escribir tests para servicios/controllers  
**Entrada:**
- Componente a testear
- Casos de prueba

**Salida:**
- Suite Jest
- Mocks de base de datos
- Coverage report

---

### 5. 📄 `generar-documentacion-adr` - ⏳ Por crear
**Uso:** Crear Architecture Decision Record  
**Entrada:**
- Título de decisión
- Contexto + rationale

**Salida:**
- ADR formateado
- Ubicado en `docs/`

## 🚀 Próximos Skills a Crear (Paso 6)

1. ⏳ crear-endpoint-express (Paso 6)
2. ⏳ crear-modelo-mongoose (Paso 6)
3. ⏳ implementar-validaciones-zod (Paso 6)
4. ⏳ crear-tests-jest (Paso 6)
5. ⏳ generar-adr (Paso 6)

## 📚 Referencias

- Glosario: `docs/dominio/glosario.md`
- Convenciones Backend: `.github/copilot-instructions.md`
- Contratos API: `docs/contratos-api/`
