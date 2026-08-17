# ServiPro Console Siigo

Consola de sincronización (script CLI construido con NestJS) que concilia afiliados de la base de datos de ServiPro con los clientes registrados en **Siigo**.

## ¿Qué hace?

1. Consulta en PostgreSQL las afiliaciones con `siigo_sync_status` en `PENDING` o `FAILED`, junto con los datos del cliente asociado (documento y nombre).
2. Por cada afiliación, busca en Siigo un cliente cuyo número de identificación coincida (`GET /v1/customers?identification=...`).
3. Actualiza el estado de la afiliación según el resultado:
   - **Coincidencia única** → `siigo_sync_status = SUCCESS` y guarda el `siigo_id`.
   - **Sin coincidencias** o **coincidencias ambiguas** (más de una) → `siigo_sync_status = FAILED` con el motivo.
4. Reintenta automáticamente (hasta 3 intentos) ante errores recuperables de la API (`429`, `503`), con backoff simple.
5. Aplica un pequeño retardo (250ms) entre solicitudes para no saturar la API de Siigo.
6. Al finalizar, genera un reporte CSV (`reports/no-encontrados-<timestamp>.csv`) con las afiliaciones no encontradas, ambiguas o con error.

> **Importante:** este proceso solo *enlaza* afiliados existentes en la base de datos con clientes que ya existen en Siigo, buscándolos por número de documento. **No crea clientes nuevos en Siigo.**

## Arquitectura

```
src/
├── affiliations/
│   └── affiliations.repository.ts   # Consultas SQL sobre las tablas affiliations/clients
├── siigo/
│   ├── siigo-auth.service.ts        # Autenticación y cacheo de token de Siigo
│   └── siigo-customers.service.ts   # Búsqueda de clientes por documento
├── sync/
│   ├── sync.command.ts              # Orquesta el proceso de sincronización
│   ├── unmatched-report.writer.ts   # Genera el CSV de no encontrados
│   └── sync.module.ts
├── database/
│   └── database.module.ts           # Pool de conexión a PostgreSQL (pg)
├── app.module.ts
└── main.ts                          # Punto de entrada: crea el contexto Nest y ejecuta SyncCommand
```

Es una aplicación de **contexto Nest sin servidor HTTP** (`NestFactory.createApplicationContext`): se ejecuta una vez, hace el trabajo y termina.

## Requisitos

- Node.js
- Acceso a una base de datos PostgreSQL con las tablas `affiliations` y `clients`
- Credenciales de API de Siigo (usuario, access key y partner ID)

## Configuración

Copia `.env.example` a `.env` y completa los valores:

```env
DATABASE_URL=postgresql://user:password@host:port/database
DB_SSL=true

SIIGO_BASE_URL=https://api.siigo.com
SIIGO_USERNAME=
SIIGO_ACCESS_KEY=
SIIGO_PARTNER_ID=
```

## Instalación

```bash
npm install
```

## Uso

```bash
# Ejecutar la sincronización directamente con ts-node
npm run sync:siigo

# Compilar y ejecutar en producción
npm run build
npm run sync:siigo:prod
```

Al finalizar, la consola imprime un resumen:

```
--- Resumen de sincronización ---
Total procesadas: N
Exitosas: N
No encontradas / ambiguas: N
Errores: N
Reporte de no encontrados: reports/no-encontrados-<timestamp>.csv
```

## Tests

```bash
npm run test        # unit tests
npm run test:cov    # con cobertura
```

## Scripts disponibles

| Script | Descripción |
| --- | --- |
| `sync:siigo` | Ejecuta la sincronización con `ts-node` |
| `sync:siigo:prod` | Ejecuta la sincronización desde `dist/` |
| `build` | Compila el proyecto con `nest build` |
| `lint` | Ejecuta ESLint con `--fix` |
| `format` | Formatea el código con Prettier |
| `test` / `test:watch` / `test:cov` | Ejecutan la suite de tests con Jest |
