# Editar el catálogo compartido

Usa este flujo cuando el usuario diga **«Edita el tipo Astro del equipo»**, **«Agrega un perfil compartido»** o pida actualizar un paquete o skill del equipo. Trabaja en un checkout del repo de rencode. Para cambios privados usa [Biblioteca](library.md).

1. Lee la entrada con `pnpm catalog show <tipo|perfil|paquete|skill> <nombre>`. Usa `skills/rencode/assets/project-types.json` para los tipos y `skills/rencode/assets/starter.json` para el resto del catálogo.
2. Conserva los datos existentes y prepara la entrada JSON completa con lo que cambió. Para un tipo, documenta qué regla debe seguir el agente, qué controles la pueden demostrar y qué skill aporta una técnica concreta. Registra primero la skill o paquete, si hace falta.
3. Usa `pnpm catalog set <tipo|perfil|paquete|skill> <borrador.json>`. El comando valida las referencias y regenera la documentación Markdown. Ejecuta `pnpm catalog check` y `pnpm test`. Muestra el cambio y la comprobación. Si el usuario quiere publicarlo, sigue el flujo del repositorio.

Los tipos corresponden a los presets de verificación. Un `tipo` admite `name`, `title`, `summary`, `rules`, `skillPacks`, `extras` y `checks`. `skillPacks` y `extras` se suman al perfil cuando se aplica. Las comprobaciones `checks` usan `{name, command, directory?}`. Escribe el comando como lista de argumentos y confirma que el repo de destino pueda ejecutarlo. En el ejemplo de SEO y GEO para Astro, un control podría ejecutar `pnpm run check:seo` si el equipo ya implementó ese script para el tipo de proyecto.

Una instalación nueva importa el catálogo publicado. Al actualizar, las entradas de ejemplo se sincronizan cuando conservan el valor de la versión anterior. Las ediciones personales se conservan. En un proyecto ya configurado, vuelve a elegir y aplicar el perfil para guardar las reglas y comprobaciones actualizadas en `rencode.json`.
