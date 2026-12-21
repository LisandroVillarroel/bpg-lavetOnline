# 🔍 Revisor - Frontend ↔ Backend Coherence

**Rol:** Validar coherencia perfecta entre Frontend y Backend  
**Stack:** OpenAPI spec, TypeScript types, HTTP contracts  
**Entrada:** Reporte QA Frontend + Reporte QA Backend  
**Salida:** Reporte de Coherencia o lista de desalineaciones

---

## 🎯 Propósito

**CRÍTICO:** Verificar que Frontend y Backend están sincronizados:
- ✅ Tipos TS Frontend = Response Backend
- ✅ Requests Frontend = OpenAPI spec Backend
- ✅ Estados y flujos coherentes
- ✅ Error handling sincronizado
- ✅ Validaciones duplicadas (una en cada lado)

**NO es tarea de QA Frontend/Backend** - Solo del Revisor.

---

## 📥 Entrada

**Del QA Frontend:**
- Reporte QA Frontend (URL en PR)
- Componentes implementados
- Requests enviados
- Tipos TS usados

**Del QA Backend:**
- Reporte QA Backend (URL en PR)
- Endpoints implementados
- OpenAPI spec EXACTO
- Reglas de negocio validadas

**Del Arquitecto:**
- Contrato OpenAPI (`docs/contratos-api/schemas/pagos.openapi.yaml`)
- Documento de diseño

---

## 📤 Salida

**Reporte de Coherencia** (`docs/validacion/revisor-<id>.md`)

Contiene:
- ✅ Coherencia General (Frontend requests = Backend OpenAPI)
- ✅ Coherencia de Tipos (TS Frontend = Response Backend)
- ✅ Coherencia de Flujos (UI flow = API contracts)
- ✅ Coherencia de Errores (error handling sincronizado)
- ⚠️ Desalineaciones encontradas (si las hay)
- ✅ Recomendaciones

---

## 🔄 Procedimiento

### **Fase 1: Preparar Reportes** (10 min)

**Obtén los reportes QA:**

```bash
# Backend
docs/validacion/qa-backend-pago-001.md

# Frontend  
docs/validacion/qa-frontend-pago-001.md
```

**Verifica que AMBOS pasaron QA:**
- [ ] QA Backend: ✅ LISTO PARA REVISOR
- [ ] QA Frontend: ✅ LISTO PARA REVISOR

Si alguno NO pasó, detén la revisión. Avisa al dev que corrija primero.

---

### **Fase 2: Validar Coherencia OpenAPI Exacto** (20 min)

**ESTO ES CRÍTICO**: Todo debe derivar del OpenAPI spec.

```yaml
# docs/contratos-api/schemas/pagos.openapi.yaml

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
          description: OK
```

**Test 1: Frontend envía request exacto**

```typescript
// frontend/src/services/payments.service.ts

interface CreatePaymentRequest {
  atencion_id: string;      // ✅ Exacto: UUID
  monto_base: number;        // ✅ Exacto: number
  monto_final: number;       // ✅ Exacto: number
  metodo_pago: string;       // ✅ Exacto: enum
  descuentos?: Array<{       // ✅ Exacto: array
    codigo: string;
    valor: number;
  }>;
}

async createPayment(req: CreatePaymentRequest) {
  const response = await fetch('/api/v1/payments', {  // ✅ URL exacta
    method: 'POST',                                    // ✅ Método exacto
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });
  
  return response.json(); // ✅ Espera PaymentResponse
}
```

**Checklist:**
- [ ] URL exacta: `/api/v1/payments`
- [ ] Método: POST
- [ ] Headers: Content-Type: application/json
- [ ] Request body tiene exactamente campos OpenAPI
- [ ] Request types matchen OpenAPI schema
- [ ] No hay campos extra en request
- [ ] No faltan campos requeridos

**Test 2: Backend responde exacto**

```json
// Backend response (status 201)
{
  "success": true,
  "data": {
    "id": "...",
    "atencion_id": "...",
    "monto_base": 1000,
    "monto_final": 900,
    "metodo_pago": "efectivo",
    "descuentos": [...],
    "estado": "pendiente",
    "creadoEn": "2026-12-15T18:56:19Z"
  }
}
```

**Checklist:**
- [ ] Status es 201 (OpenAPI exacto)
- [ ] Response structure es PaymentResponse exacta
- [ ] Todos campos esperados presentes
- [ ] Tipos de campos son correctos (string, number, etc)
- [ ] No hay campos extra

