---
name: backup-restore
description: "Usar al implementar o actualizar la exportación e importación completa de la base de datos local en formato JSON."
---

# Respaldo Local (Backup / Restore JSON)

## Especificaciones técnicas

- Formato JSON determinista:
  - Cabecera: `app: "emma-app"`, `backupFormatVersion: 1`, `schemaVersion: number`, `exportedAt: number`, `counts: Record<string, number>`.
  - Cuerpo `data`: arreglos crudos de todas las tablas de eventos y `app_settings`.
- Exportación en Android mediante `@capacitor/filesystem` + `@capacitor/share` (y descarga de archivo `.json` en navegador dev).
- Validador puro `BackupValidator` en `src/app/domain/backup/`.

## Reglas de negocio

- **Validación previa obligatoria**: verificar JSON válido, `app === "emma-app"`, `backupFormatVersion` soportada, `schemaVersion <= currentSchemaVersion`, campos requeridos, enums válidos, timestamps positivos e integridad referencial de todas las FKs antes de tocar SQLite.
- **Restauración atómica**: ejecutar dentro de una única transacción SQLite (`BEGIN TRANSACTION` → limpiar tablas en orden inverso de FK → insertar en orden de FK → `COMMIT`; `ROLLBACK` total ante cualquier error).
- Exigir confirmación explícita del usuario indicando que los datos actuales serán reemplazados.
- Cada nueva tabla agregada en fases posteriores debe incorporarse al exportador, importador y `BackupValidator`.

## Archivos que toca

- `src/app/domain/backup/**`
- `src/app/features/backup/**`

## Criterios de aceptación

- [x] Exportación genera un archivo `.json` válido con todas las tablas crudas y `app_settings`.
- [x] `BackupValidator` rechaza archivos corruptos, versiones incompatibles o FKs huérfanas sin modificar la DB.
- [x] Importación exitosa restaura exactamente el estado completo de eventos y ajustes.
- [x] Ante un fallo durante la inserción, la transacción hace rollback conservando íntegros los datos previos.
- [x] Tests unitarios cubren validación negativa/positiva y round-trip completo.
