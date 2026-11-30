# Arquitectura de un proyecto nuevo

Aplica el principio de ODD de Gentle de resolver decisiones relevantes antes de implementar. Usa el contexto que ya dio el usuario y pregunta solo lo que falte. En el compositor presenta dos o tres opciones reales por decisión, con cuál recomiendas y por qué. Pide texto libre para el objetivo o cuando las opciones ocultarían una decisión.

## Orden de la entrevista

1. **Objetivo y primer flujo.** Aclara a quién sirve, cuál es la primera acción útil y qué resultado observable cuenta como éxito.
2. **Arquitectura y stack.** Recomienda la opción más sencilla que cumpla los requisitos y explica sus límites. Para un producto con una unidad de despliegue y datos compartidos, un monolito modular suele ser un buen comienzo. Para contenido principalmente estático, considera Astro. Añade Payload cuando haya una necesidad editorial. Considera separar servicios cuando exista un límite operativo o de datos concreto. Adapta la propuesta si el usuario ya eligió una plantilla.
3. **Datos, acceso y despliegue.** Resuelve qué se guarda, quién puede leer o escribir, dónde corre la primera versión y qué queda fuera. Una decisión válida puede ser una app pública sin cuentas o desarrollo local sin publicación, si encaja con el flujo.
4. **Evidencia.** Propón los [controles del stack](stacks.md) ya elegido. Reutiliza las comprobaciones de la plantilla y acuerda al menos un criterio del proyecto y cómo probarlo. Para restricciones durables, usa tipos, lint o una prueba. Para un recorrido, describe la entrada, acción y resultado esperado. Pospón la selección de skills hasta acordar estos controles.

Si una respuesta es vaga o contradice otro requisito, explica el efecto y vuelve a preguntar por esa decisión. Resume el diseño y ofrece **Confirmar**, **Revisar una decisión** o **Pausar**. Continúa solo cuando la arquitectura sea coherente y el usuario confirme. Usa `approved: true` únicamente tras esa confirmación. Elegir un perfil o paquete no sustituye la entrevista.

## Guardar la decisión

Prepara un borrador temporal como este, con los valores del proyecto. Usa `node <ruta-de-la-skill>/scripts/runner.mjs check-design <borrador.json>` antes de crear un proyecto nuevo. Crea o registra la carpeta desde T3 cuando el usuario lo haya pedido. Ejecuta `save-design <borrador.json>` desde su raíz Git y después continúa con [Configuración](setup.md). Para aplicar el perfil a un repo recién iniciado, guarda el diseño completo y confirmado en `rencode-project.json`.

```json
{
  "version": 1,
  "goal": "Ayudar a un equipo de soporte a registrar y encontrar solicitudes",
  "firstFlow": "Crear una solicitud y verla inmediatamente en la lista",
  "architecture": "Monolito modular Next.js con UI y casos de uso separados",
  "rationale": "Un equipo mantiene el servicio y ambos módulos comparten datos y despliegue",
  "stack": ["Next.js", "React", "PostgreSQL"],
  "data": "PostgreSQL guarda solicitudes y autores con migraciones versionadas",
  "access": "Solo personal autenticado puede leer o crear solicitudes",
  "deployment": "Docker Compose para la primera versión local y CI en GitHub Actions",
  "checks": [{"criterion": "La solicitud aparece en la lista del equipo", "method": "Prueba de integración que crea una solicitud y consulta el listado"}],
  "approved": true
}
```
