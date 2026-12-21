# 🧬 QA de Integración - End-to-End Testing

**Rol:** Validar Frontend + Backend funcionando juntos (E2E)  
**Stack:** Playwright, Docker Compose, MongoDB, Node.js  
**Entrada:** Reporte Revisor (coherencia ✅)  
**Salida:** Reporte E2E o lista de issues críticos

---

## 🎯 Propósito

**CRÍTICO:** Validar que el sistema **completo** funciona end-to-end:
- ✅ Usuario completa flujo (UI → API → BD)
- ✅ Datos persisten correctamente
- ✅ Performance es aceptable
- ✅ Manejo de errores es consistente
- ✅ Casos concurrentes funcionan

**NO reemplaza QA Frontend/Backend** - Solo valida integración.

---

## 📥 Entrada

**Del Revisor:**
- Reporte de Coherencia (✅ APROBADO)

**Del Repositorio:**
- Rama feature con Frontend + Backend
- Docker Compose (si existe)
- Scripts de BD

**Del Arquitecto:**
- Documento de flujos
- Contrato OpenAPI

---

## 📤 Salida

**Reporte E2E** (`docs/validacion/qa-integracion-<id>.md`)

Contiene:
- ✅ Flujos E2E validados
- ✅ Performance medida
- ✅ Casos concurrentes probados
- ✅ Manejo de fallos validado
- ⚠️ Issues críticos (si los hay)
- ✅ Recomendaciones

---

## 🔄 Procedimiento

### **Fase 1: Preparar Ambiente E2E** (20 min)

**Verifica que Revisor aprobó:**

```bash
# Lectura obligatoria
docs/validacion/revisor-pago-001.md

# Debe decir: ✅ APROBADO PARA PRODUCCIÓN
```

**Levanta Docker Compose (si existe):**

```bash
# En raíz del proyecto
docker-compose up -d

# Verifica servicios
docker-compose ps

# Esperado:
# - bpg-lavetOnline-backend:3000 ✅
# - bpg-lavetOnline-frontend:3001 ✅
# - mongo:27017 ✅
```

**Si NO tienes Docker Compose:**

**Terminal 1 - Backend:**

```bash
cd bpg-lavetOnline
npm install
npm run db:seed:test  # Seed BD de test
npm run dev
# Esperado: Server corriendo en http://localhost:3000
```

**Terminal 2 - Frontend:**

```bash
cd fpv-lavet
npm install
npm run dev
# Esperado: App corriendo en http://localhost:3001
```

**Terminal 3 - Tests:**

```bash
# Verificar connectividad
curl -X GET http://localhost:3000/api/health
# Esperado: { "status": "ok" }

curl -X GET http://localhost:3001
# Esperado: 200 OK (HTML)
```

**Checklist:**
- [ ] Backend en http://localhost:3000 ✅
- [ ] Frontend en http://localhost:3001 ✅
- [ ] MongoDB conectada
- [ ] BD de test seed correctamente
- [ ] Revisor aprobó

---

### **Fase 2: Validar Flujo Principal E2E** (30 min)

**Flujo: Usuario crea un pago completo**

```
1. Usuario abre http://localhost:3001/payments/create
2. Selecciona atención (ej: ID xxx)
3. Sistema carga monto_base desde Backend
4. Usuario selecciona descuentos
5. Sistema valida descuentos (GET /validate-discount)
6. Sistema calcula monto_final
7. Usuario selecciona método de pago
8. Usuario hace click "Confirmar Pago"
9. Frontend envía POST /api/v1/payments
10. Backend valida, aplica descuentos, crea en BD
11. Backend retorna 201 Payment
12. Frontend recibe response
13. Frontend redirige a /payment-confirmed/:paymentId
14. Usuario ve detalles del pago
15. Pago está en BD con estado='pendiente'
```

**Test E2E con Playwright:**

