---
name: rencode
description: "Trigger: $rencode, Gentle en T3 Code. Configura proyectos, controles por stack, perfiles ODD, biblioteca de skills, CodeGraph y Judgment Day."
license: UNLICENSED
metadata:
  author: rencode
  version: "0.7.0"
---

# rencode

## Activación

Al invocar la skill sola, ofrece **Proyecto nuevo**, **Configurar este repo** y **Biblioteca y verificación** con el selector de la sesión si está disponible. Si el usuario ya eligió una acción, abre su referencia directamente y reutiliza sus respuestas.

## Reglas

- Mantén la interacción en el compositor de T3. Usa el script de la skill desde el checkout elegido.
- Selecciona el tipo de proyecto y revisa sus controles antes de elegir modelos, paquetes o skills. Define qué resultado observable debe pasar las comprobaciones.
- Para un proyecto nuevo, recomienda arquitectura, stack y controles. Espera un diseño coherente y confirmado antes de configurar el proyecto.

## Acciones

| Acción | Referencia |
| --- | --- |
| Abrir proyecto nuevo | [Entrevista previa](references/design.md) y después [Configuración](references/setup.md) |
| Configurar un repo | [Configuración](references/setup.md) |
| Editar, importar o exportar perfiles, paquetes y extras | [Biblioteca](references/library.md) |
| Editar tipos, perfiles, paquetes o skills del equipo en rencode | [Catálogo compartido](references/contributing.md) |
| Verificar o asignar roles | [Trabajo y verificación](references/workflow.md) |
| Preparar o consultar CodeGraph | [Configuración](references/setup.md) |
| Evaluar un cambio a pedido o de riesgo alto según el perfil | [Judgment Day](references/judgment.md) |

Devuelve el perfil elegido y los controles pendientes al configurar un proyecto. Al verificar, lee el informe del script y devuelve el árbol Git, los resultados y el enlace a la evidencia.
