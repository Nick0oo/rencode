![rencode, herramientas de desarrollo que convergen en una verificación](assets/rencode-cover.png)

# rencode

Configura y verifica proyectos desde el compositor de **T3 Code**. Elige el stack, revisa sus reglas y comprobaciones, y después activa los agentes y las skills que necesita el proyecto.

## Instalar

Con **Node.js 22.20+**, **pnpm** y Git, ejecuta este comando en el equipo donde corre el agente de T3. En Windows puedes pegarlo en PowerShell o en CMD.

```sh
pnpm dlx "https://codeload.github.com/Nick0oo/rencode/tar.gz/refs/tags/v0.7.0"
```

Abre un proyecto en T3 Code y selecciona **`$rencode`** en el compositor. Si ya tenías una sesión abierta, usa **Restart agent session** para refrescar el selector. T3 muestra las skills que expone el proveedor seleccionado. [Selector de T3 Code](https://github.com/pingdotgg/t3code/blob/main/docs/user/composer.md#commands-and-skills)

El instalador añade el motor, 8 perfiles editables, 16 paquetes y 17 skills opcionales al catálogo. Para aplicar un perfil con las skills base instala [Gentle AI](https://github.com/Gentleman-Programming/gentle-ai). Para indexar el código, instala [CodeGraph](https://github.com/colbymchenry/codegraph) y habilítalo en el perfil.

## Desde T3 Code

![Un proyecto pasa por sus comprobaciones antes de usar herramientas especializadas](assets/rencode-flow.png)

1. **Configura este proyecto.** rencode propone el tipo y sus controles. Para un proyecto nuevo, recomienda una arquitectura y acuerda cómo comprobar el primer flujo.
2. **Elige un perfil.** Selecciona modelos por rol y combina paquetes reutilizables. Puedes sumar Impeccable y shadcn al paquete frontend.
3. **Verifica este cambio.** Ejecuta los controles en una copia temporal del árbol Git, incluidos cambios sin commit. El informe muestra qué pasó, qué falló y qué falta comprobar.

También puedes pedir **«Lista mis perfiles y paquetes»**, **«Amplía mi ecosistema con …»** o **«Ejecuta Judgment Day»**. La revisión dual se usa a pedido o para cambios de riesgo alto según el perfil. Confirma los modelos disponibles en tu instalación de T3. [Biblioteca](skills/rencode/references/library.md) · [Judgment Day](skills/rencode/references/judgment.md)

## Linters y reglas por stack

| Stack | Control preseleccionado | Reglas y comprobaciones |
| --- | --- | --- |
| Next.js / React / shadcn | Lint del repo o Biome | Imports sin uso, Hooks y código inalcanzable. Ejecuta tipos, pruebas y build si el repo los define. |
| Astro | Lint del repo o Biome | Analiza archivos `.astro` y su código embebido. Comprueba contenido y rutas. |
| Payload | Lint del repo o Biome | Regenera tipos y comprueba accesos, hooks y migraciones. |
| FastAPI | Ruff | Errores de Python, imports y patrones problemáticos. Ejecuta pytest si está configurado. |
| PostgreSQL / Supabase | SQLFluff | Sintaxis PostgreSQL y mayúsculas consistentes en migraciones SQL detectadas. Prueba cambios de datos y RLS en una base desechable. |
| Go | `go vet` | Analiza errores estáticos y ejecuta `go test ./...`. |
| Rust | Clippy y Rustfmt | Trata advertencias como errores, comprueba formato y ejecuta pruebas del workspace. |
| GitHub Actions / Docker | actionlint y BuildKit | Analiza workflows y Dockerfiles detectados, y valida Compose. |

Biome usa pnpm. Ruff y SQLFluff usan `uvx`. actionlint usa Go. Rust requiere Clippy y Rustfmt. Docker usa BuildKit y Compose. Para Vercel, Cloudflare, AWS y otros destinos, usa los comandos del proyecto. Para agentes con Eve o LangChain, usa el lint del lenguaje y añade pruebas de contratos y transiciones. [Reglas por stack](skills/rencode/references/stacks.md)

Versiona los comandos específicos del repo en la suite `quality` de `rencode-checks.json`. Los controles compartidos del tipo se ejecutan después. [Formato de suites](skills/rencode/references/workflow.md)

## Catálogo del equipo

Abre el repo de rencode en T3 y usa **`$rencode` «Edita el tipo Astro del equipo»**. Puedes versionar reglas, comprobaciones y skills del tipo, y editar o crear perfiles y paquetes. El comando `pnpm catalog set` valida el cambio y actualiza sus Markdown. El repo conserva su política aplicada hasta que vuelvas a aplicar el perfil. [Guía para contribuir](CONTRIBUTING.md)

[Tipos de proyecto](docs/catalogo/tipos/) · [Perfiles](docs/catalogo/perfiles.md) · [Paquetes](docs/catalogo/paquetes.md) · [Skills](docs/catalogo/skills.md)

## Estado de la integración

rencode se instala como skill del compositor. El arranque automático desde **New project** y la revisión RDD nativa requieren una integración adicional. El ahorro de tokens queda por medir en Usage con tareas equivalentes. [Usage en T3](https://github.com/pingdotgg/t3code/blob/main/docs/user/usage.md)

La elección de evidencia antes de cargar skills se inspira en [la charla de Lauren Tan](https://ai.engineer/talks/O_zcc6Xl12g-all-code-is-slop-except-mine). Para arquitectura y trabajo por etapas, rencode usa ODD de [Gentle AI](https://github.com/Gentleman-Programming/gentle-ai).

## Desarrollo

```sh
pnpm install --frozen-lockfile
pnpm catalog check
pnpm test
pnpm install:app
```