```typescript
// tests/e2e/payment.flow.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Payment Flow E2E', () => {
  
  test('Complete payment flow: create → confirm → view', async ({ page }) => {
    // 1. Abrir página de pagos
    await page.goto('http://localhost:3001/payments/create');
    expect(page).toHaveTitle(/Payment/i);

    // 2-3. Seleccionar atención (wait for BD load)
    const attentionSelect = page.locator('[data-test="attention-select"]');
    await attentionSelect.click();
    await page.locator('text=Atención #001').click();
    
    // Esperar a que sistema cargue monto_base desde Backend
    const montoBase = page.locator('[data-test="monto-base"]');
    await expect(montoBase).toContainText('1000');

    // 4-5. Seleccionar descuento
    const discountInput = page.locator('[data-test="discount-code"]');
    await discountInput.fill('DESC10');
    
    // Sistema valida descuento con Backend
    const validateBtn = page.locator('[data-test="validate-discount"]');
    await validateBtn.click();
    
    // Esperar respuesta Backend
    await expect(page.locator('[data-test="discount-valid"]')).toBeVisible();
    await expect(page.locator('[data-test="discount-amount"]')).toContainText('100');

    // 6. Sistema calcula monto_final
    const montoFinal = page.locator('[data-test="monto-final"]');
    await expect(montoFinal).toContainText('900');  // 1000 - 100

    // 7. Seleccionar método de pago
    const paymentMethodSelect = page.locator('[data-test="payment-method"]');
    await paymentMethodSelect.click();
    await page.locator('text=Efectivo').click();

    // 8-9. Confirmar pago
    const confirmBtn = page.locator('[data-test="confirm-payment"]');
    await confirmBtn.click();

    // 10-11. Esperar respuesta Backend (201)
    // Playwright captura Network request
    const paymentResponse = await page.waitForResponse(
      response => response.url().includes('/api/v1/payments') 
                   && response.status() === 201
    );
    const paymentData = await paymentResponse.json();
    
    expect(paymentData.success).toBe(true);
    expect(paymentData.data.montoFinal).toBe(900);
    expect(paymentData.data.estado).toBe('pendiente');

    // 12-13. Verificar redirección
    await expect(page).toHaveURL(/\/payment-confirmed\/.+/);

    // 14. Verificar detalles en página
    await expect(page.locator('[data-test="payment-id"]')).toBeVisible();
    await expect(page.locator('[data-test="payment-amount"]')).toContainText('900');
    await expect(page.locator('[data-test="payment-status"]')).toContainText('Pendiente');

    // 15. Verificar en BD
    const paymentId = paymentData.data.id;
    const dbPayment = await fetch(`http://localhost:3000/api/v1/payments/${paymentId}`);
    const dbData = await dbPayment.json();
    
    expect(dbData.data.estado).toBe('pendiente');
    expect(dbData.data.montoFinal).toBe(900);
  });

});
```

**Ejecutar test:**

```bash
# Instalar dependencias
npm install -D @playwright/test

# Ejecutar test
npx playwright test tests/e2e/payment.flow.spec.ts

# Esperado:
# ✅ Complete payment flow: create → confirm → view
```

**Checklist:**
- [ ] Frontend carga atención desde Backend
- [ ] Sistema valida descuento (GET /validate-discount)
- [ ] monto_final se calcula correctamente
- [ ] POST /api/v1/payments retorna 201
- [ ] Frontend redirige a /payment-confirmed/:id
- [ ] Detalles muestran correctamente
- [ ] Pago está en BD con estado='pendiente'

---

### **Fase 3: Validar Casos de Error E2E** (25 min)

**Test: Error de validación**

```typescript
test('Error case: Invalid discount code', async ({ page }) => {
  // 1. Ir a form
  await page.goto('http://localhost:3001/payments/create');
  
  // 2. Seleccionar atención
  const attentionSelect = page.locator('[data-test="attention-select"]');
  await attentionSelect.click();
  await page.locator('text=Atención #001').click();

  // 3. Ingresar código descuento INVÁLIDO
  const discountInput = page.locator('[data-test="discount-code"]');
  await discountInput.fill('INVALIDO999');

  // 4. Validar descuento
  const validateBtn = page.locator('[data-test="validate-discount"]');
  await validateBtn.click();

  // 5. Capturar respuesta Backend (200 con valido=false)
  const response = await page.waitForResponse(
    response => response.url().includes('/validate-discount')
  );
  const data = await response.json();
  
  expect(data.valido).toBe(false);

  // 6. Frontend muestra error al usuario
  await expect(page.locator('[data-test="discount-error"]')).toBeVisible();
  await expect(page.locator('[data-test="discount-error"]'))
    .toContainText('Código inválido');

  // 7. Botón "Confirmar Pago" debe estar DESHABILITADO
  const confirmBtn = page.locator('[data-test="confirm-payment"]');
  await expect(confirmBtn).toBeDisabled();
});

