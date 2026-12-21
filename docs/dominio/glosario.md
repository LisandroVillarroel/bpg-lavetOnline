# 📖 Glosario - Dominio LavetOnline (Backend)

Este es el archivo compartido de dominio. Ver versión completa en:
**fpv-lavet:** `fpv-lavet/docs/dominio/glosario.md`

## Conceptos Clave

**Atención:** Sesión de servicio veterinario  
**Pago:** Transacción monetaria por una atención  
**Descuento:** Reducción aplicada al valor  
**Paciente:** Animal bajo atención

Consulta el glosario maestro para definiciones detalladas, ejemplos y reglas de negocio.

## 💰 Reglas de Negocio - Pagos

### R001: Valor de Atención
```
valor_final = valor_base + extras - descuentos
(nunca puede ser negativo)
```

### R002: Descuentos Acumulables
Orden: descuentos fijos → descuentos porcentuales

### R003: Validación de Descuentos
- ¿Código existe?
- ¿Está activo?
- ¿No ha expirado?
- ¿Mínimo cumplido?
- ¿Máximo no excedido?

### R004: Cancelación (24hs)
- Dentro de 24hs: devolver 80%
- Después de 24hs: devolver 0%

### R005: Reembolso
- Procesar en método de pago original
- Registrar transacción de devolución

---

📌 Para más detalles, consulta el archivo maestro.
