# Stacks y controles

Usa esta referencia para proponer controles antes de elegir skills. `quality-plan` detecta los comandos base. Confirma cada comando contra el repo y su CI. Si falta un control esperado, registra el hueco y crea una comprobación concreta cuando corresponda al encargo. Añade los controles del dominio y los comandos de workspaces personalizados a la suite `quality` del proyecto.

En JavaScript y Astro, usa primero el script de lint que ya tenga el repo. El respaldo usa Biome 2.4 con el [preset incluido](../assets/biome.json) o la configuración de Biome del repo. El preset comprueba imports sin uso, código inalcanzable, Hooks fuera de nivel superior, claves duplicadas, comparaciones no estrictas y sentencias `debugger`. Para Python, usa Ruff con la configuración del proyecto o `E4,E7,E9,F,B,I` cuando falte. Las migraciones SQL detectadas en `migrations/` y `supabase/migrations/` pasan por SQLFluff con dialecto PostgreSQL y consistencia de mayúsculas en palabras clave. El preset DevOps usa actionlint y valida Dockerfiles detectados con BuildKit, además de resolver Compose.

| Proyecto | Paquete y comprobaciones pertinentes |
| --- | --- |
| Next.js, React y shadcn | `Next`. Comprueba lint, tipos y build mediante los scripts del repo. Para un flujo, verifica su entrada, estados y resultado observable con la suite E2E existente. Añade `Diseno-UI` o `QA-Web` cuando corresponda. |
| Astro y landings | `Astro`. Usa el check de tipos o contenido y el build del repo. Prueba la ruta publicada y los estados interactivos que cambian. |
| Payload | `Payload`. Comprueba acceso y hooks de la colección afectada, tipos generados, migraciones y build. Para Postgres, revisa el cambio con el paquete `Postgres`. |
| Full-Stack FastAPI Template | `FastAPI` y `Postgres`. Conserva la estructura del template. Comprueba pytest, OpenAPI y el cliente generado cuando cambie un contrato, y migraciones sobre una base desechable cuando cambien datos. Verifica que Docker Compose pueda resolver la configuración de desarrollo. |
| Go | `Go` incluye la base de Gentle. Usa `go test ./...`, `go vet ./...` y el lint ya adoptado. Prueba contratos de dependencia o casos de concurrencia cuando sean parte del cambio. |
| Rust | `Rust`. Usa `cargo fmt --check`, Clippy y las pruebas del workspace con los flags que el repo ya exige. Cuando cambie la interfaz de una CLI, comprueba argumentos, salidas y código de retorno. |
| PostgreSQL y Supabase | `Postgres`. Comprueba migraciones y consultas sobre el esquema correspondiente. Para Supabase verifica también RLS y separación entre usuarios o tenants cuando aplique. |
| GitHub Actions y Docker | `DevOps`. Valida el workflow sin publicar, la configuración de Compose y el build que cambió. Para infra propia verifica los comandos de IaC que ya usa el repo. Para Vercel, Cloudflare o AWS usa solo el paquete o documentación del destino real. `AWS-CodePipeline` es específico de CodePipeline y servicios asociados. |
| Eve y LangChain | `Eve` aporta orientación específica de Vercel. Para LangChain o LangGraph usa la documentación de la versión del repo. Comprueba contratos de herramientas, transiciones, errores y resultados con entradas reproducibles. |

Para herramientas ocasionales como Temporal, Medusa, Windmill o un starter particular, usa **«Amplía mi ecosistema con …»**. Analiza su repositorio y prepara un playbook cuando haya un caso real.
