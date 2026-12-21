# 📋 Contratos API (OpenAPI Specifications) - Backend

**Versión:** 1.0  
**Ámbito:** Implementación Backend (bpg-lavetOnline)

Este directorio contiene las especificaciones OpenAPI que el backend debe implementar exactamente.

Coordina con el frontend en fpv-lavet: `fpv-lavet/docs/contratos-api/`

## 📂 Estructura

```
contratos-api/
├── README.md                          # Este archivo
├── pagos.openapi.yaml                 # Contrato: módulo de pagos
├── atenciones.openapi.yaml            # Contrato: gestión de atenciones
└── schemas/                           # Esquemas reutilizables
    ├── common.yaml                    # Tipos comunes
    └── errores.yaml                   # Errores estándar
```

## 🚀 Cómo Implementar

1. **Leer** el contrato desde fpv-lavet
2. **Crear rutas Express** que implementen exactamente el contrato
3. **Validar respuestas** contra schema con Zod
4. **Pasar validación CI:**
   ```bash
   npx swagger-cli validate ../fpv-lavet/docs/contratos-api/pagos.openapi.yaml
   ```

## ✅ Validación de Contratos

```bash
# Validar que el contrato es válido
npx swagger-cli validate docs/contratos-api/pagos.openapi.yaml

# O desde la raíz del proyecto
npm run validate:contract
```