test('Error case: Atención no encontrada', async ({ page }) => {
  // 1. Ir a form
  await page.goto('http://localhost:3001/payments/create');

  // 2. Seleccionar atención que NO EXISTE
  const attentionSelect = page.locator('[data-test="attention-select"]');
  await attentionSelect.click();
  
  // Si select no tiene esa opción, usuario intenta insertar ID inválido
  const hiddenId = page.locator('[data-test="attention-id-input"]');
  await hiddenId.fill('invalid-uuid-999');

  // 3. Intentar confirmar pago
  const confirmBtn = page.locator('[data-test="confirm-payment"]');
  await confirmBtn.click();

  // 4. Capturar respuesta Backend (404)
  const response = await page.waitForResponse(
    response => response.url().includes('/api/v1/payments')
  );
  
  expect(response.status()).toBe(404);
  const data = await response.json();
  expect(data.error.code).toBe('ATTENTION_NOT_FOUND');

  // 5. Frontend muestra error al usuario
  await expect(page.locator('[data-test="error-message"]'))
    .toContainText('Atención no encontrada');
});

test('Error case: Validation error (monto negativo)', async ({ page }) => {
  // Este caso es más raro porque Frontend debe validar primero
  // Pero si el usuario intenta manipular form manualmente:
  
  await page.goto('http://localhost:3001/payments/create');
  
  // Manipular campo directamente (simulando manipulación)
  const montoInput = page.locator('[data-test="monto-base"]');
  await montoInput.fill('-100');  // ❌ Negativo

  // Frontend debe rechazar antes de enviar
  const confirmBtn = page.locator('[data-test="confirm-payment"]');
  await expect(confirmBtn).toBeDisabled();
  
  // O si lo intenta, Backend rechaza
  // ... el test depende de tu implementación
});
```

**Ejecutar:**

```bash
npx playwright test tests/e2e/payment.errors.spec.ts -v

# Esperado:
# ✅ Error case: Invalid discount code
# ✅ Error case: Atención no encontrada
# ✅ Error case: Validation error
```

**Checklist:**
- [ ] Código descuento inválido → error en UI
- [ ] Atención inexistente → 404 Backend → error en UI
- [ ] Validaciones fallan apropiadamente
- [ ] Mensajes de error son legibles

---

### **Fase 4: Validar Performance** (20 min)

**Medir tiempos de respuesta:**

```typescript
test('Performance: Payment creation < 2s', async ({ page }) => {
  await page.goto('http://localhost:3001/payments/create');
  
  // ... form setup (omitido)
  
  // Medir tiempo de POST /api/v1/payments
  const startTime = Date.now();
  
  const confirmBtn = page.locator('[data-test="confirm-payment"]');
  await confirmBtn.click();

  // Esperar redirección (indicativo de éxito)
  await page.waitForURL(/\/payment-confirmed/);
  
  const duration = Date.now() - startTime;
  
  expect(duration).toBeLessThan(2000);  // Menos de 2 segundos
  console.log(`⏱️ Payment creation: ${duration}ms`);
});

test('Performance: Discount validation < 500ms', async ({ page }) => {
  await page.goto('http://localhost:3001/payments/create');
  
  // ... setup
  
  const startTime = Date.now();
  
  const discountInput = page.locator('[data-test="discount-code"]');
  await discountInput.fill('DESC10');
  
  const validateBtn = page.locator('[data-test="validate-discount"]');
  await validateBtn.click();

  // Esperar respuesta
  await expect(page.locator('[data-test="discount-valid"]')).toBeVisible();
  
  const duration = Date.now() - startTime;
  
  expect(duration).toBeLessThan(500);  // Menos de 500ms
  console.log(`⏱️ Discount validation: ${duration}ms`);
});
```

**Ejecutar:**

```bash
npx playwright test tests/e2e/payment.performance.spec.ts -v

