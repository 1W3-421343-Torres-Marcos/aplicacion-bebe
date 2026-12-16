# AGENTS.md — emma-app

Reglas persistentes para el desarrollo de **emma-app** (seguimiento posparto y primeros meses de Emma, 100% offline).

## Stack tecnológico

- **Frontend y móvil**: Angular 21 (Standalone Components + Signals) + TypeScript (`strict: true`) + Tailwind CSS v3 + Capacitor 7 (Android).
- **Persistencia**: SQLite local (`@capacitor-community/sqlite`, con fallback `jeep-sqlite` solo para dev web) y migraciones SQL versionadas.
- **Testing**: Vitest para tests unitarios de lógica pura de dominio.

## Arquitectura y justificación

**Local-First por Capas con Núcleo de Dominio Puro** (`core/`, `domain/`, `features/`, `shared/`) sobre un **Registro de Eventos Crudos** en SQLite:
- Opera 100% offline, sin backend ni login, apta para clínica y madrugadas.
- Persistir únicamente eventos crudos con timestamps evita inconsistencias al editar o borrar registros: duraciones, balances, stock FIFO y resúmenes se calculan al consultar.
- Desacoplar reglas en funciones puras TypeScript (`src/app/domain/`) habilita tests unitarios rápidos y componentes simples.

**Supuestos adoptados:**
- *Angular 21 Standalone + Signals*: reactividad nativa simple sin NgModules ni librerías externas de estado.
- *Timestamps en Epoch UTC (`INTEGER` ms)*: consultas de rango indexadas y restas exactas; cortes de día según hora local del dispositivo.
- *Ajustes en tabla SQLite `app_settings`*: evita `localStorage` e integra preferencias al backup JSON.
- *Vitest para dominio puro*: ejecuta pruebas en milisegundos en Node sin navegador headless.
- *Gráficos SVG/CSS y fuentes `.woff2` locales*: cero dependencias pesadas y renderizado 100% offline coherente con temas Día/Noche.

## Convenciones de código

- TypeScript estricto (`noImplicitAny`, `strictNullChecks`); prohibido usar `any`.
- Código, archivos (`kebab-case`) y esquema SQL (`snake_case`) en inglés; textos de UI, commits y documentación en español.
- Componentes `standalone` con `ChangeDetectionStrategy.OnPush`, sin lógica de negocio en plantillas y estilizados con tokens CSS de `docs/design.md`.
- Claves primarias UUID v4 (`crypto.randomUUID()`) en todas las tablas de eventos para respaldos sin colisiones.
- Toda lógica de cálculo (duraciones, balance I/D, FIFO, vencimientos, resúmenes, validación JSON) debe vivir en funciones puras en `src/app/domain/` con su `.spec.ts`.

## Política de Git y SemVer

- Remoto: `https://github.com/1W3-421343-Torres-Marcos/aplicacion-bebe` (rama `main`).
- Conventional Commits atómicos en español referenciando el paso: `<tipo>(<alcance>): <descripción> [Fx.y]` (`feat`, `fix`, `refactor`, `docs`, `test`, `chore`).
- SemVer en `package.json` y tags Git: `0.MINOR.0` al cerrar cada fase (`v0.1.0` a `v0.6.0`), `PATCH` para fixes/ajustes y `1.0.0` al cerrar el primer release estable (`F7`).

## Lo que el agente NUNCA debe hacer

- Nunca commitear credenciales, archivos `.env` ni keystores Android (`.jks`, `.keystore`).
- Nunca ejecutar `git push --force`, `git reset --hard` ni comandos destructivos de Git sin confirmación explícita.
- Nunca guardar datos clínicos o eventos en `localStorage` o `sessionStorage`.
- Nunca persistir en SQLite totales, promedios, duraciones calculadas ni saldos de stock.
- Nunca implementar cronómetros con contadores en memoria; derivar siempre desde `started_at` guardado en SQLite.
- Nunca escribir código sin plan aprobado ni cargar skills de módulos ajenos al paso activo.

## Protocolo de trabajo

1. Cuando el usuario use `/plan` o pida planificar una fase o paso (ej: "/plan F1"), el agente DEBE:
   a. Leer esa fase en `docs/plan.md` y las skills de los módulos involucrados (solo esas).
   b. Generar el artefacto nativo de Antigravity: Implementation Plan + Task List, con diagramas cuando aporten (arquitectura, flujos, modelo de datos). No responder con un plan en texto plano en el chat.
   c. Detenerse y esperar la aprobación del usuario. No escribir código antes.
2. Al ejecutar, trabajar paso por paso siguiendo la Task List aprobada.
3. Al terminar CADA paso, y antes de continuar con el siguiente:
   a. Actualizar en `docs/plan.md`: los checkboxes, la tabla de resumen (estado y %) y el Registro de avance.
   b. Crear un commit atómico siguiendo Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`), referenciando el paso (ej: `feat(auth): implementar login [F1.2]`).
4. Al terminar una fase o un cambio significativo:
   a. Marcar los criterios de aceptación en los `SKILL.md` de los módulos involucrados.
   b. Actualizar la versión en el manifiesto del proyecto siguiendo SemVer (`0.MINOR.0` al cerrar cada fase en desarrollo, `PATCH` para fixes o ajustes internos, `MAJOR` para breaking changes o al alcanzar el release `1.0.0`).
   c. Registrar el cierre en `docs/plan.md`, realizar el commit de cierre de fase y crear el tag de Git correspondiente (ej: `v0.1.0`).
   d. Resumir qué quedó usable.
5. Leer solo la skill del módulo que se está tocando. No cargar documentación de otros módulos.