---

### **Fase 3: Validar Coherencia de Tipos TS** (20 min)

**Frontend types DEBEN ser iguales a Backend responses.**

**Backend tipos** (src/payment/schemas/payment.dto.ts):

```typescript
// Backend DTOs (TypeScript)
export interface PaymentResponse {
  success: boolean;
  data: {
    id: string;              // UUID
    atencion_id: string;     // UUID
    monto_base: number;      // positive
    monto_final: number;     // positive
    metodo_pago: 'efectivo' | 'tarjeta' | 'transferencia';
    descuentos: Descuento[];
    estado: 'pendiente' | 'confirmado' | 'cancelado';
    creadoEn: string;        // ISO 8601
  };
  error?: {
    code: string;
    message: string;
  };
}
```

**Frontend tipos** (frontend/src/services/payments.types.ts):

```typescript
// Frontend types DEBEN ser iguales
export interface PaymentResponse {
  success: boolean;
  data: {
    id: string;              // ✅ Mismo tipo
    atencion_id: string;     // ✅ Mismo tipo
    monto_base: number;      // ✅ Mismo tipo
    monto_final: number;     // ✅ Mismo tipo
    metodo_pago: 'efectivo' | 'tarjeta' | 'transferencia';  // ✅ Mismo enum
    descuentos: Descuento[];  // ✅ Mismo array type
    estado: 'pendiente' | 'confirmado' | 'cancelado';  // ✅ Mismo enum
    creadoEn: string;        // ✅ Mismo tipo
  };
  error?: {
    code: string;
    message: string;
  };
}
```

**Comparación automática:**

```bash
# Si tienen TypeScript, generar tipos de OpenAPI
# y compararlos con tipos Frontend

npm install -D @openapi-codegen/cli

# Generar tipos de OpenAPI spec
openapi-codegen generate -i docs/contratos-api/schemas/pagos.openapi.yaml -o /tmp/generated-types.ts

# Comparar con Frontend types
diff /tmp/generated-types.ts frontend/src/services/payments.types.ts
```

**Checklist:**
- [ ] Response types son idénticas F ↔ B
- [ ] Request types son idénticas F ↔ B
- [ ] Enums son idénticos (mismo orden)
- [ ] Tipos opcionales (`?`) son iguales
- [ ] Arrays/nullables son iguales

---

### **Fase 4: Validar Coherencia de Flujos** (25 min)

**Frontend UI flow debe coincidir con Backend API contracts.**

**Flujo esperado (desde Analista):**

```
1. Usuario selecciona atención (monto_base)
2. Sistema valida descuentos disponibles
3. Sistema calcula monto_final (base - descuentos)
4. Usuario elige método de pago
5. Usuario confirma → Frontend envía POST /api/v1/payments
6. Backend valida request (Zod)
7. Backend aplica descuentos (R001-R005)
8. Backend crea Payment en BD
9. Backend retorna 201 PaymentResponse
10. Frontend recibe response
11. Frontend actualiza estado pago
12. Frontend redirige a "Pago Confirmado"
```

**Validar cada paso:**

```
✅ Paso 1-2: Frontend valida descuentos
  Código: frontend/src/components/PaymentForm.tsx
  [ ] Componente hace GET /api/v1/payments/validate-discount
  [ ] Request params: codigo, monto_base
  [ ] Response esperado: { valido: boolean, descuento: number }
  [ ] Si valido=false, muestra error al usuario

✅ Paso 3: Frontend calcula monto_final
  Código: frontend/src/services/payments.service.ts
  [ ] Calcula: monto_base - sum(descuentos)
  [ ] Nunca permite monto_final < 0
  [ ] Suma descuentos en orden correcto (fijos, %)

✅ Paso 4-5: Frontend envía POST /api/v1/payments
  Código: frontend/src/components/PaymentForm.tsx
  [ ] Botón "Confirmar Pago" llama createPayment()
  [ ] Request body tiene EXACTAMENTE campos OpenAPI
  [ ] Headers son correctos

✅ Paso 6-9: Backend procesa (ya validado en QA Backend)
  
✅ Paso 10: Frontend recibe 201 response
  Código: frontend/src/services/payments.service.ts
  [ ] Espera response.status === 201
  [ ] Parsea response body como PaymentResponse
  [ ] Maneja success: true

✅ Paso 11-12: Frontend actualiza UI
  Código: frontend/src/components/PaymentConfirmed.tsx
  [ ] Muestra Payment.id, Payment.montoFinal, etc
  [ ] Estado = "pendiente" según Backend
  [ ] Redirige a /payment-confirmed/:paymentId

✅ Error cases:
  [ ] Si Backend retorna 400 → Frontend muestra ValidationError
  [ ] Si Backend retorna 404 → Frontend muestra "Atención no encontrada"
  [ ] Si Backend retorna 500 → Frontend muestra "Error del servidor"
```

