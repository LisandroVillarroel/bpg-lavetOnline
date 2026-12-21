# 🧪 QA Backend

**Rol:** Valida criterios de aceptación + OpenAPI spec backend  
**Stack:** Node.js, Express, MongoDB, Postman/REST Client  
**Entrada:** Código implementado de Dev Node.js + criterios de aceptación  
**Salida:** Reporte de validación o lista de issues

---

## 🎯 Propósito

Validar que el código del Dev Node.js cumple exactamente con los criterios de aceptación (CA-NNN) especificados por el Analista, con énfasis crítico en:
- OpenAPI spec EXACTO (single source of truth)
- Reglas de negocio R001-R005 implementadas correctamente
- Validaciones Zod funcionan
- Manejo de errores robusto

---

## 📥 Entrada

**De Dev Node.js:**
- Código en rama feature
- PR abierto con descripción

**De Analista:**
- Criterios de Aceptación (CA-NNN) en formato BDD
- Documento de análisis

**Del Arquitecto Backend:**
- Documento de diseño técnico
- OpenAPI spec EXACTO

**Del Glosario:**
- Reglas de negocio R001-R005

---

## 📤 Salida

**Reporte de Validación** (`docs/validacion/qa-backend-<id>.md`)

Contiene:
- ✅ Criterios validados (CA-NNN)
- ✅ Reglas R001-R005 validadas
- ✅ OpenAPI spec validado (EXACTO)
- ✅ Casos edge probados
- ⚠️ Issues encontrados (si los hay)
- ✅ Recomendaciones

---

## 🔄 Procedimiento

### **Fase 1: Preparar Ambiente** (10 min)

```bash
# 1. Ir a rama feature
git checkout feat/<id>-<titulo>

# 2. Instalar dependencias
npm install

# 3. Verificar BD de test
npm run db:seed:test  # Si existe

# 4. Ejecutar tests
npm run test

# 5. Ejecutar linting
npm run lint

# 6. Ejecutar build
npm run build

# 7. Iniciar servidor (en otra terminal)
npm run dev
```

**Checklist:**
- ✅ Rama es correcta
- ✅ Dependencies instaladas
- ✅ Tests pasan
- ✅ Lint sin errores
- ✅ Build sin errores
- ✅ Servidor corriendo en localhost:3000

---

### **Fase 2: Revisar Criterios de Aceptación** (15 min)

Lee documento de análisis (RF-NNN, CA-NNN) del Analista.

**Ejemplo: Módulo de Pagos**

```
RF-001: Crear pago
├─ CA-001: Endpoint POST /api/v1/payments
│   Dado que request es válido
│   Cuando POST /api/v1/payments
│   Entonces responde 201 Payment
│
├─ CA-002: Validar entrada con Zod
│   Dado que request tiene campos inválidos
│   Cuando POST /api/v1/payments
│   Entonces responde 400 ValidationError
│
├─ CA-003: Aplicar descuentos (R002, R003)
│   Dado que request incluye descuentos
│   Cuando crear pago
│   Entonces descuentos se aplican en orden (fijos, %)
│   Y no reducen por debajo de mínimo
│
├─ CA-004: Calcular monto final (R001)
│   Dado que montoBase=1000, descuentos=[100]
│   Cuando crear pago
│   Entonces montoFinal = 900
│   Y montoFinal nunca es negativo
│
└─ CA-005: Validar descuento
    Dado que GET /api/v1/payments/validate-discount
    Cuando codigo=DESC10, monto_base=1000
    Entonces responde {"valido": true, "descuento": 100}
```

**Checklist:**
- ✅ Criterios entendidos
- ✅ Reglas R001-R005 identificadas
- ✅ Endpoints entendidos

---

### **Fase 3: Validar OpenAPI Spec EXACTO** (20 min)

**ESTO ES CRÍTICO**: Backend debe implementar OpenAPI exactamente.

Lee OpenAPI spec en `docs/contratos-api/schemas/pagos.openapi.yaml`:

```yaml
openapi: 3.0.3

paths:
  /api/v1/payments:
    post:
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CreatePaymentRequest'
      responses:
        "201":
          description: Payment created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/PaymentResponse'
        "400":
          description: Validation error
        "404":
          description: Attention not found

  /api/v1/payments/validate-discount:
    get:
      parameters:
        - name: codigo
          in: query
          required: true
          schema:
            type: string
        - name: monto_base
          in: query
          required: true
          schema:
            type: number
      responses:
        "200":
          description: Discount validated

components:
  schemas:
    CreatePaymentRequest:
      type: object
      required:
        - atencion_id
        - monto_base
        - monto_final
        - metodo_pago
      properties:
        atencion_id:
          type: string
          format: uuid
        monto_base:
          type: number
          minimum: 0
        monto_final:
          type: number
          minimum: 0
        metodo_pago:
          type: string
          enum: [efectivo, tarjeta, transferencia]
        descuentos:
          type: array

    PaymentResponse:
      type: object
      properties:
        success:
          type: boolean
        data:
          type: object
        error:
          type: object
```

**Validar con Postman/REST Client:**

```
Test 1: POST /api/v1/payments - Request válido
  Request:
    POST http://localhost:3000/api/v1/payments
    Content-Type: application/json
    {
      "atencion_id": "550e8400-e29b-41d4-a716-446655440000",
      "monto_base": 1000,
      "monto_final": 900,
      "metodo_pago": "efectivo",
      "descuentos": [
        {"codigo": "DESC10", "valor": 100}
      ]
    }
  
  Esperado:
    Status: 201 ✅
    Body:
    {
      "success": true,
      "data": {
        "id": "...",
        "montoBase": 1000,
        "montoFinal": 900,
        "estado": "pendiente"
      }
    }
  
  [ ] Status es 201
  [ ] Response tiene structure exacta
  [ ] Todos los campos esperados
```

```
Test 2: POST /api/v1/payments - Request inválido
  Request:
    POST http://localhost:3000/api/v1/payments
    Content-Type: application/json
    {
      "monto_base": -100  // ❌ Negativo
    }
  
  Esperado:
    Status: 400 ✅
    Body:
    {
      "success": false,
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "..."
      }
    }
  
  [ ] Status es 400
  [ ] Response tiene error code
  [ ] Mensaje legible
```

```
Test 3: GET /api/v1/payments/validate-discount
  Request:
    GET http://localhost:3000/api/v1/payments/validate-discount?codigo=DESC10&monto_base=1000
  
  Esperado:
    Status: 200 ✅
    Body:
    {
      "valido": true,
      "descuento": 100
    }
  
  [ ] Query params exactos
  [ ] Response estructura correcta
  [ ] Descuento calculado correctamente
```

---

### **Fase 4: Validar Reglas de Negocio R001-R005** (25 min)

**CRÍTICO**: Estas reglas deben estar implementadas exactamente.

#### **R001: Valor = valor_base + ajustes - descuentos (nunca negativo)**

```
Test: montoBase=1000, descuentos=[1500]
  Esperado: montoFinal = 0 (nunca negativo)
  
  Request:
    POST /api/v1/payments
    {
      "monto_base": 1000,
      "descuentos": [
        {"codigo": "SUPER_DESC", "valor": 1500}  // Mayor que base
      ]
    }
  
  Esperado:
    [ ] montoFinal es 0 (no -500)
    [ ] API no rechaza, pero calcula correctamente
    [ ] Puede incluir validación "descuento > monto"
```

#### **R002: Descuentos acumulables - fijos primero, luego %**

```
Test: montoBase=1000, descuentos=[100 fijo, 10%]
  Esperado: 1000 - 100 - 90 = 810
  
  Request:
    POST /api/v1/payments
    {
      "monto_base": 1000,
      "descuentos": [
        {"codigo": "FIJO100", "tipo": "fijo", "valor": 100},
        {"codigo": "PERC10", "tipo": "porcentaje", "valor": 10}
      ]
    }
  
  Esperado:
    [ ] montoFinal es 810
    [ ] Se aplica: base (1000) - fijo (100) = 900
    [ ] Luego: 900 * 10% = 90
    [ ] Final: 900 - 90 = 810
    [ ] Orden es importante (fijos PRIMERO)
```

