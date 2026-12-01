![rencode, herramientas de desarrollo que convergen en una verificación](assets/rencode-cover.png)

# rencode

Configura y verifica proyectos desde el compositor de **T3 Code**. Elige el stack, revisa sus reglas y comprobaciones, y después activa los agentes y las skills que necesita el proyecto.

## Instalar

Con **Node.js 22.20+**, **pnpm** y Git, ejecuta este comando en el equipo donde corre el agente de T3. En Windows puedes pegarlo en PowerShell o en CMD.

```sh
pnpm dlx "https://codeload.github.com/Nick0oo/rencode/tar.gz/refs/tags/v0.8.0"
```

Abre un proyecto en T3 Code y selecciona **`$rencode`** en el compositor. Si ya tenías una sesión abierta, usa **Restart agent session** para refrescar el selector. T3 muestra las skills que expone el proveedor seleccionado. [Selector de T3 Code](https://github.com/pingdotgg/t3code/blob/main/docs/user/composer.md#commands-and-skills)

El instalador añade el motor, 8 perfiles editables, 16 paquetes y 17 skills opcionales al catálogo. Si ya configuraste [Gentle AI](https://github.com/Gentleman-Programming/gentle-ai), elige **Ya tengo Gentle**. Para indexar el código, instala [CodeGraph](https://github.com/colbymchenry/codegraph) y habilítalo en el perfil.

## Desde T3 Code

![Un proyecto pasa por sus comprobaciones antes de usar herramientas especializadas](assets/rencode-flow.png)

1. **Configura este proyecto.** rencode propone el tipo y sus controles. Para un proyecto nuevo, recomienda una arquitectura y acuerda cómo comprobar el primer flujo.
2. **Elige un perfil.** Usa el del repo, uno guardado o un archivo JSON. Revisa y ajusta proveedor, modelo y esfuerzo por rol. Combina paquetes y selecciona skills de un directorio propio.
3. **Verifica este cambio.** Ejecuta los controles en una copia temporal del árbol Git, incluidos cambios sin commit. El informe muestra qué pasó, qué falló y qué falta comprobar.

También puedes pedir **«Lista mis perfiles y paquetes»**, **«Amplía mi ecosistema con …»** o **«Ejecuta Judgment Day»**. La revisión dual se usa a pedido o para cambios de riesgo alto según el perfil. Confirma los modelos disponibles en tu instalación de T3. [Biblioteca](skills/rencode/references/library.md) · [Judgment Day](skills/rencode/references/judgment.md)

## Runtime y trabajo paralelo

rencode guarda las rutas de modelo y la política del proyecto en `rencode.json`. La preferencia de carpeta de skills queda en Git local. Al delegar, lee el registro con `gentle-ai skill-registry list --json` y prepara los parámetros de T3 con el modelo exacto, el alcance y las rutas `SKILL.md` elegidas. Cada subagente recibe su encargo y carga solo las skills que necesita. [Onboarding](skills/rencode/references/setup.md) · [Runtime](skills/rencode/references/runtime.md)

Pide **«Planifica el trabajo en paralelo»** para ordenar dependencias y separar los archivos que se solapan. El plan se guarda en Git local. Cuando se pidan hilos nuevos, T3 puede abrirlos con el modelo del rol y un worktree por escritor. [Planificación paralela](skills/rencode/references/parallel.md)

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

rencode se instala como skill del compositor y usa el runtime y las herramientas de T3 para los hilos y subagentes. Activarlo de forma transparente al iniciar cada turno o desde **New project** requiere un punto de integración en el host. El proveedor conserva la ejecución de su revisión RDD nativa. El ahorro de tokens queda por medir en Usage con tareas equivalentes. [Orquestación de T3](https://github.com/pingdotgg/t3code/blob/main/docs/orchestration-v2/orchestrator-mcp-server.md) · [Usage en T3](https://github.com/pingdotgg/t3code/blob/main/docs/user/usage.md)

La elección de evidencia antes de cargar skills se inspira en [la charla de Lauren Tan](https://ai.engineer/talks/O_zcc6Xl12g-all-code-is-slop-except-mine). Para arquitectura y trabajo por etapas, rencode usa ODD de [Gentle AI](https://github.com/Gentleman-Programming/gentle-ai).

## Desarrollo

```sh
pnpm install --frozen-lockfile
pnpm catalog check
pnpm test
pnpm install:app
```
