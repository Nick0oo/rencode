# Trabajo y verificación en rencode

Selecciona las comprobaciones que expresan el comportamiento esperado. Para una feature, registra el objetivo, las reglas, cómo llegar al flujo y qué evidencia demuestra cada criterio. Cuando una restricción de arquitectura se repite, exprésala con una prueba, regla de imports o tipos del stack. Conserva las decisiones de dominio durables en el repo.

## Calidad antes de elegir skills

1. Consulta `quality-plan` con el tipo elegido. Confirma los controles con el código, su configuración y su CI. Pide aclaración si dos reglas reales se contradicen. Registra los controles aplicables en una suite del repo cuando el usuario esté configurando su verificación. Marca qué controles faltan.
2. Para los recorridos importantes acuerda la entrada, la acción y el resultado observable. Reproduce un bug antes de editar cuando puedas expresarlo con una comprobación acotada. Haz que las restricciones durables se comprueben en tests, tipos o lint antes de agregar prosa repetida a las instrucciones.
3. Antes de una entrega, contrasta cada criterio aplicable con evidencia del candidato actual. Reporta fallos, ausencias y resultados manuales por separado. Reejecuta las comprobaciones afectadas después de corregir. Pasa a revisión solo con una descripción precisa de la evidencia disponible y las limitaciones.
4. Activa las skills y los roles especializados que hagan falta para ese trabajo. Usa el diff, rutas y evidencia como contexto inicial. La salida de un LLM complementa la comprobación ejecutable.

## Roles para delegaciones autorizadas

Pasa al rol el objetivo, rutas relevantes, criterios y el formato del resultado. Usa solo las skills que cubren el encargo. Un trabajo pequeño con comprobación directa normalmente cabe en el hilo principal. Cuando corresponda transferirlo, da al siguiente agente un resumen con alcance, decisiones y evidencia de pruebas.

| Rol de perfil | Encargo y evidencia |
| --- | --- |
| `research` | Localiza módulos, dependencias y restricciones. Devuelve rutas concretas y dudas abiertas. |
| `frontend` | Implementa el flujo y verifica estados, accesibilidad y tamaños relevantes. Devuelve el resultado de la prueba o evidencia del recorrido. |
| `backend` | Implementa contrato, reglas de dominio y persistencia. Devuelve casos de prueba y diagnóstico de migraciones si corresponden. |
| `devops` | Prepara CI, empaquetado o configuración de infraestructura. Devuelve validación o plan, más la forma de revertir cuando aplique. Una publicación efectiva requiere el destino y el alcance autorizados. |
| `test` | Ejecuta comprobaciones sobre el candidato y devuelve evidencia reproducible de sus criterios. |
| `review` | Revisa cambios con referencias concretas y explica impacto y severidad. |
| `judgeA`, `judgeB` | Sigue [Judgment Day](judgment.md) para revisar de forma independiente el mismo árbol. |

## Comprobaciones ejecutables

Desde el checkout, ejecuta `node <ruta-de-la-skill>/scripts/runner.mjs verify --quality` para comprobar el preset o la suite `quality` del repo. Para un encargo con una suite explícita, usa `verify --suite <nombre>`. Para una prueba concreta, usa `verify -- <programa> <argumentos>`. Antes de una entrega, añade las verificaciones específicas del cambio que queden fuera de la suite. Lee el informe y reporta qué pasó, qué falló y qué quedó sin verificar. La revisión RDD sigue el contrato del proveedor cuando está configurado.

Versiona las suites en `rencode-checks.json`. Define comandos como vectores de argumentos. Se ejecutan en orden en una copia temporal del árbol candidato. El primer paso puede preparar dependencias para los demás. Usa `directory` para indicar una carpeta relativa como `backend`. `verify --quality` ejecuta después los controles del tipo guardados en el perfil del candidato. Los resultados quedan registrados incluso si otra comprobación falla.

```json
{
  "version": 1,
  "suites": {
    "base": [
      { "name": "Instalar dependencias", "command": ["pnpm", "install", "--frozen-lockfile", "--ignore-scripts"] },
      { "name": "Pruebas", "command": ["pnpm", "test"] }
    ]
  }
}
```

Para revisar UI, elige un recorrido de prueba que compruebe el estado observable. Usa capturas para evidencia visual cuando corresponda y reserva las historias largas, logs completos o screenshots para los casos donde de verdad cambien la decisión.
