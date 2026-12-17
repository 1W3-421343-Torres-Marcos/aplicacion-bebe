---
name: growth-sleep
description: "Usar al implementar los módulos complementarios post-MVP de peso, consultas pediátricas, sueño y notas rápidas o medicación."
---

# Crecimiento, Consultas Pediátricas y Sueño

## Especificaciones técnicas

- Tabla `weight_records (id TEXT PRIMARY KEY, measured_at INTEGER NOT NULL, weight_grams INTEGER NOT NULL CHECK(weight_grams > 0), notes TEXT NULL)`.
- Tabla `pediatric_visits (id TEXT PRIMARY KEY, visited_at INTEGER NOT NULL, doctor_name TEXT NULL, notes TEXT NOT NULL, next_visit_at INTEGER NULL)`.
- Tabla `sleep_sessions (id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, ended_at INTEGER NULL, notes TEXT NULL)`.
- Tabla `quick_logs (id TEXT PRIMARY KEY, logged_at INTEGER NOT NULL, category TEXT NOT NULL CHECK(category IN ('medication','vitamin','note')), label TEXT NOT NULL, notes TEXT NULL)`.

## Reglas de negocio

- El peso se almacena siempre en **gramos enteros** (`INTEGER`, ej. `3250`) y se formatea en la UI (`3,25 kg` o `3250 g`), evitando errores de punto flotante.
- El registro de sueño reutiliza el patrón de cronómetro persistente basado en `started_at` guardado en SQLite (máximo 1 sesión abierta con `ended_at IS NULL`) además de permitir alta manual y edición.
- Notas rápidas/medicación permiten registrar administración frecuente (ej. Vitamina D) y notas libres con timestamp exacto.
- Las 4 tablas deben quedar integradas al esquema de `backup-restore`.

## Archivos que toca

- `src/app/domain/growth-sleep/**`
- `src/app/features/growth-sleep/**`

## Criterios de aceptación

- [x] Registro de peso valida gramos positivos y calcula variación respecto al registro anterior.
- [x] Consultas pediátricas permiten guardar notas clínicas y fecha de próximo control.
- [x] Cronómetro de sueño persiste `started_at` en disco y calcula duración al finalizar o suspender.
- [x] Notas rápidas/medicación soportan categorías y ABM completo.
- [x] Todos los registros se incluyen en el flujo de backup y restore JSON.
