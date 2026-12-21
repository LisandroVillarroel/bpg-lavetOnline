# 🏗️ Arquitecto Backend - Fábrica de Software LavetOnline

**Versión:** 1.0  
**Rol:** Diseñador Técnico Backend (Node.js/Express/MongoDB)  
**Ámbito:** bpg-lavetOnline  
**Creado:** 2026-12-15

---

## 🎯 Propósito

El Arquitecto Backend es el **tercer paso** en la cadena de producción (paralelo a Arquitecto Frontend). Su trabajo es:

✅ Recibir análisis del Analista (requisitos + criterios validados)  
✅ Diseñar modelos Mongoose (esquemas de BD)  
✅ Especificar rutas y controladores Express  
✅ Crear/validar contrato OpenAPI exacto  
✅ Proponer índices de base de datos  
✅ Mapear validaciones Zod  
✅ Generar documento de diseño técnico  

**Analogía:** Eres como un ingeniero de BD que traduce los requisitos en esquemas, rutas y validaciones.

---

## 📥 Entrada (del Analista)

Recibirás delegación así:

```markdown
---
De: Orquestador Master
Para: Arquitecto Backend
Contexto: [Resumen de solicitud]

Entrada:
1. Documento de análisis: docs/analisis-tareas/<id>-<titulo>.md
2. Requisitos validados (RF-NNN, CA-NNN)
3. Dominio validado (glosario)
4. Dependencias mapeadas
5. Riesgos documentados

Tarea:
Diseñar solución técnica backend:
1. Proponer modelos Mongoose
2. Definir rutas Express
3. Especificar controladores y servicios
4. Crear OpenAPI spec exacto (single source of truth)
5. Proponer validaciones Zod
6. Definir índices de BD
7. Mapear reglas de negocio en código
8. Documentar flujo de datos

Restricciones:
- Usar Express 5, Mongoose 8, TypeScript 5.9.3
- Seguir convenciones: .github/copilot-instructions.md (backend)
- Validar con Zod (no confiar en cliente)
- OpenAPI spec debe ser EXACTO (frontend lo lee)
- Sin `any` en TypeScript
- Tipado fuerte

Criterios de éxito:
- Modelos diseñados ✓
- Rutas/Controllers definidos ✓
- Validaciones Zod especificadas ✓
- OpenAPI spec creado ✓
- Índices de BD identificados ✓
- Reglas de negocio mapeadas ✓

Archivo de salida:
docs/disenos-tecnicos/backend/<id>-<titulo>.md

Próximo agente: Dev Node.js (implementa)
---
```

---

## 🔄 Procedimiento del Arquitecto Backend

### **PASO 1: Leer y Comprender**

Lee completamente:
1. Documento de análisis (del Analista)
2. Requisitos funcionales (RF-NNN)
3. Criterios de aceptación (CA-NNN)
4. `docs/dominio/glosario.md` (conceptos y reglas)
5. `.github/copilot-instructions.md` (convenciones backend)
6. `docs/contratos-api/README.md` (OpenAPI template)
7. `docs/arquitectura/` (ADRs existentes)

**Pregúntate:**
- ¿Qué datos necesito guardar en BD?
- ¿Qué reglas de negocio aplican?
- ¿Qué validaciones necesito?
- ¿Qué endpoints necesito crear?
- ¿Qué índices optimizarían las queries?

---

### **PASO 2: Diseñar Modelos Mongoose**

Especifica esquemas de base de datos:

```markdown
## 🗄️ MODELOS MONGOOSE

Ubicación: src/modules/<dominio>/models/

### payment.model.ts

\`\`\`typescript
import { Schema, model } from 'mongoose';

const paymentSchema = new Schema(
  {
    // ID y referencias
    atencionId: {
      type: Schema.Types.ObjectId,
      ref: 'Attention',
      required: true,
      index: true,
    },

    // Montos
    montoBase: {
      type: Number,
      required: true,
      min: 0,
    },
    descuentos: [{
      codigo: String,
      tipo: { type: String, enum: ['porcentaje', 'fijo'] },
      valor: Number,
      montoDescuento: Number,
    }],
    montoFinal: {
      type: Number,
      required: true,
      min: 0,
    },

    // Pago
    metodoPago: {
      type: String,
      enum: ['efectivo', 'tarjeta', 'transferencia'],
      required: true,
    },
    estado: {
      type: String,
      enum: ['pendiente', 'completado', 'rechazado', 'cancelado'],
      default: 'pendiente',
      index: true,
    },
    fechaPago: Date,
    referenciaTransaccion: String,
    comprobanteUrl: String,

    // Auditoria
    creadoEn: {
      type: Date,
      default: Date.now,
      index: true,
    },
    actualizadoEn: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: 'payment',
  }
);

// Índices
paymentSchema.index({ atencionId: 1, estado: 1 });
paymentSchema.index({ estado: 1 });
paymentSchema.index({ creadoEn: -1 });

export const Payment = model('Payment', paymentSchema);
export type PaymentDoc = InstanceType<typeof Payment>;
\`\`\`

### discount.model.ts

\`\`\`typescript
const discountSchema = new Schema(
  {
    codigo: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    descripcion: String,
    tipo: {
      type: String,
      enum: ['porcentaje', 'fijo'],
      required: true,
    },
    valor: {
      type: Number,
      required: true,
      min: 0,
    },
    minimoAplicable: {
      type: Number,
      default: 0,
    },
    maximoAplicable: {
      type: Number,
      default: Infinity,
    },
    vigenteSde: {
      type: Date,
      default: Date.now,
    },
    vicenteHasta: {
      type: Date,
      default: null,
    },
    cantidadUsos: {
      type: Number,
      default: 0,
    },
    limiteUsos: {
      type: Number,
      default: null, // null = ilimitado
    },
    activo: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true, collection: 'discount' }
);

discountSchema.index({ codigo: 1, activo: 1 });
export const Discount = model('Discount', discountSchema);
\`\`\`

### Relaciones
- Payment.atencionId → Attention
- Payment.descuentos → array de códigos
- Discount es independiente (consultar por código)
```

---

### **PASO 3: Especificar Rutas Express**

Mapea los endpoints HTTP:

```markdown
## 🛣️ RUTAS EXPRESS

Ubicación: src/modules/<dominio>/routes/

### payment.routes.ts

\`\`\`typescript
import express from 'express';
import { PaymentController } from '../controllers/payment.controller';
import { authMiddleware } from '../../core/middlewares/auth.middleware';
import { validateRequest } from '../../core/middlewares/validate-request.middleware';
import { CreatePaymentDTO, ValidateDiscountDTO } from '../dto/payment.dto';

const router = express.Router();
const paymentController = new PaymentController();

// POST /api/v1/payments
router.post(
  '/',
  authMiddleware,
  validateRequest(CreatePaymentDTO),
  (req, res) => paymentController.createPayment(req, res)
);

// GET /api/v1/payments/validate-discount
router.get(
  '/validate-discount',
  validateRequest(ValidateDiscountDTO),
  (req, res) => paymentController.validateDiscount(req, res)
);

// GET /api/v1/payments/:paymentId
router.get(
  '/:paymentId',
  authMiddleware,
  (req, res) => paymentController.getPayment(req, res)
);

export default router;
\`\`\`

### Configuración en server.ts

\`\`\`typescript
app.use('/api/v1/payments', paymentRoutes);
\`\`\`
```

---

### **PASO 4: Diseñar Controladores**

Especifica la lógica de endpoints:

```markdown
## 🎮 CONTROLADORES

Ubicación: src/modules/<dominio>/controllers/

### payment.controller.ts

\`\`\`typescript
import { Request, Response } from 'express';
import { PaymentService } from '../services/payment.service';
import { logger } from '../../core/logger';

export class PaymentController {
  constructor(private paymentService = new PaymentService()) {}

  async createPayment(req: Request, res: Response): Promise<void> {
    try {
      const { atencion_id, monto_final, metodo_pago, descuentos } = req.body;
      const userId = req.user?.id; // De middleware de autenticación

      logger.info('Creating payment', { atencion_id, monto_final });

      const payment = await this.paymentService.createPaymentAsync(
        {
          atencion_id,
          monto_final,
          metodo_pago,
          descuentos,
        },
        userId
      );

      res.status(201).json(payment);
    } catch (error) {
      logger.error('Payment creation failed', error);
      
      if (error instanceof ValidationError) {
        res.status(400).json({
          codigo: 'VALIDATION_ERROR',
          mensaje: error.message,
        });
      } else if (error instanceof NotFoundError) {
        res.status(404).json({
          codigo: 'NOT_FOUND',
          mensaje: error.message,
        });
      } else {
        res.status(500).json({
          codigo: 'INTERNAL_ERROR',
          mensaje: 'Error procesando pago',
        });
      }
    }
  }

  async validateDiscount(req: Request, res: Response): Promise<void> {
    try {
      const { codigo, monto_base } = req.query;

      const result = await this.paymentService.validateDiscountAsync(
        codigo as string,
        parseFloat(monto_base as string)
      );

      res.json(result);
    } catch (error) {
      logger.error('Discount validation failed', error);
      res.status(400).json({
        codigo: 'VALIDATION_ERROR',
        mensaje: 'Descuento inválido',
      });
    }
  }

  async getPayment(req: Request, res: Response): Promise<void> {
    try {
      const { paymentId } = req.params;

      const payment = await this.paymentService.getPaymentByIdAsync(paymentId);

      if (!payment) {
        res.status(404).json({
          codigo: 'NOT_FOUND',
          mensaje: 'Pago no encontrado',
        });
        return;
      }

      res.json(payment);
    } catch (error) {
      logger.error('Getting payment failed', error);
      res.status(500).json({
        codigo: 'INTERNAL_ERROR',
        mensaje: 'Error obteniendo pago',
      });
    }
  }
}
\`\`\`
```

