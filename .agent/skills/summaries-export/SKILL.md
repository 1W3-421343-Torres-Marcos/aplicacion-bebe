---
name: summaries-export
description: "Usar al trabajar en la vista de resúmenes visuales (Hoy, 7 y 30 días), gráficos de tendencia o exportación de resumen para WhatsApp."
---

# Resúmenes Visuales y Exportación WhatsApp

## Especificaciones técnicas

- Módulo sin tablas SQLite propias: consulta eventos crudos en rangos `[startMs, endMs]` calculados en hora local del dispositivo para `today`, `7d` y `30d`.
- Motor puro `SummaryCalculator` y formateador puro `WhatsappSummaryFormatter` en `src/app/domain/summaries/`.
- Gráficos de tendencia diaria construidos con SVG/CSS nativo usando los tokens de color de `docs/design.md`.
- Copiado al portapapeles mediante `@capacitor/clipboard` con fallback a `navigator.clipboard`.

## Reglas de negocio

- Ninguna métrica se cachea en disco; todo se computa al vuelo desde SQLite para reflejar ediciones o borrados al instante.
- Estructura obligatoria de la vista:
  1. **Estado actual** arriba (toma en curso o tiempo desde la última toma, último pecho, próximo pecho sugerido y pañal más reciente).
  2. **Tarjetas de totales**: tomas al pecho, minutos totales al pecho, ml extraídos, ml en mamadera (desglosado materna vs. fórmula), pañales pis y caca.
  3. **Barra de balance Izquierdo vs. Derecho** (por minutos y/o cantidad de segmentos).
  4. **Gráfico simple de tendencia diaria** (en vistas de 7 y 30 días).
  5. **Resumen agrupado de molestias** del período.
- Botón **"Copiar resumen"** genera un texto limpio, legible y estructurado con fecha/período y métricas clave listo para pegar en WhatsApp o mostrar al pediatra.

## Archivos que toca

- `src/app/domain/summaries/**`
- `src/app/features/summaries/**`

## Criterios de aceptación

- [ ] Selector `Hoy | 7 días | 30 días` recalcula dinámicamente todos los bloques al instante.
- [x] Estado actual, totales, balance I/D y molestias coinciden exactamente con los eventos crudos.
- [ ] Gráficos diarios SVG/CSS se ven legibles tanto en Modo Día Pastel como en Modo Noche Cálido.
- [ ] Botón "Copiar resumen" copia un texto estructurado válido para WhatsApp y muestra confirmación visual.
- [ ] Tests unitarios verifican cortes de medianoche local, agregaciones y formato de texto WhatsApp.
