# Contribuir al catálogo de rencode

En T3 Code abre este repositorio y selecciona `$rencode`. Pídele **«Edita el tipo Astro del equipo para agregar SEO y GEO»**, **«Crea un perfil compartido con los paquetes Next y QA-Web»** o **«Agrega una skill al catálogo compartido»**. El agente prepara la edición y la documentación para que se puedan revisar juntas.

## Editar una entrada

Instala las dependencias con `pnpm install --frozen-lockfile`. Consulta una entrada y usa su JSON completo como borrador.

```sh
pnpm catalog show tipo astro
pnpm catalog set tipo ruta/al/borrador.json
pnpm catalog check
pnpm test
```

`set` actualiza una entrada por `name`, valida todas las referencias y regenera [los Markdown](docs/catalogo/). Incluye en tu pull request el JSON y sus Markdown generados. Si editas el JSON directamente, ejecuta `pnpm catalog docs` antes de revisar el diff.

| Entrada | Categoría | Datos |
| --- | --- | --- |
| Tipo de proyecto | `tipo` | Restricciones `rules`, paquetes `skillPacks`, skills `extras` y comprobaciones `checks`. Usa uno de los ocho nombres de tipo existentes. |
| Perfil | `perfil` | Proveedores y modelos por rol, `qualityPreset`, paquetes, extras, CodeGraph y revisión. Usa otro `name` para crear un perfil. |
| Paquete | `paquete` | `name` y `extras`, con las skills que se cargan junto a la base de Gentle. |
| Skill | `skill` | `name`, `source` con `dueño/repo#revisión` y `skill` con el ID publicado. |

## Ejemplo de Astro

Parte de `pnpm catalog show tipo astro`. Conserva las reglas que siguen vigentes y agrega el resultado que quieres comprobar. Si los proyectos Astro del equipo implementan el script `check:seo`, puedes añadir esta entrada a `checks` en el borrador.

```json
{ "name": "SEO de páginas generadas", "command": ["pnpm", "run", "check:seo"] }
```

El comando debe verificar un resultado observable, como la URL canónica y el contenido principal del HTML generado. Cuando GEO requiera información editorial o un formato de salida, inclúyelo como regla o comprobación según la evidencia disponible. Si hay una skill útil, regístrala antes de agregar su ID a `extras` o vincular su paquete. El ejemplo se activa al incorporarlo al catálogo y aplicar el perfil en un proyecto que implemente el script.

La verificación ejecuta los comandos del catálogo aplicado en una copia del árbol Git después de los controles base. Si los comandos difieren por repo, define los específicos en la suite `quality` de ese repo. Usa `pnpm install:app` en el checkout de rencode para probar una edición local desde T3 y vuelve a aplicar el perfil en el proyecto de prueba.

[Tipos](docs/catalogo/) · [Perfiles](docs/catalogo/perfiles.md) · [Paquetes](docs/catalogo/paquetes.md) · [Skills](docs/catalogo/skills.md)
