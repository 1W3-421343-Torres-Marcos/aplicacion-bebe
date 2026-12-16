---
name: milk-bank
description: "Usar al trabajar en extracciones con sacaleches, inventario FIFO de banco de leche, cálculo de vencimientos o tomas en mamadera."
---

# Sacaleches, Banco de Leche FIFO y Mamadera

## Especificaciones técnicas

- Tabla `milk_extractions (id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, ended_at INTEGER NULL, side TEXT NOT NULL CHECK(side IN ('left','right','both')), volume_ml INTEGER NOT NULL CHECK(volume_ml > 0), storage_location TEXT NOT NULL CHECK(storage_location IN ('immediate','fridge','freezer')), thawed_at INTEGER NULL, discarded_at INTEGER NULL, notes TEXT NULL)`.
- Tabla `bottle_feedings (id TEXT PRIMARY KEY, fed_at INTEGER NOT NULL, source TEXT NOT NULL CHECK(source IN ('expressed_milk','formula')), volume_ml INTEGER NOT NULL CHECK(volume_ml > 0), notes TEXT NULL)`.
- Tabla `milk_lot_consumptions (id TEXT PRIMARY KEY, bottle_feeding_id TEXT NOT NULL REFERENCES bottle_feedings(id) ON DELETE CASCADE, extraction_id TEXT NOT NULL REFERENCES milk_extractions(id) ON DELETE RESTRICT, volume_ml INTEGER NOT NULL CHECK(volume_ml > 0))`.

## Reglas de negocio

- Nunca persistir `remaining_ml`: el disponible de cada lote en `fridge` o `freezer` (con `discarded_at IS NULL`) es `volume_ml - SUM(milk_lot_consumptions.volume_ml)`.
- **Vencimiento orientativo** (umbrales configurables en `app_settings`, mostrados como guía informativa):
  - `immediate` (ambiente): `started_at + 4 horas`.
  - `fridge` (heladera): `started_at + 4 días`.
  - `freezer`: `started_at + 6 meses (180 días)`.
  - Si `thawed_at != NULL`: `MIN(vencimiento_freezer, thawed_at + 24 horas)`.
- **Consumo FIFO estricto**: al registrar una mamadera con `source = 'expressed_milk'`, asignar lotes no vencidos y no descartados con `remaining_ml > 0`, priorizando primero lotes descongelados vigentes por `thawed_at ASC` y luego el resto por `started_at ASC` (más antiguo primero), pudiendo dividir la toma entre varios lotes.
- **Integridad transaccional**: borrar o editar una mamadera elimina/recalcula sus filas en `milk_lot_consumptions` dentro de una transacción SQLite, restituyendo el stock automáticamente.

## Archivos que toca

- `src/app/domain/milk-bank/**`
- `src/app/features/milk-bank/**`

## Criterios de aceptación

- [ ] Alta de extracción soporta lado (`left`/`right`/`both`), volumen en ml, duración opcional y destino.
- [ ] Cálculo de vencimientos FIFO contempla ambiente, heladera, freezer y límite de 24 h tras descongelar.
- [ ] Toma en mamadera con leche materna descuenta lotes en estricto orden FIFO (o alerta si no alcanza stock).
- [ ] Toma en mamadera con fórmula no descuenta stock del banco de leche.
- [ ] Editar o eliminar una mamadera restituye/recalcula lotes sin inconsistencias.
- [ ] Tests unitarios validan FIFO multi-lote, vencimientos, descongelado y restitución.
