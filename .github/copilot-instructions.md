# 🏭 Instrucciones Globales - Fábrica de Software LavetOnline (Backend)

**Versión:** 1.1  
**Ámbito:** Backend (bpg-lavetOnline)  
**Última actualización:** 2026-12-21

---

## 🎯 Propósito

Estas instrucciones definen las reglas y convenciones para **agentes y skills backend** en la fábrica de software LavetOnline.

**Nota:** Las instrucciones globales en fpv-lavet aplican también aquí. Este documento complementa con especificidades de Node.js/Express/MongoDB.

**Modo token-eficiente obligatorio:** aplicar [PROTOCOLO-TOKEN-MINIMO.md](C:\proyectos\Proyecto-lavetOnline\fpv-lavet\.github\factory-lite\PROTOCOLO-TOKEN-MINIMO.md).

**Dependencia de entrada:** `fpi-lavet` inicia sesión y entrega contexto/token a las apps operativas.

---

## 📋 Convenciones Específicas Backend

### TypeScript/Node.js

#### Estructura de Proyecto
```
src/
├── config/                # Configuración (DB, JWT, env)
├── core/                  # Middlewares, error handling
├── modules/               # Módulos por dominio
│   └── <dominio>/
│       ├── controllers/   # Controladores HTTP
│       ├── services/      # Lógica de negocio
│       ├── models/        # Esquemas Mongoose
│       ├── routes/        # Rutas Express
│       ├── dto/           # Data Transfer Objects (validación)
│       └── types/         # Interfaces TypeScript
├── shared/                # Utilidades, decoradores
├── types/                 # Tipos globales
└── server.ts              # Entry point
```

#### Naming Conventions

**Rutas (Routes):**
```
Método + Ruta lógica + Versión
  ✅ GET   /api/v1/payments
  ✅ POST  /api/v1/payments
  ✅ GET   /api/v1/payments/:paymentId
  ✅ PUT   /api/v1/payments/:paymentId
  ✅ DELETE /api/v1/payments/:paymentId
```

**Controllers:**
```
Nombre: <Dominio>Controller
Método: <acción>()
  ✅ class PaymentController {
       async createPayment(req, res) { }
       async getPayment(req, res) { }
       async updatePayment(req, res) { }
     }
```

**Services:**
```
Nombre: <Dominio>Service
Método: <acción>Async()
  ✅ class PaymentService {
       async createPaymentAsync(data) { }
       async getPaymentByIdAsync(id) { }
       async applyDiscountAsync(paymentId, discount) { }
     }
```

**Models (Mongoose):**
```
Nombre: <Dominio>Schema + <Dominio>Model
  ✅ const paymentSchema = new Schema({...})
     const Payment = model('Payment', paymentSchema)
```

### 2. **Calidad de Código Backend**

✅ **Validaciones obligatorias:**
- Pasar `npm run lint` sin warnings
- Pasar `npm run build` exitosamente
- Tipado fuerte: sin `any` a menos que sea justificado
- Usar Zod o similar para validación de DTOs

✅ **Request/Response Validation:**
```typescript
// DTOs con Zod
export const CreatePaymentDTO = z.object({
  atencion_id: z.string().uuid(),
  monto_final: z.number().positive(),
  metodo_pago: z.enum(['efectivo', 'tarjeta', 'transferencia']),
});
```

✅ **Error Handling:**
```typescript
// Siempre responder con estructura estándar
{
  "codigo": "VALIDATION_ERROR" | "NOT_FOUND" | "UNAUTHORIZED" | "INTERNAL_ERROR",
  "mensaje": "Descripción clara del error",
  "detalles": [
    { "campo": "monto_final", "error": "Debe ser mayor a 0" }
  ]
}
```

### 3. **Integración con Contratos OpenAPI**

**Regla:**
> Cada endpoint en backend DEBE implementar exactamente el contrato OpenAPI definido en `docs/contratos-api/<modulo>.openapi.yaml`