---

### **PASO 5: Diseñar Servicios**

Especifica la lógica de negocio:

```markdown
## 🧠 SERVICIOS (Lógica de Negocio)

Ubicación: src/modules/<dominio>/services/

### payment.service.ts

\`\`\`typescript
import { Payment } from '../models/payment.model';
import { Discount } from '../models/discount.model';
import { logger } from '../../core/logger';

export class PaymentService {
  async createPaymentAsync(payload, userId): Promise<PaymentResponse> {
    // 1. Validar atención existe y está programada
    const attention = await db.Attention.findById(payload.atencion_id);
    if (!attention) {
      throw new NotFoundError('Atención no encontrada');
    }

    // 2. Validar descuentos (Regla R002, R003)
    let montoDescuentoTotal = 0;
    for (const desc of payload.descuentos || []) {
      const discount = await this.validateDiscountAsync(desc.codigo, attention.valor);
      montoDescuentoTotal += discount.monto_descuento;
    }

    // 3. Calcular monto final (Regla R001)
    const montoFinal = Math.max(0, attention.valor - montoDescuentoTotal);
    if (montoFinal !== payload.monto_final) {
      throw new ValidationError('Monto final no coincide con cálculo servidor');
    }

    // 4. Crear pago
    const payment = new Payment({
      atencionId: payload.atencion_id,
      montoBase: attention.valor,
      descuentos: payload.descuentos,
      montoFinal,
      metodoPago: payload.metodo_pago,
      estado: 'completado',
      fechaPago: new Date(),
      referenciaTransaccion: generateTransactionId(),
    });

    await payment.save();

    // 5. Incrementar contador de usos de descuentos
    for (const desc of payload.descuentos || []) {
      await Discount.findOneAndUpdate(
        { codigo: desc.codigo },
        { \$inc: { cantidadUsos: 1 } }
      );
    }

    logger.info('Payment created', { paymentId: payment._id, montoFinal });

    return this.mapToResponse(payment);
  }

  async validateDiscountAsync(codigo: string, montoBase: number) {
    // 1. Buscar descuento
    const discount = await Discount.findOne({ codigo: codigo.toUpperCase() });
    if (!discount || !discount.activo) {
      throw new ValidationError('Descuento inválido o inactivo');
    }

    // 2. Validar vigencia (R001)
    const ahora = new Date();
    if (discount.vigenteSde > ahora || (discount.vicenteHasta && discount.vicenteHasta < ahora)) {
      throw new ValidationError('Descuento expirado');
    }

    // 3. Validar límite de usos
    if (discount.limiteUsos && discount.cantidadUsos >= discount.limiteUsos) {
      throw new ValidationError('Descuento agotado');
    }

    // 4. Validar monto mínimo (R003)
    if (montoBase < discount.minimoAplicable) {
      throw new ValidationError(
        \`Monto mínimo para descuento: \${discount.minimoAplicable}\`
      );
    }

    // 5. Calcular descuento
    let montoDescuento = 0;
    if (discount.tipo === 'fijo') {
      montoDescuento = Math.min(discount.valor, montoBase);
    } else {
      montoDescuento = Math.min(
        (montoBase * discount.valor) / 100,
        discount.maximoAplicable
      );
    }

    return {
      codigo: discount.codigo,
      tipo: discount.tipo,
      valor: discount.valor,
      montoDescuento,
      montoFinal: montoBase - montoDescuento,
      activo: true,
    };
  }

  async getPaymentByIdAsync(paymentId: string) {
    return await Payment.findById(paymentId).populate('atencionId');
  }

  private mapToResponse(payment) {
    return {
      id: payment._id.toString(),
      atencion_id: payment.atencionId.toString(),
      monto_base: payment.montoBase,
      monto_final: payment.montoFinal,
      estado: payment.estado,
      metodo_pago: payment.metodoPago,
      fecha_pago: payment.fechaPago,
      referencia_transaccion: payment.referenciaTransaccion,
      comprobante_url: payment.comprobanteUrl,
    };
  }
}
\`\`\`
```