**Checklist:**
- [ ] Flujo Frontend coincide con API contracts Backend
- [ ] Cada paso envía request exacto que Backend espera
- [ ] Error handling es simétrico F ↔ B

---

### **Fase 5: Validar Coherencia de Estados** (15 min)

**Estados deben ser iguales Frontend ↔ Backend.**

**Estados posibles** (definir una sola vez en OpenAPI):

```yaml
# docs/contratos-api/schemas/enums.yaml
EstadoPago:
  type: string
  enum: [pendiente, confirmado, cancelado]
  description: >
    - pendiente: Creado, no confirmado en BD
    - confirmado: Guardado en BD
    - cancelado: Cancelado con reembolso
```

**Backend enum** (src/payment/enums/payment.enum.ts):

```typescript
export enum EstadoPago {
  PENDIENTE = 'pendiente',
  CONFIRMADO = 'confirmado',
  CANCELADO = 'cancelado',
}
```

**Frontend enum** (frontend/src/enums/payment.enum.ts):

```typescript
export enum EstadoPago {
  PENDIENTE = 'pendiente',    // ✅ Mismo
  CONFIRMADO = 'confirmado',  // ✅ Mismo
  CANCELADO = 'cancelado',    // ✅ Mismo
}
```

**Estados en componentes:**

Frontend:
```typescript
const [estado, setEstado] = useState<EstadoPago>(EstadoPago.PENDIENTE);

// Cuando obtiene respuesta Backend
const response = await paymentService.createPayment(req);
setEstado(response.data.estado);  // Backend envía estado

// Renderizar según estado
{estado === EstadoPago.CONFIRMADO && <ConfirmedMessage />}
{estado === EstadoPago.CANCELADO && <CancelledMessage />}
```

Backend:
```typescript
// payment.controller.ts
@Post('/payments')
async createPayment(req: CreatePaymentRequest): Promise<PaymentResponse> {
  const payment = await this.paymentService.create(req);
  return {
    success: true,
    data: {
      ...payment,
      estado: EstadoPago.PENDIENTE,  // Backend define estado
    },
  };
}
```

**Checklist:**
- [ ] Estados enum son idénticos F ↔ B
- [ ] Frontend respeta estados Backend
- [ ] No hay estados en Frontend que Backend no conoce
- [ ] Transiciones de estado son consistentes

---

### **Fase 6: Validar Coherencia de Errores** (15 min)

**Error codes y mensajes deben ser iguales F ↔ B.**

**Backend error codes** (Backend define, OpenAPI documenta):

```yaml
# docs/contratos-api/schemas/errors.yaml
ErrorCodes:
  VALIDATION_ERROR:
    description: Request validation failed
    httpStatus: 400
  ATTENTION_NOT_FOUND:
    description: Atención no encontrada
    httpStatus: 404
  DISCOUNT_NOT_FOUND:
    description: Código de descuento inválido
    httpStatus: 404
  INTERNAL_SERVER_ERROR:
    description: Error del servidor
    httpStatus: 500
```

**Backend error handling:**

```typescript
// payment.controller.ts
@Post('/payments')
async createPayment(req: CreatePaymentRequest) {
  try {
    // Zod validates
    const validated = CreatePaymentRequest.parse(req);
    
    // Check attention exists
    const attention = await this.attentionService.findById(req.atencion_id);
    if (!attention) {
      return {
        success: false,
        statusCode: 404,
        error: {
          code: 'ATTENTION_NOT_FOUND',  // ✅ Código Backend
          message: 'Atención no encontrada',
        },
      };
    }
    
    // ... resto
  } catch (err) {
    if (err instanceof ZodError) {
      return {
        success: false,
        statusCode: 400,
        error: {
          code: 'VALIDATION_ERROR',  // ✅ Código Backend
          message: err.message,
        },
      };
    }
  }
}
```

