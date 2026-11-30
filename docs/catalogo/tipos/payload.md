<!-- Generado con pnpm catalog docs. Edita los archivos fuente del catálogo. -->

# Payload CMS

Editorial y gestión de contenido estructurado con Payload.

## Restricciones de código

- Comprueba controles de acceso a nivel de colección y campo. Prueba la lectura y escritura con los roles afectados.
- Mantén efectos de hooks acotados y evita recursión al actualizar documentos dentro de un hook.
- Regenera tipos al cambiar el esquema y prueba migraciones sobre una base desechable.

## Verificación

El preset `payload` selecciona los [controles base](../../../skills/rencode/references/stacks.md) a partir del repo.

Este tipo usa los controles base y los que el repo declare en su suite `quality`.

## Perfiles y skills

- Perfiles del catálogo · `Payload`
- Paquetes de los perfiles · `payload`, `postgres`
- Paquetes heredados del tipo · —
- Skills opcionales resueltas · `payload`, `supabase-postgres-best-practices`

[Perfiles](../perfiles.md) · [Paquetes](../paquetes.md) · [Skills](../skills.md)
