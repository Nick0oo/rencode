<!-- Generado con pnpm catalog docs. Edita los archivos fuente del catálogo. -->

# Mantenimiento

Repos existentes con uno o varios stacks detectados por sus manifiestos.

## Restricciones de código

- Conserva las reglas del repo y su CI. Usa el gestor y el lockfile existentes.
- Reproduce la regresión con el caso más acotado y comprueba el comportamiento afectado después del cambio.
- Para migraciones de Postgres o Supabase, verifica el esquema desechable y las políticas de acceso afectadas.

## Verificación

El preset `maintenance` selecciona los [controles base](../../../skills/rencode/references/stacks.md) a partir del repo.

Este tipo usa los controles base y los que el repo declare en su suite `quality`.

## Perfiles y skills

- Perfiles del catálogo · `Mantenimiento`
- Paquetes de los perfiles · `mantenimiento`
- Paquetes heredados del tipo · —
- Skills opcionales resueltas · `diagnosing-bugs`, `handoff`

[Perfiles](../perfiles.md) · [Paquetes](../paquetes.md) · [Skills](../skills.md)
