# Biblioteca de rencode

Desde el compositor, el usuario puede pedir acciones como **«Lista mis perfiles y paquetes»**, **«Crea el paquete Front con Impeccable y shadcn»**, **«Crea el paquete Back con las skills base»**, **«Agrega al catálogo la skill X del repo dueño/repo»** o **«Crea un perfil Fullstack con los paquetes Front y Back»**.

Llama al script con `inspect --compact` para listar perfiles, paquetes e IDs de skills. Usa `read-profile <nombre>` para leer los modelos del perfil seleccionado y `inspect` cuando necesites todas las fuentes. Muestra las opciones con preguntas de T3 cuando estén disponibles. En chat se pueden elegir varios extras nombrándolos juntos. Pide los datos que falten. Para un perfil, valida proveedores, modelos y opciones contra `orchestrator_capabilities`.

Escribe un borrador JSON temporal y ejecuta el modo correspondiente. Estos modos guardan la biblioteca personal, incluso fuera de un repositorio.

| Modo del script | Datos del borrador |
| --- | --- |
| `save-pack` | `{"name":"Front","extras":["impeccable","shadcn"]}` |
| `save-skill` | `{"name":"api-tests","source":"dueño/repo","skill":"api-tests"}` con un repo GitHub y el ID de la skill publicada |
| `save-profile` | El objeto de [Configuración](setup.md), con `skillPacks` opcional |

Ejemplo interno `node <ruta-de-la-skill>/scripts/runner.mjs save-pack <borrador.json>`. Usa `--replace` solo si el usuario está editando esa entrada. Un paquete con `extras: []` usa exclusivamente la base de Gentle. Al aplicar un perfil, el motor reúne los extras sueltos y los de sus paquetes. Si el usuario pide guardar y aplicar, ejecuta los dos pasos y reporta cada resultado.

Si el usuario pide que el cambio forme parte de la instalación del equipo, sigue [Catálogo compartido](contributing.md).

## Replicar una biblioteca

Usa `export-library <destino.json>` para guardar los perfiles, paquetes y extras personalizados. `plan-library <archivo.json>` enumera cambios antes de tocar la biblioteca. Usa `import-library <archivo.json>` para aplicarlos. La [base inicial](../assets/starter.json) es un archivo de ese formato. Las entradas idénticas se reutilizan. Usa `--replace` para resolver diferencias autorizadas por el usuario. Registrar una skill solo guarda su fuente e ID. La instalación en un checkout ocurre al aplicar el perfil. Al importar perfiles de otro host, confirma las instancias y modelos de T3 antes de usarlos.

## Ampliar el ecosistema desde T3

Cuando el usuario diga **«Amplía mi ecosistema con <herramienta>»**, identifica el stack, la tarea recurrente y qué control ejecutable aporta. Usa `find-skills` y consulta la fuente original. Si usas AITMPL, toma solo skills portables o adapta el encargo del agente al rol de T3. Trata los hooks, permisos y comandos específicos de Claude como integraciones separadas. Propón la skill mínima que cubra el caso, muestra fuente e ID, y guarda la selección en su paquete. Fija una revisión cuando el repositorio lo permita. Mantén cualquier playbook adicional bajo demanda.
