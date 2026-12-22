# Despliegue Tipo de Atencion

Este documento resume los pasos para habilitar el mantenedor y uso de Tipo de Atencion en entorno operativo.

## 1) Actualizar menu base Veterinaria (coleccion menus)

Ejecutar:

- npm run menu:veterinaria:atencion

Script utilizado:

- scripts/update-menu-veterinaria-mantenedores-atencion.mongosh.js

## 2) Actualizar menu por empresa

Para una empresa puntual:

- Editar scripts/update-empresa-menu-veterinaria-mantenedores-atencion.mongosh.js
- Reemplazar REEMPLAZAR_EMPRESA_ID
- Ejecutar: npm run menu:empresa:veterinaria:atencion

Para todas las empresas tipo Veterinaria:

- npm run menu:empresas:veterinaria:atencion:all

Script utilizado:

- scripts/update-empresas-veterinaria-mantenedores-atencion-all.mongosh.js

## 3) Cargar tipos de atencion por defecto

Ejecutar:

- npm run seed:tipos-atencion:veterinaria

Script utilizado:

- scripts/import-tipos-atencion-default-veterinaria.mongosh.js

## 4) Verificar API

Endpoints:

- GET /api/tipo-atencion?empresa_Id=<empresaId>
- POST /api/tipo-atencion
- PUT /api/tipo-atencion/:id
- DELETE /api/tipo-atencion/:id

## 5) Verificar Frontend

Ruta del mantenedor:

- /mantenedores/tipo-atencion

Formulario de atencion:

- /veterinaria/atenciones

Módulo de pagos de atención:

- /veterinaria/pagos-atencion

Configurar la tarifa base (pesos chilenos, 0 si se cobra solo por detalle) en cada
tipo de atencion. Al seleccionar el tipo, su tarifa se suma una vez y queda guardada
en la atencion. Editar el catalogo no cambia las tarifas ya aplicadas. Las atenciones
anteriores sin tarifa base conservan una base de 0.

Usar Tipos de cargo adicional para extras como traslado o recargo nocturno.
No volver a ingresar como extra un servicio incluido en la tarifa base o en el
detalle clinico. Los conceptos historicos de consulta, insumo, procedimiento y
medicamento no se ofrecen al agregar cargos y no se eliminan del historial.

Nota operativa:

- El menu lateral se construye desde MenuItem del usuario/empresa en sesion.
- Despues de actualizar menu en BD, el usuario debe cerrar sesion y volver a ingresar.

## 6) Coleccion Postman recomendada

Archivo:

- postman/despliegue-tipo-atencion.postman_collection.json

Incluye requests para:

- Obtener menu Veterinaria
- Actualizar menu Veterinaria
- Actualizar menu de empresa
- Listar tipos de atencion
- Crear tipo de atencion de prueba

## 7) Inicializar DatosGlobales para pagos

Para una empresa puntual:

- Editar `scripts/seed-datos-globales-empresa-veterinaria.mongosh.js`
- Reemplazar `REEMPLAZAR_EMPRESA_ID`
- Ejecutar: `npm run seed:datos-globales:empresa:veterinaria`

Para todas las empresas veterinarias:

- Ejecutar: `npm run seed:datos-globales:veterinaria:all`

Valores por defecto cargados si faltan:

- `DatosGlobales.ivaPorcentaje`: `19`
- `DatosGlobales.MedioPago`: `efectivo`, `debito`, `credito`, `transferencia`
- `DatosGlobales.Bancos`:
  - Banco de Chile
  - BancoEstado
  - Banco Santander
  - BCI
  - Banco Itaú
  - Scotiabank
  - Banco Falabella
  - Banco Ripley
  - Banco Consorcio
  - Banco BICE
  - Banco Security
  - Banco Internacional
  - Mercado Pago
  - Tenpo
  - MACHBANK
  - Copec Pay
  - Tapp
  - Los Héroes Prepago
  - Coopeuch