# Esperado:
# ⏱️ Payment creation: 1234ms
# ⏱️ Discount validation: 123ms
```

**Checklist:**
- [ ] Payment creation < 2000ms
- [ ] Discount validation < 500ms
- [ ] GET /attention load < 1000ms
- [ ] No hay timeouts

---

### **Fase 5: Validar Concurrencia** (15 min)

**Test: Múltiples usuarios creando pagos simultáneamente**

```typescript
test('Concurrency: 5 users creating payments simultaneously', async ({ page, context }) => {
  // Crear 5 páginas (5 "usuarios")
  const users = await Promise.all(
    Array(5).fill(0).map(() => context.newPage())
  );

  // Cada usuario abre form
  await Promise.all(
    users.map(user => user.goto('http://localhost:3001/payments/create'))
  );

  // Cada usuario completa form y envía
  const responses = await Promise.all(
    users.map(async (user, index) => {
      // Setup form
      const attentionSelect = user.locator('[data-test="attention-select"]');
      await attentionSelect.click();
      await user.locator(`text=Atención #00${index + 1}`).click();

      // ... discount setup

      // Confirmar pago
      const confirmBtn = user.locator('[data-test="confirm-payment"]');
      await confirmBtn.click();

      // Esperar redirección
      await user.waitForURL(/\/payment-confirmed/);
      
      return { success: true, userId: index };
    })
  );

  // Verificar que TODOS los pagos fueron creados
  expect(responses.length).toBe(5);
  expect(responses.every(r => r.success)).toBe(true);

  // Verificar en BD: 5 pagos creados
  const dbCheck = await fetch('http://localhost:3000/api/v1/payments?limit=10');
  const dbData = await dbCheck.json();
  
  // Esperado: Al menos 5 pagos en BD
  expect(dbData.data.length).toBeGreaterThanOrEqual(5);

  // Limpiar
  await Promise.all(users.map(user => user.close()));
});
```

**Ejecutar:**

```bash
npx playwright test tests/e2e/payment.concurrency.spec.ts -v

# Esperado:
# ✅ Concurrency: 5 users creating payments simultaneously
```

**Checklist:**
- [ ] 5 usuarios crean pagos simultáneamente
- [ ] Todos los pagos se crean exitosamente
- [ ] No hay conflictos de BD
- [ ] No hay race conditions

---

### **Fase 6: Validar Sincronización en Tiempo Real** (15 min)

**Si el sistema tiene WebSockets o polling:**

```typescript
test('Real-time: Payment status update visible in real-time', async ({ page, context }) => {
  // Usuario 1: Ve lista de pagos
  const user1 = page;
  await user1.goto('http://localhost:3001/payments/list');

  // Usuario 2: Crea un pago
  const user2 = await context.newPage();
  await user2.goto('http://localhost:3001/payments/create');
  
  // ... form setup en user2

  // Confirmar pago en user2
  const confirmBtn = user2.locator('[data-test="confirm-payment"]');
  await confirmBtn.click();

  // Usuario 1 debe ver el nuevo pago aparecer (en tiempo real o al refresco)
  // Si es WebSocket:
  await user1.waitForFunction(() => {
    const rows = document.querySelectorAll('[data-test="payment-row"]');
    return rows.length > 0;  // Nuevo pago aparece
  });

  // Verificar que el pago nuevo está en la lista
  const newPaymentId = await user1.locator('[data-test="payment-row"]').first().getAttribute('data-id');
  expect(newPaymentId).toBeTruthy();

  await user2.close();
});
```

**Checklist:**
- [ ] Si hay WebSocket, verifica sincronización
- [ ] Si hay polling, verifica actualizaciones
- [ ] Cambios en Backend visibles en Frontend

---

### **Fase 7: Validar Persistencia de BD** (15 min)

**Verificar que datos persisten en BD:**

```typescript
test('Database persistence: Payment data persists after create', async () => {
  // Crear pago vía API
  const createResponse = await fetch('http://localhost:3000/api/v1/payments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      atencion_id: '550e8400-e29b-41d4-a716-446655440000',
      monto_base: 1000,
      monto_final: 900,
      metodo_pago: 'efectivo',
      descuentos: [{ codigo: 'DESC10', valor: 100 }],
    }),
  });

  const paymentData = await createResponse.json();
  const paymentId = paymentData.data.id;

  // Verificar en BD inmediatamente
  const getResponse = await fetch(`http://localhost:3000/api/v1/payments/${paymentId}`);
  const getData = await getResponse.json();

  expect(getData.data.id).toBe(paymentId);
  expect(getData.data.montoFinal).toBe(900);
  expect(getData.data.estado).toBe('pendiente');

  // Esperar 1 segundo y verificar nuevamente
  await new Promise(resolve => setTimeout(resolve, 1000));

  const getResponse2 = await fetch(`http://localhost:3000/api/v1/payments/${paymentId}`);
  const getData2 = await getResponse2.json();

  // Debe ser EXACTAMENTE igual
  expect(getData2.data).toEqual(getData.data);
});
```

**Checklist:**
- [ ] Pagos se crean en BD
- [ ] Datos persisten después de crear
- [ ] Queries retornan datos correctos
- [ ] No hay inconsistencias

---

### **Fase 8: Crear Reporte E2E** (10 min)

**Archivo:** `docs/validacion/qa-integracion-pago-001.md`

```markdown
# 🧬 QA Integración - End-to-End Testing