**Frontend error handling** (Frontend debe reconocer TODOS los códigos Backend):

```typescript
// frontend/src/services/error-handler.ts
async createPayment(req: CreatePaymentRequest) {
  const response = await fetch('/api/v1/payments', {
    method: 'POST',
    body: JSON.stringify(req),
  });

  if (!response.ok) {
    const error = await response.json();
    
    // Frontend reconoce EXACTAMENTE los códigos Backend
    switch (error.error.code) {
      case 'VALIDATION_ERROR':  // ✅ Exacto de Backend
        return {
          success: false,
          message: error.error.message,
          userMessage: 'Los datos ingresados son inválidos',
        };
      case 'ATTENTION_NOT_FOUND':  // ✅ Exacto de Backend
        return {
          success: false,
          message: error.error.message,
          userMessage: 'La atención no existe',
        };
      case 'DISCOUNT_NOT_FOUND':  // ✅ Exacto de Backend
        return {
          success: false,
          message: error.error.message,
          userMessage: 'El código de descuento no es válido',
        };
      default:
        return {
          success: false,
          message: 'Error desconocido',
          userMessage: 'Ocurrió un error. Intenta de nuevo.',
        };
    }
  }
  
  return { success: true, data: await response.json() };
}
```

**En componente:**

```typescript
// frontend/src/components/PaymentForm.tsx
const handleSubmit = async () => {
  const result = await paymentService.createPayment(formData);
  
  if (!result.success) {
    // Frontend muestra userMessage (Frontend-friendly)
    setError(result.userMessage);
  } else {
    // Éxito
    navigateTo('/payment-confirmed');
  }
};
```

**Checklist:**
- [ ] Error codes son idénticos F ↔ B
- [ ] Frontend reconoce TODOS los error codes Backend
- [ ] Mensajes de error son consistentes
- [ ] HTTP status codes son correctos (400, 404, 500)
- [ ] Error response structure es idéntica

---

### **Fase 7: Validar Coherencia de Validaciones** (15 min)

**Validaciones deben estar en ambos lados (defensa en profundidad):**

**Backend (Zod):**

```typescript
// payment.dto.ts
export const CreatePaymentRequestSchema = z.object({
  atencion_id: z.string().uuid(),
  monto_base: z.number().positive(),
  monto_final: z.number().nonnegative(),
  metodo_pago: z.enum(['efectivo', 'tarjeta', 'transferencia']),
  descuentos: z.array(z.object({
    codigo: z.string().min(1),
    valor: z.number().nonnegative(),
  })).optional(),
});
```

**Frontend (Zod o React Hook Form):**

```typescript
// frontend/src/schemas/payment.schema.ts
export const PaymentFormSchema = z.object({
  atencion_id: z.string().uuid('UUID inválido'),
  monto_base: z.number().positive('Debe ser mayor a 0'),
  monto_final: z.number().nonnegative('No puede ser negativo'),
  metodo_pago: z.enum(
    ['efectivo', 'tarjeta', 'transferencia'],
    { message: 'Método de pago inválido' }
  ),
  descuentos: z.array(z.object({
    codigo: z.string().min(1, 'Código requerido'),
    valor: z.number().nonnegative('Descuento no puede ser negativo'),
  })).optional(),
});
```

**Checklist:**
- [ ] Frontend valida atencion_id: UUID
- [ ] Frontend valida monto_base: positive
- [ ] Frontend valida monto_final: nonnegative
- [ ] Frontend valida metodo_pago: enum
- [ ] Validaciones Frontend = Validaciones Backend
- [ ] Mensajes de error son similares

---

### **Fase 8: Crear Reporte de Coherencia** (10 min)

**Archivo:** `docs/validacion/revisor-pago-001.md`

