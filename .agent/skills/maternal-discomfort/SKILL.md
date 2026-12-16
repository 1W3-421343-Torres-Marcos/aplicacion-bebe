---
name: maternal-discomfort
description: "Usar al implementar o modificar el registro, edición y seguimiento de molestias maternas."
---

# Molestias de la Madre

## Especificaciones técnicas

- Tabla `maternal_discomforts (id TEXT PRIMARY KEY, recorded_at INTEGER NOT NULL, symptom_type TEXT NOT NULL CHECK(symptom_type IN ('latch_pain','cracks','engorgement','redness','other')), affected_side TEXT NOT NULL CHECK(affected_side IN ('left','right','both')), severity TEXT NOT NULL CHECK(severity IN ('mild','moderate','high')), note TEXT NULL)`.
- Índice en `maternal_discomforts(recorded_at)`.

## Reglas de negocio

- Registro crudo con timestamp exacto (`recorded_at`), tipo de molestia, pecho afectado (`left`, `right`, `both`), intensidad (`mild`, `moderate`, `high`) y nota breve opcional (máx. 200 caracteres).
- ABM completo (alta rápida con chips táctiles, edición y eliminación).
- Funciones puras de agregación para agrupar por `symptom_type` y `affected_side`, contando ocurrencias y reportando la máxima intensidad en un rango de fechas.

## Archivos que toca

- `src/app/domain/discomforts/**`
- `src/app/features/discomforts/**`

## Criterios de aceptación

- [ ] Alta rápida registra molestia, pecho afectado, intensidad y nota opcional en pocos toques.
- [ ] Edición y eliminación modifican correctamente el historial y los resúmenes.
- [ ] Función pura de agrupación resume frecuencia y severidad máxima por tipo y pecho.
- [ ] Tests unitarios cubren validaciones y agrupación por rango temporal.