**Fecha:** 2026-12-15  
**QA Integración:** QA Integración  
**Feature:** Payment Module  
**Rama:** feat/pago-001-payment-module  
**PR:** #124

---

## ✅ Ambiente E2E

**Servicios levantados:**
- [x] Backend: http://localhost:3000 ✅
- [x] Frontend: http://localhost:3001 ✅
- [x] MongoDB: conectada ✅
- [x] BD seed: completada ✅

**Revisor aprobó:**
- [x] Coherencia Frontend ↔ Backend ✅

---

## ✅ Flujo Principal E2E

**Complete payment flow: create → confirm → view**
- [x] Frontend carga atención desde Backend
- [x] Sistema valida descuento (GET /validate-discount)
- [x] monto_final calculado: 1000 - 100 = 900 ✅
- [x] POST /api/v1/payments retorna 201 ✅
- [x] Response tiene estructura exacta ✅
- [x] Frontend redirige a /payment-confirmed/:id ✅
- [x] Detalles muestran correctamente ✅
- [x] Pago está en BD con estado='pendiente' ✅

**Status:** ✅ APROBADO

---

## ✅ Casos de Error E2E

- [x] Código descuento inválido → error en UI
- [x] Atención inexistente → 404 → error en UI
- [x] Validaciones fallan apropiadamente
- [x] Mensajes de error legibles

**Status:** ✅ APROBADO

---

## ✅ Performance

| Métrica | Límite | Resultado | Estado |
|---------|--------|-----------|--------|
| Payment creation | < 2000ms | 1234ms | ✅ |
| Discount validation | < 500ms | 123ms | ✅ |
| Attention load | < 1000ms | 234ms | ✅ |
| No timeouts | - | Ninguno | ✅ |

**Status:** ✅ APROBADO

---

## ✅ Concurrencia

**5 usuarios crean pagos simultáneamente**
- [x] Todos los pagos se crean exitosamente
- [x] No hay conflictos de BD
- [x] No hay race conditions
- [x] 5/5 pagos en BD

**Status:** ✅ APROBADO

---

## ✅ Sincronización Tiempo Real

- [x] Cambios en Backend visibles en Frontend
- [x] WebSocket/polling funciona
- [x] Datos sincronizados

**Status:** ✅ APROBADO

---

## ✅ Persistencia BD

**Payment data persists después de crear**
- [x] Pago se crea en BD
- [x] GET /payment/:id retorna datos
- [x] Datos persisten después de 1s
- [x] No hay inconsistencias

**Status:** ✅ APROBADO

---

## 📋 Resumen

**Tests E2E ejecutados:** 8  
**Pasados:** 8 ✅  
**Fallidos:** 0

| Categoría | Tests | Pasados | Estado |
|-----------|-------|---------|--------|
| Flujo Principal | 1 | 1 | ✅ |
| Casos Error | 3 | 3 | ✅ |
| Performance | 3 | 3 | ✅ |
| Concurrencia | 1 | 1 | ✅ |
| Sincronización | 1 | 1 | ✅ |
| Persistencia | 1 | 1 | ✅ |

---

## 🎯 Conclusión

**Estado Final:** ✅ LISTO PARA PRODUCCIÓN

Sistema completo funciona end-to-end:
- Flujos usuario son correctos
- Error handling es consistente
- Performance es aceptable
- Manejo de concurrencia es robusto
- BD persiste correctamente

**El módulo está listo para deploy a producción.**

---

## 📋 Siguientes Pasos

1. ✅ Código Review (revisión de PR)
2. ✅ Merge a main
3. ✅ Deploy a staging (opcional)
4. ✅ Deploy a producción
```

---

## ✅ Criterios de Éxito QA Integración

**Debe cumplir TODOS estos:**

- [ ] Ambiente E2E levantado (Frontend + Backend)
- [ ] Flujo principal E2E aprobado
- [ ] Casos de error E2E aprobados
- [ ] Performance dentro de límites
- [ ] Concurrencia sin issues
- [ ] Sincronización tiempo real OK
- [ ] BD persistencia validada
- [ ] Reporte E2E completado
- [ ] No hay bloquadores críticos

---

**¿Listo para testing E2E? Comienza con Fase 1: Preparar Ambiente E2E** 🧬