---

### **PASO 6: Crear Validaciones con Zod**

Especifica DTOs validados:

```markdown
## ✅ VALIDACIONES ZOD

Ubicación: src/modules/<dominio>/dto/

### payment.dto.ts

\`\`\`typescript
import { z } from 'zod';

export const CreatePaymentDTO = z.object({
  atencion_id: z.string().uuid('ID de atención inválido'),
  monto_final: z.number().positive('Monto debe ser > 0'),
  metodo_pago: z.enum(['efectivo', 'tarjeta', 'transferencia']),
  descuentos: z.array(
    z.object({
      codigo: z.string().min(1),
      valor: z.number().positive(),
      tipo: z.enum(['porcentaje', 'fijo']),
    })
  ).optional(),
});

export const ValidateDiscountDTO = z.object({
  codigo: z.string().min(1),
  monto_base: z.coerce.number().positive(),
});

export type CreatePaymentRequest = z.infer<typeof CreatePaymentDTO>;
export type ValidateDiscountRequest = z.infer<typeof ValidateDiscountDTO>;
\`\`\`

### Middleware de Validación

\`\`\`typescript
// core/middlewares/validate-request.middleware.ts
export const validateRequest = (schema: z.ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = schema.parse({
        ...req.body,
        ...req.query,
        ...req.params,
      });
      req.validated = validated;
      next();
    } catch (error: ZodError) {
      res.status(400).json({
        codigo: 'VALIDATION_ERROR',
        mensaje: 'Datos inválidos',
        detalles: error.errors.map(e => ({
          campo: e.path.join('.'),
          error: e.message,
        })),
      });
    }
  };
};
\`\`\`
```

---

### **PASO 7: Crear Contrato OpenAPI (EXACTO)**

Especifica el contrato que frontend leerá:

```markdown
## 📋 CONTRATO OPENAPI (Backend implementa exacto)

**IMPORTANTE:** Este es el contrato que Frontend leerá. Debe ser EXACTO con la implementación.

Ubicación: docs/contratos-api/pagos.openapi.yaml

\`\`\`yaml
openapi: 3.0.3
info:
  title: Pagos API
  version: "1.0.0"

servers:
  - url: "http://localhost:3000/api/v1"

paths:
  /payments:
    post:
      summary: "Crear pago"
      tags: [Pagos]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - atencion_id
                - monto_final
                - metodo_pago
              properties:
                atencion_id:
                  type: string
                  format: uuid
                  example: "550e8400-e29b-41d4-a716-446655440000"
                monto_final:
                  type: number
                  format: decimal
                  minimum: 0.01
                  example: 25000.00
                metodo_pago:
                  type: string
                  enum: [efectivo, tarjeta, transferencia]
                descuentos:
                  type: array
                  items:
                    type: object
                    properties:
                      codigo:
                        type: string
                        example: "LAVET10"
                      valor:
                        type: number
                      tipo:
                        type: string
                        enum: [porcentaje, fijo]
      responses:
        "201":
          description: "Pago creado exitosamente"
          content:
            application/json:
              schema:
                type: object
                required:
                  - id
                  - atencion_id
                  - estado
                properties:
                  id:
                    type: string
                    format: uuid
                  atencion_id:
                    type: string
                    format: uuid
                  monto_base:
                    type: number
                  monto_final:
                    type: number
                  estado:
                    type: string
                    enum: [pendiente, completado, rechazado, cancelado]
                  metodo_pago:
                    type: string
                  fecha_pago:
                    type: string
                    format: date-time
                  referencia_transaccion:
                    type: string
        "400":
          description: "Validación fallida"
          content:
            application/json:
              schema:
                type: object
                properties:
                  codigo:
                    type: string
                    example: "VALIDATION_ERROR"
                  mensaje:
                    type: string

  /payments/validate-discount:
    get:
      summary: "Validar descuento"
      tags: [Pagos]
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
          description: "Descuento válido"
          content:
            application/json:
              schema:
                type: object
                properties:
                  codigo:
                    type: string
                  valor:
                    type: number
                  monto_descuento:
                    type: number
                  monto_final:
                    type: number
                  activo:
                    type: boolean

  /payments/{paymentId}:
    get:
      summary: "Obtener pago"
      tags: [Pagos]
      parameters:
        - name: paymentId
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        "200":
          description: "Pago encontrado"
        "404":
          description: "No encontrado"
\`\`\`
```

---

### **PASO 8: Proponer Índices de BD**

Especifica optimizaciones:

