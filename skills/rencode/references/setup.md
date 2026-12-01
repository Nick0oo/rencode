# Configuración de rencode

Usa el script de la skill desde la raíz Git del proyecto en T3. Para un proyecto nuevo, completa primero la [entrevista de arquitectura](design.md). Si el usuario pidió crear un proyecto, regístralo en T3 y usa la raíz devuelta.

## Onboarding en el compositor

1. Ejecuta `onboard` e `inspect --compact`. Ofrece **Ya tengo Gentle** (`gentleMode: reuse`) y **Instalar Gentle para el proyecto** (`gentleMode: install`). Propón según la evidencia de `onboard`. Informa qué proveedores figuran en el estado de Gentle y dónde se encontró guía cargable.
2. Usa el tipo del perfil vigente o del stack acordado y ejecuta `quality-plan <tipo>`. Muestra las reglas y verificaciones antes de elegir modelos y skills. Si el repo tiene una suite `quality`, úsala como base y añade los controles del tipo.
3. Ofrece **Perfil del repo**, **Perfil guardado**, **Cargar un JSON** o **Crear perfil**. Usa `read-profile <nombre>` para los guardados. `onboard <archivo.json>` carga un perfil de la forma indicada abajo para previsualizarlo. Para un archivo de biblioteca, usa el flujo de [importación](library.md) y después elige el perfil.
4. Muestra una fila para cada rol que el runtime recomienda o el perfil activa. Incluye función, proveedor, modelo y esfuerzo, además de los roles sin modelo. Ofrece **Usar las asignaciones** y **Cambiar un rol**. Para cada cambio deja seleccionar el rol y las opciones disponibles en T3. Para Sol 6.2 usa `xhigh`. Para los demás elige `medium` o `high` cuando el modelo anuncie un nivel de razonamiento. Valida instancias, opciones y capacidad de delegar con el catálogo actual de T3.
5. Ofrece los paquetes y las skills disponibles, además de **Cargar un directorio de skills**. Usa `list-local-skills <carpeta>` para una carpeta que contiene `SKILL.md` o una biblioteca de subcarpetas. Muestra nombre y descripción y deja seleccionar solo los IDs deseados. Guarda esos IDs en `localSkills` y la ruta en `skillsFrom` del borrador. Las skills seleccionadas con sus recursos se copian a `.agents/skills/`, o se reutilizan si su contenido coincide. Advierte antes de aplicar que esa copia puede versionarse con el proyecto.
6. Usa `plan <borrador.json>` y muestra la tabla de roles, el modo de Gentle y sus cambios, las skills que se cargarán, y CodeGraph. Trabaja con un borrador temporal fuera del repo. Puedes adjuntar el resultado estructurado de `orchestrator_capabilities` como `t3Capabilities` en el borrador. El runtime marca asignaciones sin confirmar y bloquea `apply` si ese catálogo rechaza una asignación. Aplica tras la aceptación. Usa `--save-template` cuando se solicite guardar también el perfil en la biblioteca.

Al elegir **Ya tengo Gentle**, `apply` conserva la instalación y sus archivos de configuración. Puedes añadir las skills del catálogo o del directorio que el usuario seleccione. La ruta privada del directorio se guarda en Git local y los identificadores se guardan en `rencode.json`. Para reconfigurar, ofrece la ruta guardada cuando aún esté accesible. Para editar modelos reutiliza los demás valores guardados.

## Aplicar el modelo en T3

Aclara si la selección del orquestador se debe aplicar al **hilo actual**, a **nuevos hilos del proyecto** o a ambos. Para el hilo actual usa `t3_thread_configure.modelSelection`. Para nuevos hilos usa `t3_project_update.defaultModelSelection` sobre el proyecto que corresponde al checkout. Pasa `{instanceId, model, options}` con `provider` como `instanceId`. Usa solo los campos necesarios y lee la configuración resultante. Si el usuario solo pidió guardar el perfil, conserva las selecciones activas.

En un encargo que explícitamente pide crear un hilo, usa `t3_thread_launch` con el modelo acordado y devuelve el enlace. Para CodeGraph, usa `graph` desde el checkout que lo necesita. Reinicia la sesión del agente si el selector debe redescubrir skills o MCP tras el cambio.

## Perfil en disco

```json
{
  "version": 1,
  "name": "frontend",
  "qualityPreset": "next",
  "gentleMode": "reuse",
  "roles": {
    "orchestrator": {
      "provider": "codex",
      "driver": "codex",
      "model": "gpt-6.2-sol",
      "options": [{ "id": "reasoningEffort", "value": "xhigh" }]
    },
    "frontend": {
      "provider": "codex",
      "driver": "codex",
      "model": "gpt-6.1-terra",
      "options": [{ "id": "reasoningEffort", "value": "medium" }]
    }
  },
  "skillPacks": ["next"],
  "extras": [],
  "localSkills": [],
  "codegraph": true
}
```

`orchestrator` es obligatorio. Los otros roles se guardan según la elección del usuario. `skillsFrom` y `t3Capabilities` son datos del borrador. Se siguen leyendo los perfiles previos, los archivos `t3gentle.json` y las bibliotecas en `~/.t3gentle`.

[Controles por stack](stacks.md) · [Delegación](runtime.md) · [Biblioteca](library.md)
