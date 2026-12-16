# emma-app

Aplicación móvil Android (*local-first*, 100% offline) pensada para los padres de **Emma** durante la internación posparto y los primeros meses en casa. Permite registrar con una sola mano la lactancia (pecho natural y sacaleches), el inventario FIFO del banco de leche, pañales, molestias maternas, peso, consultas y sueño, generando resúmenes dinámicos listos para seguimiento diario y pediátrico.

- **Repositorio**: `https://github.com/1W3-421343-Torres-Marcos/aplicacion-bebe`
- **Tablero de progreso**: [docs/plan.md](./plan.md)
- **Sistema de diseño**: [docs/design.md](./design.md)

## Estructura general de carpetas

```text
aplicacion bebe/
├── AGENTS.md                        # Reglas persistentes always_on y protocolo de trabajo
├── .gitignore                       # Exclusiones de Node, Angular, Capacitor/Android, DB y .env
├── .agent/
│   └── skills/                      # Documentación modular cargada bajo demanda
│       ├── sqlite-persistence/SKILL.md
│       ├── breastfeeding/SKILL.md
│       ├── milk-bank/SKILL.md
│       ├── diapers/SKILL.md
│       ├── maternal-discomfort/SKILL.md
│       ├── summaries-export/SKILL.md
│       ├── backup-restore/SKILL.md
│       └── growth-sleep/SKILL.md
├── docs/
│   ├── readme.md                    # Resumen ejecutivo y arquitectura de carpetas
│   ├── design.md                    # Tokens Día/Noche, tipografía, componentes y marca
│   └── plan.md                      # Tablero liviano de fases (F1..F7) y registro de avance
├── src/                             # (Se crea a partir de F1)
│   ├── assets/fonts/                # Fuentes locales .woff2 (Nunito, Plus Jakarta Sans)
│   ├── styles/                      # CSS Custom Properties (temas) y utilidades Tailwind
│   └── app/
│       ├── core/                    # Motor SQLite, migraciones, tema y configuración
│       ├── domain/                  # Lógica pura TypeScript + tests Vitest (.spec.ts)
│       ├── features/                # Pantallas y repositorios por módulo
│       └── shared/                  # Componentes UI reutilizables ergonómicos
└── android/                         # Proyecto nativo Capacitor (generado en F1)
```
