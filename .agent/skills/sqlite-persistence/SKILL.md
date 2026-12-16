---
name: sqlite-persistence
description: "Usar al configurar SQLite local, crear o modificar migraciones versionadas, gestionar app_settings o implementar repositorios base."
---

# Persistencia SQLite Local

## Especificaciones técnicas

- Motor principal: `@capacitor-community/sqlite` en Android con `PRAGMA foreign_keys = ON` en cada apertura de conexión.
- Fallback de desarrollo web: `jeep-sqlite` (solo en navegador local; la app móvil usa SQLite nativo).
- Tabla de control de esquema:
  - `schema_migrations (version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL)`
- Tabla de preferencias clave-valor (reemplaza por completo a `localStorage`):
  - `app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL)`
- Convención de datos: claves primarias UUID v4 (`TEXT`) y timestamps Epoch UTC en milisegundos (`INTEGER`).

## Reglas de negocio

- Las migraciones son estrictamente aditivas, numeradas (`V1`, `V2`, ...), idempotentes y ejecutadas dentro de una transacción atómica.
- Prohibido almacenar columnas derivadas (totales, promedios, duraciones o saldos de stock); solo se guardan eventos crudos.
- Prohibido usar `localStorage` o `sessionStorage` para eventos clínicos o preferencias.

## Archivos que toca

- `src/app/core/database/sqlite.service.ts`
- `src/app/core/database/migration-runner.ts`
- `src/app/core/database/migrations/**`
- `src/app/core/database/app-settings.repository.ts`

## Criterios de aceptación

- [x] Conexión SQLite inicializa offline con `PRAGMA foreign_keys = ON`.
- [x] `MigrationRunner` aplica migraciones pendientes en orden e impide re-ejecutar versiones ya registradas.
- [x] `app_settings` permite leer y escribir preferencias (tema, fecha de nacimiento, vencimientos FIFO) sin usar `localStorage`.
- [x] Tests unitarios verifican idempotencia de migraciones y rollback ante error SQL.
