# Configuración de rencode

Ejecuta el script que viene con la skill desde la carpeta registrada del proyecto. Usa el checkout del hilo para `verify` y `graph`. Antes de crear un proyecto nuevo o inicializar una carpeta vacía, completa la [entrevista de arquitectura](design.md). Tras confirmarla, usa la herramienta de T3 para crear el proyecto cuando el usuario lo haya pedido y toma la raíz de su respuesta.

```text
node <ruta-de-la-skill>/scripts/runner.mjs inspect --compact
node <ruta-de-la-skill>/scripts/runner.mjs quality-plan [tipo]
node <ruta-de-la-skill>/scripts/runner.mjs plan <perfil-temporal.json>
node <ruta-de-la-skill>/scripts/runner.mjs apply <perfil-temporal.json>
```

1. Usa `inspect --compact` para detectar el perfil guardado y ver las plantillas. Predetermina el tipo por el stack acordado o el perfil vigente. Usa las opciones del selector para resolver ambigüedades. Los tipos son `next`, `astro`, `payload`, `fastapi`, `go`, `rust`, `devops` y `maintenance`.
2. Ejecuta `quality-plan` con ese tipo antes de pedir modelos o skills. Presenta sus reglas, los controles ejecutables y los pendientes. `maintenance` detecta stacks por sus manifiestos y el diseño guardado. Si el repo tiene una suite `quality`, úsala como base. Los comandos adicionales del tipo se guardan en el perfil del repo y se ejecutan después. Para opciones por stack, consulta [Stacks y controles](stacks.md).
3. Elige los modelos, paquetes y CodeGraph. Incluye los paquetes y extras heredados del tipo al mostrar la selección. Guarda el borrador temporal fuera del repo y usa `plan` para revisar el resultado. Aplica la selección aceptada. Para guardarla como perfil reutilizable, sigue [Biblioteca](library.md).

Confirma los comandos con los scripts, la configuración y CI. Ante un hueco, indica qué evidencia falta y acuerda cómo cubrirla cuando forme parte del encargo. Presenta los controles del proyecto nuevo como trabajo pendiente hasta que el repo pueda ejecutarlos.

## Selección en el compositor

Ofrece reutilizar el perfil vigente o una plantilla, o crear uno. Recomienda un perfil y explica qué cubre según las decisiones ya confirmadas. Distingue el modelo del orquestador de los demás roles. Para GPT-6.2-Sol, usa `xhigh`. Para los demás, ofrece `medium` o `high` entre las opciones de razonamiento reales del proveedor. Si un modelo guardado está deshabilitado o no ofrece un nivel requerido, pide otra ruta. Delega los roles entre proveedores mediante `delegate_task` de T3 cuando el usuario autorice la delegación. Pasa `providerInstanceId`, `model` y `options` de la ruta.

La skill prepara el archivo del proyecto y las instrucciones que siguen los agentes. Para cambiar un hilo existente, `t3_thread_configure.modelSelection` usa `{instanceId, model, options}` con el `provider` del perfil como `instanceId`. En la app instalada, el valor efectivo para **nuevos** hilos se elige en los ajustes del proyecto. Una vez guardado el perfil, lee la selección activa para comprobar si el cambio quedó aplicado.

Si el usuario pidió crear un hilo, usa `t3_thread_launch` con la selección exacta y devuelve su enlace. Conserva el modelo actual si solo pidió guardar un perfil. Si el perfil habilita CodeGraph y falta el índice del checkout, usa el modo `graph`. Para consultar el índice usa el MCP cuando esté disponible o CodeGraph desde ese checkout.

## Formato del perfil

```json
{
  "version": 1,
  "name": "frontend",
  "roles": {
    "orchestrator": {
      "provider": "codex",
      "driver": "codex",
      "model": "gpt-6.2-sol",
      "options": [{ "id": "reasoningEffort", "value": "xhigh" }]
    },
    "review": {
      "provider": "antigravity",
      "driver": "antigravity",
      "model": "gemini-4-carbon"
    }
  },
  "skillPacks": ["front"],
  "extras": [],
  "qualityPreset": "next",
  "codegraph": true
}
```

`orchestrator` es obligatorio. Puedes agregar `research`, `implementation`, `review`, `test`, `design`, `frontend`, `backend`, `devops`, `judgeA` y `judgeB`. En `delegate_task`, frontend, backend y DevOps usan `role: implementation`. Los jueces usan `role: review`. Cada rol acepta `options` y `fallbackModel` opcionales. Usa un respaldo solo si T3 confirma que el primer modelo no inició el trabajo. `skillPacks` referencia paquetes de la biblioteca personal y `extras` permite sumar skills. Usa `qualityPreset` para guardar el tipo de un perfil personalizado. El perfil nuevo se guarda en `rencode.json`. Los repos con `t3gentle.json` y las bibliotecas existentes en `~/.t3gentle` se pueden seguir usando.

Las skills base se instalan con Gentle AI en los destinos compatibles. CodeGraph registra su MCP local en Codex, OpenCode, Claude y Cursor. Antigravity puede consultar el índice con la herramienta de terminal del agente. Después de aplicar cambios, indica si el usuario debe reiniciar la sesión del agente para refrescar el selector de skills y MCP.
