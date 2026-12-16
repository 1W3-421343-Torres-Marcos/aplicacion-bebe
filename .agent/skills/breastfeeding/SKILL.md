---
name: breastfeeding
description: "Usar al implementar, modificar o testear el módulo de lactancia a pecho natural, su cronómetro persistente y el indicador de próximo pecho."
---

# Lactancia a Pecho Natural

## Especificaciones técnicas

- Tabla `nursing_sessions (id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, ended_at INTEGER NULL, notes TEXT NULL)`.
- Tabla `nursing_segments (id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES nursing_sessions(id) ON DELETE CASCADE, side TEXT NOT NULL CHECK(side IN ('left','right')), started_at INTEGER NOT NULL, ended_at INTEGER NULL)`.
- Índices recomendados en `nursing_sessions(started_at)` y `nursing_segments(session_id, started_at)`.

## Reglas de negocio

- Solo puede existir como máximo 1 sesión activa (`ended_at IS NULL`) a la vez.
- **Cronómetro persistente**: nunca usar un contador acumulado en memoria; el tiempo transcurrido se calcula como `Date.now() - started_at` leyendo el registro desde SQLite para sobrevivir bloqueos, segundo plano o cierre de la app.
- **Cambio de lado**: en el instante `T`, cierra el segmento activo (`ended_at = T`) e inserta un nuevo segmento con el lado opuesto (`started_at = T, ended_at = NULL`).
- **Cálculos dinámicos**: duración total de una toma = suma de `(ended_at - started_at)` de sus segmentos; pecho inicial = `side` del primer segmento ordenado por `started_at ASC`; próximo pecho sugerido = opuesto al pecho inicial de la última toma completada (o activa si corresponde).
- **Alta manual y edición/eliminación**: requiere `ended_at > started_at` y al menos 1 segmento válido sin solapamientos; eliminar una toma borra en cascada sus segmentos y recalcula métricas.

## Archivos que toca

- `src/app/domain/breastfeeding/**`
- `src/app/features/nursing/**`
- `src/app/features/home/**`

## Criterios de aceptación

- [x] Iniciar toma persiste sesión y segmento inicial en SQLite de inmediato.
- [x] Cronómetro conserva exactitud tras recargar, bloquear pantalla o pasar la app a segundo plano.
- [x] Cambio de lado registra segmentos continuos sin perder tiempo y finaliza correctamente.
- [x] Pantalla de inicio muestra tiempo desde la última toma, pecho inicial y próximo pecho sugerido.
- [x] Alta manual, edición y borrado actualizan dinámicamente el historial y el pecho sugerido.
- [x] Tests unitarios cubren duraciones multi-segmento, balance I/D y próximo pecho.
