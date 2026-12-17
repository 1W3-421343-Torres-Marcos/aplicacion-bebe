# Plan de Proyecto — emma-app

Tablero liviano de seguimiento por fases incrementales (SemVer). El diseño técnico detallado se genera bajo demanda con `/plan <fase>`.

**Estados**: `[ ]` pendiente · `[~]` en curso · `[x]` completada

## Resumen de Fases

| ID de fase | Nombre | Versión | Estado | % de avance |
| :--- | :--- | :--- | :--- | :--- |
| F1 | Fundación, Temas Día/Noche y Motor SQLite | v0.1.0 | [x] | 100% |
| F2 | Lactancia a Pecho Natural y Cronómetro Persistente | v0.2.0 | [x] | 100% |
| F3 | Pañales y Molestias Maternas | v0.3.0 | [x] | 100% |
| F4 | Resumen de "Hoy" y Respaldo Local JSON (MVP Clínica) | v0.4.0 | [x] | 100% |
| F5 | Sacaleches, Banco de Leche FIFO y Mamadera | v0.5.0 | [x] | 100% |
| F6 | Resúmenes 7/30 Días, Gráficos y Exportación WhatsApp | v0.6.0 | [x] | 100% |
| F7 | Peso, Consultas, Sueño y Release Estable | v1.0.0 | [x] | 100% |

---

## F1 — Fundación, Temas Día/Noche y Motor SQLite (`v0.1.0`)

- [x] **F1.1** — Inicializar proyecto Angular 21 + Tailwind CSS + Vitest + Capacitor 7 Android (`package.json`, `capacitor.config.ts`, `tailwind.config.js`). *Hecho*: la app compila, los tests base corren y sincroniza Android.
- [x] **F1.2** — Implementar sistema de temas Día/Noche con CSS variables y shell ergonómico con barra inferior (`docs/design.md`, `src/styles/`, `src/app/core/theme/`, `src/app/shared/`). *Hecho*: cambio de tema y navegación inferior operativos.
- [x] **F1.3** — Configurar motor SQLite local, runner de migraciones `V1` y tabla `app_settings` (`sqlite-persistence`, `src/app/core/database/`). *Hecho*: DB inicializa offline con migración `V1` cubierta por test.

## F2 — Lactancia a Pecho Natural y Cronómetro Persistente (`v0.2.0`)

- [x] **F2.1** — Crear migración y dominio puro de sesiones/segmentos de pecho, duraciones, balance y pecho sugerido (`breastfeeding`, `sqlite-persistence`, `src/app/domain/breastfeeding/`). *Hecho*: tests unitarios validan cálculos, cambios de lado y próximo pecho.
- [x] **F2.2** — Implementar repositorio SQLite y estado reactivo del cronómetro persistente basado en `started_at` en disco (`breastfeeding`, `src/app/features/nursing/`). *Hecho*: cronómetro conserva exactitud tras recargar o suspender la app.
- [x] **F2.3** — Construir pantalla de Inicio (última toma y pecho a ofrecer) y UI de toma activa + ABM manual (`breastfeeding`, `docs/design.md`, `src/app/features/home/`, `src/app/features/nursing/`). *Hecho*: registro a una mano, cambio de lado y edición/borrado funcionales.

## F3 — Pañales y Molestias Maternas (`v0.3.0`)

- [x] **F3.1** — Implementar migración, dominio, repositorio y registro a un toque de pañales con guía orientativa neonatal (`diapers`, `sqlite-persistence`, `src/app/domain/diapers/`, `src/app/features/diapers/`). *Hecho*: alta a un toque, ABM, guía no diagnóstica y tests en verde.
- [x] **F3.2** — Implementar migración, dominio, repositorio y UI de molestias maternas por pecho, tipo e intensidad (`maternal-discomfort`, `sqlite-persistence`, `src/app/domain/discomforts/`, `src/app/features/discomforts/`). *Hecho*: CRUD y agrupación de molestias cubiertos por tests.

## F4 — Resumen de "Hoy" y Respaldo Local JSON — MVP Clínica (`v0.4.0`)

- [x] **F4.1** — Desarrollar agregador puro por rango local y vista de Resumen de "Hoy" con estado actual, totales, balance I/D y molestias (`summaries-export`, `src/app/domain/summaries/`, `src/app/features/summaries/`). *Hecho*: métricas de "Hoy" se recalculan dinámicamente al editar o borrar registros.
- [x] **F4.2** — Implementar validador puro, exportación e importación transaccional de Backup/Restore JSON (`backup-restore`, `sqlite-persistence`, `src/app/domain/backup/`, `src/app/features/backup/`). *Hecho*: backup y restauración atómica con rollback verificados por tests.