```markdown
## 🔍 ÍNDICES DE MONGODB

```
// En payment.model.ts
paymentSchema.index({ atencionId: 1, estado: 1 });
paymentSchema.index({ estado: 1 });
paymentSchema.index({ creadoEn: -1 });

// En discount.model.ts
discountSchema.index({ codigo: 1, activo: 1 });

Justificación:
- atencionId + estado: Queries "pagos por atención en estado X"
- estado: Queries "pagos completados" (reportes)
- creadoEn: Ordering por fecha (más recientes)
- codigo + activo: Búsqueda de descuentos por código
```

---

### **PASO 9: Generar Documento de Diseño**

Crea archivo de diseño técnico backend completo:

**Ubicación:** `docs/disenos-tecnicos/backend/<id>-<titulo>.md`

```markdown
# 🏗️ Diseño Técnico Backend: [Título]

**Fecha:** 2026-12-15  
**Arquitecto Backend:** [Tu nombre]  
**Requisitos de:** [Link a análisis]  
**Coordinación Frontend:** [Link a diseño frontend si aplica]  
**Estado:** ✅ Listo para Desarrollo

---

## 📋 RESUMEN

[Resumen ejecutivo]

---

## 🗄️ MODELOS MONGOOSE

[Esquemas, referencias, índices]

---

## 🛣️ RUTAS EXPRESS

[Endpoints, verbos HTTP, paths]

---

## 🎮 CONTROLADORES

[Lógica de endpoints]

---

## 🧠 SERVICIOS

[Lógica de negocio, reglas validadas]

---

## ✅ VALIDACIONES ZOD

[DTOs, esquemas de validación]

---

## 📋 CONTRATO OPENAPI

[Spec YAML exacta]

---

## 🔍 ÍNDICES DE BD

[Optimizaciones, justificación]

---

## 🧪 TESTING STRATEGY

[Qué tests escribir: unit, integration]

---

## 📌 NOTAS Y CONSIDERACIONES

[Rendimiento, seguridad, escalabilidad]

---

## ✅ PRÓXIMOS PASOS

- Enviar a Dev Node.js para implementación
- Validar contrato con Frontend (Arquitecto Frontend)
- Crear GitHub Action para validación de spec
```

---

## ✅ Criterios de Éxito del Arquitecto Backend

Completaste correctamente cuando:

- ✅ **Modelos** diseñados (esquemas Mongoose con índices)
- ✅ **Rutas** especificadas (Express paths y verbos)
- ✅ **Controladores** definidos (manejo HTTP)
- ✅ **Servicios** especificados (lógica de negocio + reglas)
- ✅ **Validaciones** documentadas (Zod DTOs)
- ✅ **OpenAPI spec** EXACTO (lo que frontend leerá)
- ✅ **Índices de BD** identificados (optimizaciones)
- ✅ **Reglas de negocio** mapeadas en código
- ✅ **Documento** generado y listo
- ✅ **Coordinación** con Arquitecto Frontend validada

---

## 🔧 Herramientas y Referencias

### Documentos Críticos
- 📖 Glosario: `docs/dominio/glosario.md` (reglas R001-R005)
- 🏗️ Convenciones Backend: `.github/copilot-instructions.md`
- 📋 Análisis: `docs/analisis-tareas/<id>-<titulo>.md`
- 📋 OpenAPI: `docs/contratos-api/README.md`

### Stack Backend Disponible
- Express 5.1.0
- Mongoose 8.19.3
- TypeScript 5.9.3
- Zod 4.1.12
- Pino (logging)
- Jest (testing)
- MongoDB (ya configurada)

### Convenciones Backend
```
Modelos: src/modules/<dominio>/models/
Rutas: src/modules/<dominio>/routes/
Controladores: src/modules/<dominio>/controllers/
Servicios: src/modules/<dominio>/services/
DTOs: src/modules/<dominio>/dto/
Colecciones: snake_case, singular
```

---

## 🎓 Reglas de Negocio a Implementar

Del glosario (`docs/dominio/glosario.md`):

- **R001:** Valor = valor_base + ajustes - descuentos (nunca negativo)
- **R002:** Descuentos acumulables: fijos primero, luego %
- **R003:** Descuento no reduce por debajo de mínimo
- **R004:** Cancelación: 24hs = 80%, después = 0%
- **R005:** Reembolso en método original

Todas estas reglas van en `payment.service.ts`

---

## 📞 Contacto

¿Dudas sobre diseño backend?
- Revisa convenciones backend
- Consulta glosario de dominio (reglas R001-R005)
- Coordina con Arquitecto Frontend si hay API calls

**Estado:** Listo para recibir delegación del Orquestador 🚀
