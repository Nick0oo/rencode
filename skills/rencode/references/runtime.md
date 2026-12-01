# Runtime y delegación

Usa las rutas guardadas en `rencode.json`. El runtime de T3 decide qué primitivas nativas están disponibles. Gentle AI aporta su configuración instalada y el registro de skills. El script de rencode prepara los parámetros y verifica qué debe llegar al hijo.

1. Deja en el hilo actual el trabajo pequeño y entendido. Para un encargo delegado, elige `research` para ODD Explorer, `implementation` o una especialidad para ODD Worker, y `test` para ODD Verify. Usa `review` para un hallazgo independiente y [Judgment Day](judgment.md) para el juicio que corresponda. Las filas de `onboard` describen la función y el modelo de cada rol. Los roles sin asignación se resuelven en el hilo actual o mediante una selección explícita.
2. Usa `runtime-skills` para consultar una vez por sesión el registro de Gentle AI. Selecciona las pocas skills que cubren el stack y la acción. Para un encargo sobre otro entorno, prepara el conjunto en ese entorno. En el mismo host el runtime devuelve rutas relativas del proyecto y rutas absolutas del usuario. Usa el documento ODD existente por referencia cuando haya una unidad de trabajo sustancial.
3. Guarda el encargo en un JSON temporal y ejecuta `prepare-delegate <encargo.json> [catálogo-t3.json]` en el checkout. El catálogo opcional es el resultado estructurado de `orchestrator_capabilities`. El resultado incluye `role`, `target`, `task`, `isolation` y `mode`. La preparación solo lee datos. Para una skill del proyecto en otro worktree, confirma que forma parte del commit base.
4. Despacha con la herramienta amparada por las reglas de T3. Para `delegate_task` usa los valores preparados y `target.options`. Para un hijo nativo aplica el modelo y las opciones equivalentes cuando la herramienta los soporte y las reglas lo permitan. Usa la instrucción breve de `task` y deja que el hijo lea las skills por ruta. Si T3 rechaza el modelo, reporta el error y conserva la selección hasta que el usuario decida.
5. Recoge la evidencia y `skill_resolution`. Si el hijo informa que un archivo faltó, revisa el registro y la disponibilidad en su checkout. Usa la evidencia del candidato cuando el trabajo cambie archivos. Para un hijo activo sigue el `next` de T3.

```json
{
  "role": "frontend",
  "objective": "Corrige el estado vacío de la lista de productos.",
  "paths": ["src/features/products"],
  "skills": ["shadcn"],
  "evidence": "Prueba del estado vacío y resultado de la verificación.",
  "isolation": "shared",
  "mode": "wait"
}
```

El script usa `gentle-ai skill-registry list --json` en el host. Cuando esa interfaz falta puede leer el registro `.atl` de Gentle. La selección de archivos y la ejecución de T3 se hacen cuando el trabajo las necesita. Conserva las reglas de ODD instaladas y el contrato nativo de RDD del proveedor.