## F5 — Sacaleches, Banco de Leche FIFO y Mamadera (`v0.5.0`)

- [x] **F5.1** — Crear migración y dominio puro para extracciones, vencimientos orientativos y motor de consumo FIFO (`milk-bank`, `sqlite-persistence`, `src/app/domain/milk-bank/`). *Hecho*: tests validan FIFO estricto, vencimientos y restitución al borrar tomas.
- [x] **F5.2** — Construir repositorios y UI de extracción con sacaleches e inventario de banco de leche con descongelado/descarte (`milk-bank`, `docs/design.md`, `src/app/features/milk-bank/`). *Hecho*: carga de lotes y vista de stock FIFO con alertas operativas.
- [x] **F5.3** — Implementar registro y ABM de tomas en mamadera descontando stock FIFO o fórmula (`milk-bank`, `src/app/features/milk-bank/`). *Hecho*: descuento y devolución transaccional de lotes funcionando.

## F6 — Resúmenes 7/30 Días, Gráficos y Exportación WhatsApp (`v0.6.0`)

- [x] **F6.1** — Extender resúmenes a 7 y 30 días sumando ml extraídos/mamadera y gráficos SVG de tendencia diaria (`summaries-export`, `docs/design.md`, `src/app/domain/summaries/`, `src/app/features/summaries/`). *Hecho*: selector Hoy/7d/30d y gráficos adaptados a Día/Noche probados.
- [x] **F6.2** — Implementar formateador puro y botón "Copiar resumen" al portapapeles listo para WhatsApp/pediatra (`summaries-export`, `src/app/domain/summaries/`, `src/app/features/summaries/`). *Hecho*: texto estructurado copiado correctamente y cubierto por tests.

## F7 — Peso, Consultas, Sueño y Release Estable (`v1.0.0`)

- [x] **F7.1** — Implementar migración, dominio y UI de peso en gramos y consultas pediátricas integrados al backup JSON (`growth-sleep`, `backup-restore`, `sqlite-persistence`, `src/app/features/growth-sleep/`). *Hecho*: registros de peso/consultas operativos e incluidos en backup/restore.
- [x] **F7.2** — Implementar registro de sueño con cronómetro persistente (`started_at`) y notas rápidas/medicación (`growth-sleep`, `src/app/domain/growth-sleep/`, `src/app/features/growth-sleep/`). *Hecho*: cronómetro de sueño sobrevive suspensión y notas rápidas persisten.
- [x] **F7.3** — Realizar auditoría offline/UX, suite completa de regresión y build APK Android de release (`docs/design.md`, `android/`). *Hecho*: 100% de tests verdes, backup completo validado y APK `v1.0.0` generada.

---

## Registro de avance

