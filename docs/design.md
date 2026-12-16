# Sistema de Diseño — emma-app

Identidad tierna de bebé recién nacida: cálida, suave y limpia, sin rosas saturados ni blanco puro encandilante. Pensada para operarse con **una sola mano** en internación y a las 3 AM.

## Ergonomía y Reglas de Uso

- **Zona del pulgar**: navegación principal y botones de registro primario anclados en el tercio inferior respetando `env(safe-area-inset-bottom)`.
- **Targets táctiles**: mínimo `48x48px` (`56px` en acciones primarias y cronómetro).
- **Codificación cromática fija**: cada color de acento pertenece exclusivamente a su módulo para reconocimiento visual inmediato.

## Paleta y Design Tokens (CSS Custom Properties)

| Token | Modo Día Pastel (`[data-theme="day"]`) | Modo Noche Cálido (`[data-theme="night"]`) | Uso |
| :--- | :--- | :--- | :--- |
| `--bg-app` | `#fff9f6` | `#181315` | Fondo principal de pantalla |
| `--bg-card` | `#ffffff` | `#241d20` | Superficie de tarjetas y sheets |
| `--text-primary` | `#3d3436` | `#f5ebe6` | Texto principal y cifras |
| `--text-muted` | `#7a6b6e` | `#b5a6a9` | Etiquetas secundarias y horarios |
| `--border-subtle` | `#f2e4df` | `#362c30` | Bordes suaves y divisores |
| `--accent-nursing` | `#e5989b` | `#d4848a` | Pecho natural (rosa empolvado) |
| `--accent-milk` | `#b8a4d9` | `#a38ec7` | Sacaleches / banco / mamadera (lavanda) |
| `--accent-diapers` | `#8fbc94` | `#7aa880` | Pañales (verde salvia) |
| `--accent-discomfort` | `#d9826c` | `#c9735e` | Molestias maternas (terracota suave) |
| `--accent-growth` | `#8ab4c9` | `#769eb3` | Peso, consultas y sueño (celeste polvo) |

- **Modo Noche Cálido**: evita tonos azules fríos para no encandilar durante tomas nocturnas.

## Tipografías y Escala

Autoalojadas localmente en `src/assets/fonts/` (`.woff2`) para funcionamiento 100% offline:

- **Marca y títulos (`--font-heading`)**: `Nunito` (`600`, `700`).
- **Cuerpo y métricas (`--font-body`)**: `Plus Jakarta Sans` (`400`, `500`, `600`, `700`).
- **Regla numérica**: aplicar `font-variant-numeric: tabular-nums` en cronómetros, contadores, ml y gramos para evitar saltos visuales.

| Rol | Tamaño / Altura de línea | Peso |
| :--- | :--- | :--- |
| Cronómetro activo | `36px / 40px` | `700` (`tabular-nums`) |
| Título de vista (`H1`) | `24px / 30px` | `700` |
| Título de tarjeta (`H2`) | `20px / 26px` | `600` |
| Cuerpo y botones | `16px / 24px` | `400` / `600` |
| Etiquetas secundarias | `14px / 20px` | `500` |
| Badges y chips compactos | `12px / 16px` | `600` |

## Geometría, Espaciados y Sombras

- **Radios**: `16px` (chips y botones), `20px` (tarjetas), `24px` (bottom sheets y contenedores destacados).
- **Espaciados (grilla base `4px`)**: margen lateral de pantalla `16px`, padding interno de tarjeta `16px–20px`, separación vertical entre tarjetas `12px–16px`.
- **Sombras**:
  - Día: `0 4px 16px rgba(61, 52, 54, 0.06)` (calidez sutil).
  - Noche: `none` (separación por contraste de superficie y `--border-subtle`).

## Componentes Reutilizables (`src/app/shared/`)

- `BottomNavComponent`: barra inferior fija con acceso a Inicio, Registro rápido, Banco de leche y Resúmenes.
- `BottomSheetComponent`: panel deslizable inferior para altas rápidas, edición y confirmaciones con una mano.
- `ModuleCardComponent`: tarjeta estándar (`20px` radius) con franja o badge de acento del módulo.
- `LiveTimerBannerComponent`: banner persistente superior/inferior cuando existe una toma o sueño activo.
- `QuickChipGroupComponent`: selector táctil de chips (`48px` alto mínimo) para lados, tipos o intensidades.
- `SideBalanceBarComponent`: barra proporcional Izquierdo vs. Derecho sin dependencias externas.

## Reglas de Marca, Logo e Iconografía

- **Logotipo**: palabra **Emma** en `Nunito Bold` acompañada de un isotipo SVG minimalista cálido.
- **Resguardo**: margen libre mínimo del `20%` alrededor del isotipo; no incluir texto debajo de `48px`.
- **Ícono Android**: Adaptive Icon con fondo `#fff9f6` e isotipo centrado en zona segura.
- **Iconografía**: SVG inline lineales con terminaciones redondeadas (`stroke-linecap: round`, `stroke-width: 1.75` a `2`), heredando `currentColor`.