**Validación:**
```bash
# Validar que tu implementación cumple el contrato
npm run validate-contract -- docs/contratos-api/pagos.openapi.yaml
```

### 4. **MongoDB + Mongoose Convenciones**

**Nombres de Colecciones:**
```
singular, snake_case, inglés
  ✅ payment
  ✅ payment_discount
  ✅ service_type
  ❌ payments, Payments, payment_discounts
```

**Esquema:**
```typescript
const paymentSchema = new Schema({
  atencionId: { type: Schema.Types.ObjectId, ref: 'Atencion', required: true },
  montoBase: { type: Number, required: true, min: 0 },
  descuentos: [{ type: Schema.Types.ObjectId, ref: 'Discount' }],
  montoFinal: { type: Number, required: true },
  metodoPago: { type: String, enum: ['efectivo', 'tarjeta', 'transferencia'] },
  estado: { type: String, enum: ['pendiente', 'completado', 'rechazado', 'cancelado'] },
  fechaPago: { type: Date },
  referenciaTransaccion: String,
  comprobantUrl: String,
  crearEn: { type: Date, default: Date.now },
  actualizarEn: { type: Date, default: Date.now },
});
```

**Índices:**
```typescript
paymentSchema.index({ atencionId: 1 });
paymentSchema.index({ estado: 1 });
paymentSchema.index({ crearEn: -1 });
```

### 5. **Seguridad**

✅ **JWT Authentication:**
```typescript
// Middleware de autenticación
export const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ codigo: 'UNAUTHORIZED' });
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ codigo: 'INVALID_TOKEN' });
  }
};
```

✅ **Validación de Entrada:**
- Siempre validar datos de entrada con Zod
- Sanitizar strings (nunca confiar en input)
- Validar tipos y ranges

✅ **Variables de Entorno:**
- Nunca hardcodear secretos
- Usar `.env` + `.env.example`
- Validar que existan en startup

### 6. **Testing**

**Preferencia:** Jest + Supertest para rutas

```bash
npm test                    # Ejecutar todos los tests
npm test -- --coverage      # Con coverage
```

**Estructura:**
```
tests/
├── unit/                  # Tests de servicios
├── integration/           # Tests de rutas + DB
└── fixtures/              # Datos de prueba
```

---

## 🔄 Flujo de Desarrollo Backend

```
1. Issue/PR creado con OpenAPI spec
   ↓
2. Agente Backend Architect:
   - Revisa OpenAPI spec
   - Diseña estructura de carpetas
   - Define modelos Mongoose
   
3. Agente Backend Dev:
   - Implementa controllers
   - Implementa services
   - Implementa models
   - Valida con Zod
   
4. Validaciones:
   - npm run lint ✅
   - npm run build ✅
   - npm test ✅
   - Contrato OpenAPI ✅
   
5. PR merged
   ↓
6. Retrospectiva: ¿Qué mejorar?
```

---

## 📚 Recursos Clave

- **Dominio:** `docs/dominio/glosario.md` (compartido con fpv-lavet)
- **Contratos API:** `docs/contratos-api/`
- **Modelos:** `src/modules/*/models/`
- **Agentes:** `.github/agents/`
- **Skills:** `.github/skills/`

---

## 📋 Checklist Pre-PR

- [ ] `npm run lint` pasa sin warnings
- [ ] `npm run build` compila exitosamente
- [ ] `npm test` pasa
- [ ] Contrato OpenAPI implementado exactamente
- [ ] Documentación de API actualizada
- [ ] `.env.example` actualizado si hay nuevas vars
- [ ] Modelos Mongoose con índices apropiados
- [ ] Validación Zod en todos los DTOs
- [ ] Error handling con estructura estándar

---

## 🚀 Próximos Pasos

1. ✅ Crear Orquestador Master (backend-aware)
2. ⏳ Crear agentes backend especializados
3. ⏳ Crear skills backend reutilizables
4. ⏳ Implementar GitHub Actions para CI/CD backend
5. ⏳ Ejecutar piloto: módulo pagos
