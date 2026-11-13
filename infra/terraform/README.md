# Infraestructura AWS (Terraform)

Infraestructura como código para correr **Aurea Studio** en AWS con un
presupuesto bajo. No se aplicó ninguna cuenta real: el código está validado
con `terraform validate` y pensado para `plan`/`apply` desde una cuenta propia.

## Qué crea

| Recurso           | Detalle                                                              |
| ----------------- | -------------------------------------------------------------------- |
| VPC               | 2 AZ, 2 subredes públicas + 2 privadas, 1 NAT Gateway                |
| ALB               | HTTP :80 (redirige a HTTPS si hay certificado) y HTTPS :443 opcional |
| ECS Fargate       | Servicio con 1–4 tasks, autoescalado por CPU y requests              |
| ECR               | Repositorio de imágenes con escaneo al push y retención de 15 tags   |
| RDS PostgreSQL 16 | `db.t4g.micro`, gp3, backups 7 días, cifrado, sin acceso público     |
| Secrets Manager   | `DATABASE_URL`, `AUTH_SECRET`, `CRON_SECRET` generados               |
| S3                | Bucket privado de assets con versionado y lifecycle                  |
| CloudWatch        | Logs, 4 alarmas, dashboard y budget mensual opcional                 |
| IAM               | Roles de ejecución/task y rol OIDC para GitHub Actions               |

El diagrama y el flujo de deploy están en [`docs/DEPLOY-AWS.md`](../../docs/DEPLOY-AWS.md).

## Requisitos

- Terraform >= 1.6 (validado con 1.17)
- AWS CLI v2 autenticado (`aws sts get-caller-identity`)
- Permisos para crear VPC, ECS, RDS, IAM, S3, ECR, CloudWatch y Budgets

## Uso

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars   # completar
terraform init
terraform fmt -check -recursive
terraform validate
terraform plan -out tfplan
terraform apply tfplan
```

Al terminar, `terraform output` devuelve la URL del ALB, el repositorio ECR,
el nombre del cluster/servicio y el ARN del rol de GitHub Actions.

### Estado remoto (recomendado antes del primer apply real)

El backend S3 está comentado en `versions.tf` para que `validate` funcione sin
cuenta. Para trabajo real, crear el bucket y la tabla de lock una vez:

```bash
aws s3api create-bucket --bucket aurea-turnos-tfstate --region us-east-1
aws s3api put-bucket-versioning --bucket aurea-turnos-tfstate \
  --versioning-configuration Status=Enabled
aws dynamodb create-table --table-name aurea-turnos-tflock \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST
```

Después descomentar el bloque `backend "s3"` en `versions.tf` y correr
`terraform init -migrate-state`.

### TLS y dominio

1. Pedir un certificado en ACM para `turnos.tudominio.com`.
2. Validarlo por DNS.
3. Pasar el ARN en `certificate_arn`.
4. Crear en Route 53 un alias `A` hacia `alb_dns_name` / `alb_zone_id`.

Sin `certificate_arn` el ALB escucha solo HTTP, útil para una demo.

### Imagen de la aplicación

Terraform no construye imágenes. El workflow de GitHub Actions publica en ECR
y actualiza el servicio; para hacerlo a mano:

```bash
aws ecr get-login-password --region us-east-1 \
  | docker login --username AWS --password-stdin <account>.dkr.ecr.us-east-1.amazonaws.com

docker build -t <ecr_repository_url>:latest .
docker push <ecr_repository_url>:latest
```

Luego `terraform apply -var="image_tag=latest"` o forzar un nuevo deployment
del servicio ECS.

### Migraciones

La task definition `migrate` usa la misma imagen y corre
`prisma migrate deploy`. El pipeline la ejecuta con `aws ecs run-task` antes de
actualizar el servicio. A mano:

```bash
aws ecs run-task \
  --cluster "$(terraform output -raw ecs_cluster_name)" \
  --task-definition "$(terraform output -raw ecs_migrate_task_definition)" \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[$(terraform output -json private_subnet_ids | jq -r 'join(",")')],securityGroups=[$(terraform output -raw app_security_group_id)],assignPublicIp=DISABLED}"
```

## Costos aproximados (us-east-1, on-demand)

| Recurso                            | USD/mes |
| ---------------------------------- | ------- |
| RDS `db.t4g.micro` + 20 GB gp3     | ~15     |
| ECS Fargate 1 task 0.5 vCPU / 1 GB | ~15     |
| NAT Gateway + datos                | ~35     |
| ALB                                | ~18     |
| ECR, S3, CloudWatch, Secrets       | ~3      |
| **Total**                          | **~85** |

El NAT Gateway es el costo fijo más alto. Para una demo de portfolio se puede
apagar el servicio ECS y la base, o destruir todo con `terraform destroy`.

## Destruir

```bash
# La base tiene deletion_protection = true y snapshot final.
terraform apply -var="db_deletion_protection=false"
terraform destroy
```

Si `github_repo` está vacío, no se crea el proveedor OIDC ni el rol de deploy.