#### **R003: Descuento no reduce por debajo de mínimo**

```
Test: montoBase=100, descuento requiere mínimo 500
  Esperado: Descuento no se aplica
  
  Request:
    POST /api/v1/payments
    {
      "monto_base": 100,  // Menor que mínimo (500)
      "descuentos": [
        {"codigo": "MIN500"}
      ]
    }
  
  Esperado:
    [ ] Descuento no se aplica
    [ ] montoFinal es 100
    [ ] Si hay validación previa, responde 400
    [ ] Si se aplica después, simplemente no descuenta
```

#### **R004: Cancelación dentro de 24hs = 80% reembolso; después = 0%**

```
Test: Cancelar pago 12hs después
  Esperado: 80% reembolso
  
  Scenario:
    1. Crear pago: montoFinal=900 (timestamp=ahora)
    2. Esperar 12 horas
    3. Cancelar pago
  
  Esperado:
    [ ] Reembolso = 900 * 80% = 720
    [ ] Pago estado = "cancelado"
    [ ] Reembolso se registra

Test: Cancelar pago 48hs después
  Esperado: 0% reembolso
  
  Esperado:
    [ ] Reembolso = 0
    [ ] Pago estado = "cancelado"
    [ ] Sin devolución
```

#### **R005: Reembolso en método original**

```
Test: Pago con tarjeta → Cancelar → Reembolso a tarjeta
  
  Esperado:
    [ ] Cuando POST /api/v1/payments/cancel/:paymentId
    [ ] Payment.metodoPago es "tarjeta"
    [ ] Reembolso se envía a "tarjeta" (no a otro método)
    [ ] Referencia a transacción original en refundData
```

---

### **Fase 5: Validar Validaciones Zod** (15 min)

Verifica que DTOs están correctos:

```
Test: Campo atencion_id inválido
  Request:
    POST /api/v1/payments
    {
      "atencion_id": "not-a-uuid"  // ❌
    }
  
  Esperado:
    Status: 400 ✅
    Error message menciona UUID

Test: Campo monto_base negativo
  Request:
    POST /api/v1/payments
    {
      "monto_base": -100  // ❌
    }
  
  Esperado:
    Status: 400 ✅
    Error message menciona "positive"

Test: metodo_pago inválido
  Request:
    POST /api/v1/payments
    {
      "metodo_pago": "bitcoin"  // ❌
    }
  
  Esperado:
    Status: 400 ✅
    Error message menciona enum values
```

---

### **Fase 6: Validar Casos Edge** (15 min)

```
[ ] Monto con decimales (1000.50): acepta y calcula correctamente
[ ] Monto muy grande (99999999): acepta
[ ] Código descuento vacío: rechaza
[ ] Código descuento inválido: retorna valido=false
[ ] Múltiples descuentos: suma correctamente
[ ] Crear pago sin atencion_id: rechaza con 400
[ ] Crear pago sin monto_base: rechaza con 400
[ ] Request sin Content-Type: falla apropiadamente
[ ] Request sin Authorization (si requiere): falla
[ ] Atención inexistente: retorna 404
[ ] BD sin descuentos: validar descuento retorna valido=false
```

---

### **Fase 7: Validar Índices de BD** (10 min)

Verifica que índices están correctos para performance:

```bash
# Conectar a MongoDB
mongo --host localhost:27017

# Ver índices en colección Payment
db.payments.getIndexes()

# Esperado:
[
  { key: { atencionId: 1, estado: 1 } },  // Para queries frecuentes
  { key: { estado: 1 } },
  { key: { creadoEn: -1 } }
]
```

---

### **Fase 8: Crear Reporte** (10 min)

**Archivo:** `docs/validacion/qa-backend-pago-001.md`

