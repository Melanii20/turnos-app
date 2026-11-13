# ADR-0006 · Infraestructura AWS con Terraform y OIDC

- **Estado:** aceptado (documentado, no aplicado)
- **Fecha:** 2026-11-13

## Contexto

El objetivo es demostrar un deploy productivo, reproducible y seguro, sin generar costos
ni requerir credenciales permanentes en GitHub.

## Decisión

Definir la infraestructura con **Terraform** y desplegar con **GitHub Actions + OIDC**:

- VPC con subredes públicas y privadas, NAT para las privadas.
- RDS PostgreSQL privado, cifrado, con backups.
- ECR para imágenes y ECS Fargate para la app y la tarea de migraciones.
- ALB con healthcheck y autoescalado.
- Secrets Manager para credenciales y `AUTH_SECRET`.
- CloudWatch Logs y alarmas básicas.
- Rol IAM asumible por GitHub vía OIDC (sin access keys).

## Consecuencias

**Positivas**

- Infra versionada y revisable; `terraform plan` muestra el impacto.
- Sin secretos de AWS estáticos en GitHub.
- Separación app/infra y posibilidad de recrear el entorno.
- Migraciones como tarea one-off antes de actualizar el servicio.

**Negativas**

- Terraform agrega curva de aprendizaje y estado que administrar (S3 + DynamoDB).
- ECS + ALB + NAT + RDS tienen costo mensual aunque el tráfico sea bajo.
- No se validó contra una cuenta real en este repositorio (sin credenciales).

## Alternativas consideradas

- **Vercel + Neon:** mucho más simple y barato para este proyecto, pero el objetivo era
  demostrar AWS.
- **AWS CDK:** buena opción, pero Terraform es más común en equipos de plataforma.
- **App Runner:** menos control sobre red, migraciones y autoescalado.

## Referencias

- `infra/terraform/`
- `.github/workflows/deploy-aws.yml`
- `docs/DEPLOY-AWS.md`