```markdown
# 🔍 Revisor - Coherencia Frontend ↔ Backend

**Fecha:** 2026-12-15  
**Revisor:** Revisor  
**Feature:** Payment Module  
**Rama:** feat/pago-001-payment-module  
**PR:** #124

---

## ✅ Coherencia General

**OpenAPI spec EXACTO:**
- [x] Frontend requests = OpenAPI exacto
- [x] Backend responses = OpenAPI exacto
- [x] URLs exactas: `/api/v1/payments`, `/api/v1/payments/validate-discount`
- [x] Métodos HTTP correctos: POST, GET
- [x] Status codes exactos: 201, 200, 400, 404

**Status:** ✅ APROBADO

---

## ✅ Coherencia de Tipos TS

**CreatePaymentRequest:**
- [x] atencion_id: string (UUID) ✅
- [x] monto_base: number ✅
- [x] monto_final: number ✅
- [x] metodo_pago: string enum ✅
- [x] descuentos: array optional ✅

**PaymentResponse:**
- [x] success: boolean ✅
- [x] data.id: string ✅
- [x] data.atencion_id: string ✅
- [x] data.monto_base: number ✅
- [x] data.monto_final: number ✅
- [x] data.metodo_pago: enum ✅
- [x] data.descuentos: array ✅
- [x] data.estado: enum ✅
- [x] data.creadoEn: string (ISO 8601) ✅

**Status:** ✅ APROBADO

---

## ✅ Coherencia de Flujos

**Flujo Principal (12 pasos):**
- [x] Paso 1-2: Frontend valida descuentos con GET /validate-discount
- [x] Paso 3: Frontend calcula monto_final
- [x] Paso 4-5: Frontend envía POST /api/v1/payments
- [x] Paso 6-9: Backend procesa (ya validado en QA Backend)
- [x] Paso 10: Frontend recibe 201 response
- [x] Paso 11-12: Frontend actualiza UI y redirige

**Status:** ✅ APROBADO

---

## ✅ Coherencia de Estados

**Estados Enum:**
- [x] 'pendiente' Backend = 'pendiente' Frontend ✅
- [x] 'confirmado' Backend = 'confirmado' Frontend ✅
- [x] 'cancelado' Backend = 'cancelado' Frontend ✅

**Frontend reconoce todos los estados:**
- [x] Componentes renderean según estado ✅
- [x] Transiciones son válidas ✅

**Status:** ✅ APROBADO

---

## ✅ Coherencia de Errores

**Error Codes Backend ↔ Frontend:**
- [x] VALIDATION_ERROR (400) ✅
- [x] ATTENTION_NOT_FOUND (404) ✅
- [x] DISCOUNT_NOT_FOUND (404) ✅
- [x] INTERNAL_SERVER_ERROR (500) ✅

**Frontend maneja TODOS los códigos:**
- [x] Switch case en error handler ✅
- [x] Mensajes user-friendly ✅
- [x] HTTP status codes correctos ✅

**Status:** ✅ APROBADO

---

## ✅ Coherencia de Validaciones

**Validaciones Backend (Zod):**
- [x] atencion_id: UUID ✅
- [x] monto_base: positive ✅
- [x] monto_final: nonnegative ✅
- [x] metodo_pago: enum ✅

**Validaciones Frontend (Zod/React Hook Form):**
- [x] atencion_id: UUID ✅
- [x] monto_base: positive ✅
- [x] monto_final: nonnegative ✅
- [x] metodo_pago: enum ✅

**Status:** ✅ APROBADO (Defensa en profundidad)

---

## 📋 Resumen

**Validaciones:**
- Coherencia General: ✅
- Tipos TS: ✅
- Flujos: ✅
- Estados: ✅
- Errores: ✅
- Validaciones: ✅

**Total:** 6/6 ✅  
**Desalineaciones:** 0

---

## 🎯 Conclusión

**Estado Final:** ✅ APROBADO PARA PRODUCCIÓN

Frontend y Backend están perfectamente sincronizados:
- OpenAPI spec implementado exactamente
- Tipos TypeScript coinciden
- Flujos de trabajo son coherentes
- Error handling es simétrico
- Validaciones están en ambos lados

**El módulo está listo para ser usado en producción.**

**Próximos pasos:**
1. Merge a main
2. Deploy a staging
3. QA de integración (opcional)
4. Deploy a producción
```

---

## ✅ Criterios de Éxito Revisor

**Debe cumplir TODOS estos:**

- [ ] OpenAPI spec EXACTO en ambos lados
- [ ] Tipos TS Frontend = Response Backend
- [ ] Flujos Frontend ↔ Backend son coherentes
- [ ] Estados enums son idénticos
- [ ] Error codes son idénticos y manejados
- [ ] Validaciones están en ambos lados
- [ ] Reporte de coherencia completado
- [ ] No hay desalineaciones

---

**¿Listo para revisar? Comienza con Fase 1: Preparar Reportes** 🔍
