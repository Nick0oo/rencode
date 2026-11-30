<!-- Generado con pnpm catalog docs. Edita los archivos fuente del catálogo. -->

# DevOps, GitHub Actions y Docker

CI, infraestructura, contenedores y preparación de despliegues.

## Restricciones de código

- Valida workflows, Dockerfiles y configuración de Compose antes de publicar.
- Mantén secretos en el proveedor de despliegue y declara los permisos mínimos del workflow.
- Documenta variables requeridas, entorno de destino y reversión. Usa el validador de AWS, Cloudflare o Vercel cuando corresponda al repo.

## Verificación

El preset `devops` selecciona los [controles base](../../../skills/rencode/references/stacks.md) a partir del repo.

Este tipo usa los controles base y los que el repo declare en su suite `quality`.

## Perfiles y skills

- Perfiles del catálogo · `DevOps`
- Paquetes de los perfiles · `devops`
- Paquetes heredados del tipo · —
- Skills opcionales resueltas · `github-actions-creator`, `docker-expert`

[Perfiles](../perfiles.md) · [Paquetes](../paquetes.md) · [Skills](../skills.md)
