# Planificación de hilos paralelos

Usa este flujo cuando el usuario pida separar trabajo en paralelo. Un encargo acotado se queda en un hilo. Para trabajo sustancial, agrupa por entregables verificables y comparte el documento ODD por referencia. El primer hilo planifica y coordina la integración.

1. Define una unidad por resultado que pueda comprobarse por separado. Asigna rol, objetivo, evidencia, rutas de escritura y dependencias. Usa `plan-work <borrador.json>` para calcular tandas. El runtime rechaza dependencias inválidas, detecta ciclos y separa unidades que escriben rutas superpuestas. La concurrencia predeterminada es de dos unidades.
2. Muestra las tandas, dependencias y modelos. Usa `save-work-plan <borrador.json>` para guardar el plan acordado en Git local y `read-work-plan <nombre>` para recuperarlo. Pide resultados breves por unidad y referencias a evidencia.
3. Cuando el usuario pida explícitamente abrir hilos nuevos, usa `prepare-thread <plan> <unidad>` y después `t3_thread_launch` con el proyecto correspondiente. El script selecciona el modelo guardado y propone un worktree desde el HEAD actual para los escritores. Comprueba que el base incluye el perfil y los insumos; los cambios sin commit quedan fuera de un worktree nuevo. Devuelve los enlaces de T3.
4. Integra los resultados de una tanda y verifica sus prerrequisitos antes de preparar la siguiente. Un hilo de trabajo tramita sus propias delegaciones cuando estén autorizadas y una unidad las necesite. Para delegar un encargo hijo, usa [Runtime y delegación](runtime.md).

```json
{
  "name": "catalogo",
  "maxParallel": 2,
  "tasks": [
    { "id": "ui", "title": "Catálogo web", "role": "frontend", "objective": "Implementar la lista", "evidence": "Build y prueba del recorrido", "writes": ["web/src"], "dependsOn": [] },
    { "id": "api", "title": "API de catálogo", "role": "backend", "objective": "Exponer la lista con el contrato acordado", "evidence": "Prueba del contrato", "writes": ["api"], "dependsOn": [] }
  ]
}
```

T3 conserva el estado de los hilos y los enlaces. El plan local conserva el reparto y sus dependencias. Las tandas indican cuándo el trabajo es independiente.
