<!-- Generado con pnpm catalog docs. Edita los archivos fuente del catálogo. -->

# Go

Servicios, herramientas y módulos escritos en Go.

## Restricciones de código

- Propaga context.Context y los errores. Conserva la causa de los errores que alcance a otro paquete.
- Aísla los efectos de red, datos y reloj cuando el contrato necesite pruebas controladas.
- Ejecuta go vet y go test. Añade casos de cancelación o concurrencia cuando cambien esos contratos.

## Verificación

El preset `go` selecciona los [controles base](../../../skills/rencode/references/stacks.md) a partir del repo.

Este tipo usa los controles base y los que el repo declare en su suite `quality`.

## Perfiles y skills

- Perfiles del catálogo · `Go`
- Paquetes de los perfiles · `go`
- Paquetes heredados del tipo · —
- Skills opcionales resueltas · —

[Perfiles](../perfiles.md) · [Paquetes](../paquetes.md) · [Skills](../skills.md)