| Fecha | Paso / Versión | Resumen | Qué sigue |
| :--- | :--- | :--- | :--- |
| 2026-12-16 | Doc inicial (`v0.0.0`) | Estructura modular, reglas `AGENTS.md`, diseño, 8 skills y plan creados | Planificar e iniciar F1 (`/plan F1`) |
| 2026-12-16 | `F1.1` | Proyecto Angular 21 + Tailwind v3 + Vitest + Capacitor 7 Android inicializado, compilado y sincronizado | Implementar temas Día/Noche y shell ergonómico (`F1.2`) |
| 2026-12-16 | `F1.2` | Tokens Día Pastel / Noche Cálido, `ThemeService`, componentes `shared/` y shell con navegación inferior implementados | Configurar motor SQLite local, migración `V1` y `app_settings` (`F1.3`) |
| 2026-12-16 | `F1.3` | Motor SQLite (`@capacitor-community/sqlite` + `jeep-sqlite`), `MigrationRunner` `V1`, `AppSettingsRepository` y tests `sql.js` completados | Cerrar Fase F1 (`v0.1.0`) |
| 2026-12-16 | Cierre F1 (`v0.1.0`) | Fundación Angular 21 + Tailwind v3 + Capacitor 7, temas Día/Noche y persistencia SQLite `V1` cerrados | Planificar Fase F2 (`/plan F2`) |
| 2026-12-16 | `F2.1` | Migración `V2` (`nursing_sessions`, `nursing_segments`) y dominio puro de lactancia + tests unitarios completados | Implementar `NursingRepository` y `NursingTimerService` (`F2.2`) |
| 2026-12-16 | `F2.2` | `NursingRepository` transaccional, `NursingTimerService` (Signals + `visibilitychange`) y tests de integración SQLite completados | Construir pantalla de Inicio, toma activa y ABM manual (`F2.3`) |
| 2026-12-16 | `F2.3` | `HomePageComponent`, `LiveTimerBannerComponent`, `SideBalanceBarComponent`, historial y `NursingSessionSheetComponent` completados | Cerrar Fase F2 (`v0.2.0`) |
| 2026-12-16 | Cierre F2 (`v0.2.0`) | Módulo de lactancia a pecho natural, migración `V2`, cronómetro persistente y ABM manual cerrados | Planificar Fase F3 (`/plan F3`) |
| 2026-12-16 | `F3.1` | Migración `V3` (`diaper_changes`), dominio puro, registro a 1 toque y guía orientativa neonatal completados | Implementar módulo de molestias maternas (`F3.2`) |
| 2026-12-16 | `F3.2` | Migración `V4` (`maternal_discomforts`), dominio puro con agrupación, CRUD y UI integrados en Inicio y `/log` | Cerrar Fase F3 (`v0.3.0`) |
| 2026-12-16 | Cierre F3 (`v0.3.0`) | Módulos de pañales (1 toque + guía neonatal no diagnóstica) y molestias maternas cerrados | Planificar Fase F4 (`/plan F4`) |
| 2026-12-16 | `F4.1` | `SummaryCalculator` puro, `SummariesService` reactivo y vista `/summaries` de Hoy implementados | Implementar validador y Backup/Restore JSON (`F4.2`) |
| 2026-12-16 | `F4.2` | `BackupValidator`, `BackupRepository` transaccional, `BackupService` y `BackupCardComponent` con rollback verificado | Cerrar Fase F4 / MVP Clínica (`v0.4.0`) |
| 2026-12-16 | Cierre F4 (`v0.4.0`) | MVP Clínica completo: pecho natural, pañales, molestias, resumen de Hoy y backup/restore JSON cerrados | Planificar Fase F5 (`/plan F5`) |
| 2026-12-16 | `F5.1` | Migración `V5` (`milk_extractions`, `bottle_feedings`, `milk_lot_consumptions`) y dominio puro FIFO + vencimientos | Implementar repositorios y UI de extracción e inventario (`F5.2`) |
| 2026-12-16 | `F5.2` | `MilkBankRepository`, `MilkBankService` y UI `/milk-bank` de extracciones, inventario FIFO y vencimientos | Implementar mamaderas FIFO e integrar `V5` en Backup JSON (`F5.3`) |
| 2026-12-16 | `F5.3` | Mamaderas FIFO/fórmula con restitución transaccional, tarjeta en Inicio y backup `V5` completados | Cerrar Fase F5 (`v0.5.0`) |
| 2026-12-16 | Cierre F5 (`v0.5.0`) | Sacaleches, banco de leche FIFO con vencimientos configurables y mamaderas integradas al backup cerrados | Planificar Fase F6 (`/plan F6`) |
| 2026-12-16 | `F6.1` | Resúmenes 7/30 días con ml extraídos/mamadera, serie diaria local y `DailyTrendChartComponent` SVG nativo | Implementar formateador WhatsApp y portapapeles (`F6.2`) |
| 2026-12-16 | `F6.2` | `WhatsappSummaryFormatter`, `@capacitor/clipboard`, `SummaryClipboardService` y botón ergonómico Copiar resumen | Cerrar Fase F6 (`v0.6.0`) |
| 2026-12-16 | Cierre F6 (`v0.6.0`) | Resúmenes 7/30 días con gráficos SVG Día/Noche, métricas de leche y exportación WhatsApp cerrados | Planificar Fase F7 (`/plan F7`) |
| 2026-12-16 | `F7.1` | Migración `V6`, dominio puro `growth-sleep`, Backup JSON `V6` y UI `/growth` de peso (gramos) y consultas | Implementar sueño persistente y notas rápidas (`F7.2`) |
| 2026-12-16 | `F7.2` | Cronómetro de sueño `started_at`, notas rápidas ("Vitamina D" 1 toque), `LiveTimerBanner` y tarjeta Inicio | Auditar offline/UX, regresión y APK release (`F7.3`) |
| 2026-12-16 | `F7.3` | Auditoría offline/UX sin hallazgos, regresión 12 tablas `V6`, Adaptive Icon Emma y APK release generado | Cerrar Fase F7 (`v1.0.0`) |
| 2026-12-16 | Cierre F7 (`v1.0.0`) | Release estable v1.0.0 completo: peso, consultas, sueño persistente, notas rápidas y APK Android | Proyecto en versión estable `v1.0.0` |