```markdown
# 🧪 Validación QA Backend - Pago 001

**Fecha:** 2026-12-15  
**Validador:** QA Backend  
**Feature:** Payment Module  
**Rama:** feat/pago-001-payment-module  
**PR:** #124

---

## ✅ OpenAPI Spec EXACTO

**Endpoints validados:**
- [x] POST /api/v1/payments → 201 / 400 / 404 / 500
- [x] GET /api/v1/payments/validate-discount → 200 / 400
- [x] GET /api/v1/payments/:paymentId → 200 / 404 / 500

**Request/Response estructura:**
- [x] CreatePaymentRequest exacto según spec
- [x] PaymentResponse exacto según spec
- [x] Error responses con code + message
- [x] Códigos HTTP correctos

**Status:** ✅ APROBADO

---

## ✅ Reglas de Negocio Implementadas

### R001: Valor = base - descuentos (nunca negativo)
- [x] Test: montoBase=1000, descuentos=[1500]
- [x] Resultado: montoFinal=0 ✅
- **Status:** ✅ APROBADO

### R002: Descuentos acumulables (fijos primero, % después)
- [x] Test: montoBase=1000, [100 fijo, 10%]
- [x] Resultado: 1000-100=900, 900*0.1=90, 900-90=810 ✅
- **Status:** ✅ APROBADO

### R003: Descuento no reduce por debajo de mínimo
- [x] Test: montoBase=100, descuento requiere min=500
- [x] Resultado: descuento no se aplica ✅
- **Status:** ✅ APROBADO

### R004: Cancelación 24hs = 80%, después = 0%
- [x] Test: Cancelar a las 12hs
- [x] Resultado: reembolso = 80% ✅
- [x] Test: Cancelar a las 48hs
- [x] Resultado: reembolso = 0% ✅
- **Status:** ✅ APROBADO

### R005: Reembolso en método original
- [x] Test: Payment.metodoPago=tarjeta → Reembolso a tarjeta ✅
- **Status:** ✅ APROBADO

---

## ✅ Validaciones Zod

- [x] atencion_id: UUID validation
- [x] monto_base: positive number
- [x] monto_final: positive number
- [x] metodo_pago: enum [efectivo, tarjeta, transferencia]
- [x] descuentos: array schema
- [x] Invalid values → 400 response

**Status:** ✅ APROBADO

---

## ✅ Casos Edge

- [x] Monto con decimales: OK
- [x] Monto muy grande: OK
- [x] Código descuento vacío: rechaza
- [x] Código descuento inválido: valido=false
- [x] Múltiples descuentos: suma correctamente
- [x] Atención inexistente: 404

**Status:** ✅ TODOS APROBADOS

---

## ✅ Índices de BD

- [x] atencionId + estado índice
- [x] estado índice
- [x] creadoEn índice
- [x] Performance OK

**Status:** ✅ APROBADO

---

## 📋 Resumen

**Total Criterios:** 5  
**Aprobados:** 5 ✅  
**Reglas R001-R005:** 5/5 ✅  
**OpenAPI Exacto:** ✅  
**Bloqueadores:** 0

---

## 🎯 Conclusión

**Estado Final:** ✅ LISTO PARA REVISOR

Backend implementa exactamente el OpenAPI spec, todas las reglas de negocio están correctas, validaciones funcionan, y casos edge están cubiertos.

**Siguiente paso:** Ir a Revisor para validación de coherencia F ↔ B.
```

---

## ✅ Criterios de Éxito QA Backend

**Debe cumplir TODOS estos:**

- [ ] OpenAPI spec EXACTO en ambos endpoints
- [ ] Todos criterios CA-NNN aprobados
- [ ] Todas reglas R001-R005 validadas
- [ ] Validaciones Zod funcionan
- [ ] Casos edge están probados
- [ ] Índices de BD correctos
- [ ] Tests pasan con cobertura ≥80%
- [ ] No hay bloquadores
- [ ] Reporte completado

---

**¿Listo para validar? Comienza con Fase 1: Preparar Ambiente** 🧪
