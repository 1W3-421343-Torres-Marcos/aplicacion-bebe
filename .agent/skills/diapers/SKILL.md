---
name: diapers
description: "Usar al implementar o modificar el registro rápido de pañales, notas de deposiciones y la guía orientativa neonatal."
---

# Pañales y Guía Neonatal Orientativa

## Especificaciones técnicas

- Tabla `diaper_changes (id TEXT PRIMARY KEY, changed_at INTEGER NOT NULL, type TEXT NOT NULL CHECK(type IN ('wet','dirty','both')), amount TEXT NULL CHECK(amount IN ('light','medium','heavy')), stool_color TEXT NULL CHECK(stool_color IN ('meconium','transitional','mustard_yellow','alert')), notes TEXT NULL)`.
- Índice en `diaper_changes(changed_at)`.

## Reglas de negocio

- **Registro rápido de 1 toque**: solo requiere `type` (`wet`, `dirty` o `both`), usando `changed_at = Date.now()` por defecto y permitiendo ajustar fecha/hora o detalles después.
- `amount` y `notes` son opcionales; `stool_color` solo aplica cuando `type` es `'dirty'` o `'both'` (`NULL` si es solo `'wet'`).
- **Guía orientativa neonatal**: calcula referencia esperada según días de vida (usando `baby_birth_at` opcional de `app_settings` o selector manual de día 1..6+), desde ~1 pañal mojado y meconio en día 1 hasta 6+ mojados y deposición amarillo mostaza a partir del día 5-6.
- La guía debe mostrarse siempre con leyenda clara de carácter **orientativo y no diagnóstico** (ante señal `alert` o dudas, consultar al pediatra).

## Archivos que toca

- `src/app/domain/diapers/**`
- `src/app/features/diapers/**`

## Criterios de aceptación

- [ ] Registro de pis, caca o ambos funciona con un solo toque desde la zona inferior.
- [ ] Permite cargar/editar cantidad, color/consistencia, hora y notas opcionales.
- [ ] Borrar un pañal actualiza de inmediato los conteos del período.
- [ ] Guía orientativa neonatal se muestra claramente rotulada como informativa/no diagnóstica.
- [ ] Tests unitarios validan reglas de `stool_color` y tabla de referencia por día de vida.
