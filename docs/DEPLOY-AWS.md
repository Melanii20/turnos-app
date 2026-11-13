# Deploy en AWS

Guía completa para llevar Aurea Studio a AWS con la infraestructura de
[`infra/terraform`](../infra/terraform). El código está validado con
`terraform validate`, pero **no se aplicó en una cuenta real**: seguí los pasos
en tu propia cuenta y revisá el `plan` antes de aceptar costos.

> Presupuesto de referencia: **~85 USD/mes** con 1 task Fargate, RDS
> `db.t4g.micro` y NAT Gateway. Se puede bajar apagando el servicio o
> destruyendo el stack cuando no se usa (ver [Costos](#costos) y
> [Destruir](#destruir)).

---

## 1. Arquitectura desplegada

```mermaid
flowchart TB
  User[Usuario] -->|HTTPS| ALB[Application Load Balancer<br/>subredes públicas]
  ALB -->|:3000| ECS[ECS Fargate<br/>1–4 tasks<br/>subredes privadas]
  ECS -->|5432| RDS[(RDS PostgreSQL 16<br/>privado, cifrado)]
  ECS -->|logs| CW[CloudWatch Logs<br/>+ alarmas + dashboard]
  ECS -->|assets| S3[(S3 privado)]
  ECS -->|env secrets| SM[Secrets Manager]
  ECS -->|egress| NAT[NAT Gateway]
  ECR[(ECR)] -->|imagen| ECS
  GHA[GitHub Actions<br/>OIDC] -->|push| ECR
  GHA -->|run-task migrate| ECS
  GHA -->|update-service| ECS
```

| Componente     | Recurso                  | Notas                                                 |
| -------------- | ------------------------ | ----------------------------------------------------- |
| Red            | VPC `10.40.0.0/16`, 2 AZ | 2 subredes públicas + 2 privadas                      |
| Entrada        | ALB                      | HTTP :80 y HTTPS :443 opcional                        |
| App            | ECS Fargate              | 0.5 vCPU / 1 GB, autoescalado 1–4                     |
| Datos          | RDS PostgreSQL 16        | `db.t4g.micro`, 20 GB gp3, backups 7 días             |
| Imágenes       | ECR `aurea-turnos`       | escaneo al push, retención 15 tags                    |
| Secretos       | Secrets Manager          | `aurea-turnos/{database-url,auth-secret,cron-secret}` |
| Assets         | S3                       | privado, versionado, lifecycle 30 días                |
| Observabilidad | CloudWatch               | logs, 4 alarmas, dashboard, budget opcional           |
| CI/CD          | IAM OIDC                 | sin access keys en GitHub                             |

### Por qué ECS Fargate y no Vercel

Next.js corre igual en Vercel, pero el objetivo del proyecto es demostrar
operación de infraestructura: red privada, base administrada, imágenes propias,
migraciones como tarea one-off y despliegues con rollback. Fargate evita
administrar instancias y el costo es acotado para una demo.

---

## 2. Prerrequisitos

- Cuenta de AWS con permisos de administrador (para el bootstrap).
- AWS CLI v2 configurada: `aws sts get-caller-identity`.
- Terraform >= 1.6 (probado con 1.17).
- Docker para construir la imagen.
- Un dominio (opcional, para HTTPS).

Variables de trabajo:

```bash
export AWS_REGION=us-east-1
export PROJECT=aurea-turnos
export ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
```

---

## 3. Bootstrap del estado remoto

El estado local sirve para probar, pero en equipo conviene S3 + DynamoDB.
El backend está comentado en [`versions.tf`](../infra/terraform/versions.tf)
para que `terraform validate` funcione sin credenciales.

```bash
aws s3api create-bucket \
  --bucket "$PROJECT-tfstate" \
  --region "$AWS_REGION"

aws s3api put-bucket-versioning \
  --bucket "$PROJECT-tfstate" \
  --versioning-configuration Status=Enabled

aws s3api put-bucket-encryption \
  --bucket "$PROJECT-tfstate" \
  --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'

aws dynamodb create-table \
  --table-name "$PROJECT-tflock" \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST
```

Descomentar el bloque `backend "s3"` y ejecutar `terraform init -migrate-state`.

---

## 4. Primer apply

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars
```

Completar como mínimo:

```hcl
aws_region   = "us-east-1"
environment  = "prod"
github_repo  = "tuusuario/turnos-app"   # habilita OIDC para CI/CD
# certificate_arn = "arn:aws:acm:..."   # opcional, ver §6
```

```bash
terraform init
terraform fmt -check -recursive
terraform validate
terraform plan -out tfplan
terraform apply tfplan
```

Salidas útiles:

```bash
terraform output app_url
terraform output ecr_repository_url
terraform output ecs_cluster_name
terraform output ecs_service_name
terraform output github_actions_role_arn
```

> El primer apply tarda ~15 minutos, sobre todo RDS. La app todavía no arranca
> porque la imagen `latest` no existe en ECR: es esperable que el servicio quede
> en `tasks failed` hasta el primer deploy.

---

## 5. Primer deploy de la imagen

### Opción A — pipeline (recomendado)

Seguir §7 y ejecutar el workflow `Deploy AWS` desde GitHub Actions.

### Opción B — manual

```bash
ECR=$(terraform output -raw ecr_repository_url)

aws ecr get-login-password --region "$AWS_REGION" \
  | docker login --username AWS --password-stdin "${ECR%/*}"

docker build -t "$ECR:latest" .
docker push "$ECR:latest"

# Migraciones (la task ya tiene DATABASE_URL desde Secrets Manager)
aws ecs run-task \
  --cluster "$(terraform output -raw ecs_cluster_name)" \
  --task-definition "$(terraform output -raw ecs_migrate_task_definition)" \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[$(terraform output -json private_subnet_ids | jq -r 'join(",")')],securityGroups=[$(terraform output -raw app_security_group_id)],assignPublicIp=DISABLED}"

# Forzar que ECS tome la imagen nueva
aws ecs update-service \
  --cluster "$(terraform output -raw ecs_cluster_name)" \
  --service "$(terraform output -raw ecs_service_name)" \
  --force-new-deployment

aws ecs wait services-stable \
  --cluster "$(terraform output -raw ecs_cluster_name)" \
  --services "$(terraform output -raw ecs_service_name)"

curl -fsS "$(terraform output -raw app_url)/api/health" | jq
```

Si el servicio no levanta, revisar `/ecs/aurea-turnos/app` en CloudWatch.

### Sembrar datos (solo demo)

La imagen no incluye `tsx` ni el seed. Para una demo se puede correr el seed
desde una máquina con acceso a la base o crear una task one-off con
`npx tsx prisma/seed.ts`. **No hacerlo en producción real.**

---

## 6. DNS y TLS

1. Pedir un certificado en **ACM** para `turnos.tudominio.com` en la misma
   región del ALB.
2. Validar por DNS y esperar el estado `ISSUED`.
3. Aplicar con `-var="certificate_arn=arn:aws:acm:..."`.
4. En Route 53, crear un registro **Alias A**:

| Campo       | Valor                                       |
| ----------- | ------------------------------------------- |
| Nombre      | `turnos.tudominio.com`                      |
| Tipo        | `A`                                         |
| Alias       | sí                                          |
| Destino     | `terraform output alb_dns_name`             |
| Hosted zone | la del ALB (`terraform output alb_zone_id`) |

El listener HTTP redirige a HTTPS con `301` cuando hay certificado.

---

## 7. CI/CD con GitHub Actions

Dos workflows:

| Workflow                                                | Disparador                      | Qué hace                                                      |
| ------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------- |
| [`ci.yml`](../.github/workflows/ci.yml)                 | push y PR                       | lint, typecheck, unit + integración, build, E2E, docker build |
| [`deploy-aws.yml`](../.github/workflows/deploy-aws.yml) | push a `main`, tag `v*`, manual | build + push a ECR, migraciones, update ECS, smoke test       |

### Configurar el repositorio

1. Aplicar Terraform con `github_repo = "owner/repo"`.
2. Copiar el ARN de salida a **Settings → Secrets and variables → Actions**:

| Tipo     | Nombre               | Valor                                      |
| -------- | -------------------- | ------------------------------------------ |
| Variable | `AWS_REGION`         | `us-east-1`                                |
| Variable | `AWS_ROLE_ARN`       | `terraform output github_actions_role_arn` |
| Variable | `ECR_REPOSITORY`     | `aurea-turnos`                             |
| Variable | `ECS_CLUSTER`        | `aurea-turnos`                             |
| Variable | `ECS_SERVICE`        | `aurea-turnos-app`                         |
| Variable | `ECS_MIGRATE_TASK`   | `aurea-turnos-migrate`                     |
| Variable | `APP_URL`            | `https://turnos.tudominio.com`             |
| Variable | `AWS_SUBNETS`        | subredes privadas separadas por coma       |
| Variable | `AWS_SECURITY_GROUP` | SG de las tasks                            |

El workflow asume el rol con `aws-actions/configure-aws-credentials` y
`permissions: id-token: write`; no hay access keys guardadas.

### Por qué OIDC

Credenciales estáticas en GitHub son un riesgo permanente. OIDC emite un token
de corta duración y el rol solo lo acepta desde `repo:owner/repo:ref:refs/heads/main`
o tags. Ver [`iam.tf`](../infra/terraform/iam.tf).

---

## 8. Secretos y configuración

| Secreto        | Origen                                  | Rotación               |
| -------------- | --------------------------------------- | ---------------------- |
| `DATABASE_URL` | Terraform (`random_password`)           | manual, ver RUNBOOK §8 |
| `AUTH_SECRET`  | Terraform (`random_password`, 48 chars) | invalida sesiones      |
| `CRON_SECRET`  | Terraform (`random_password`)           | actualizar scheduler   |

Variables no sensibles (task definition): `BUSINESS_TIMEZONE`,
`BOOKING_*`, `EMAIL_FROM`, `LOG_LEVEL`, `NEXT_PUBLIC_BUSINESS_NAME`.

Opcionales que se agregan a mano si se usan:

- `RESEND_API_KEY` — sin ella las notificaciones quedan en la tabla outbox.
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` — rate limiting
  compartido entre tasks.

Para agregar un secreto nuevo: crear el recurso en `secrets.tf`, sumar el ARN a
`local.app_secrets` en `ecs.tf` y al policy de `iam.tf`.

---

## 9. Migraciones en producción

- Corren como task ECS one-off (`prisma migrate deploy`) **antes** del deploy.
- Son forward-only: no hay rollback automático.
- Para cambios destructivos usar expand/contract (ver
  [`RUNBOOK.md`](RUNBOOK.md#4-migraciones)).
- Si la task falla, el pipeline corta y el servicio no se actualiza.

---

## 10. Observabilidad

| Señal               | Dónde                                          |
| ------------------- | ---------------------------------------------- |
| Logs de app         | `/ecs/aurea-turnos/app`                        |
| Logs de migraciones | `/ecs/aurea-turnos/migrate`                    |
| Dashboard           | CloudWatch → `aurea-turnos`                    |
| Alarmas             | unhealthy hosts, 5xx, latencia p95, CPU de RDS |
| Healthcheck         | `GET /api/health` (usado por ALB y ECS)        |

Las alarmas no tienen acciones SNS por defecto. Si se configura
`alarm_email`, se crea un budget mensual con alertas al 80 % (pronosticado) y
100 % (real).

### Consultas útiles

```sql
fields @timestamp, level, message
| filter level = "error"
| sort @timestamp desc
| limit 50
```

---

## 11. Costos

Estimación on-demand en `us-east-1` (noviembre 2026, puede variar):

| Recurso                              | USD/mes |
| ------------------------------------ | ------- |
| RDS `db.t4g.micro` + 20 GB gp3       | ~15     |
| ECS Fargate 0.5 vCPU / 1 GB, 1 task  | ~15     |
| NAT Gateway (horas + datos)          | ~35     |
| ALB (horas + LCU)                    | ~18     |
| ECR, S3, CloudWatch, Secrets Manager | ~3      |
| **Total**                            | **~85** |

Formas de reducir el costo de una demo:

- `terraform destroy` cuando no se muestra.
- Bajar `app_desired_count` a 0 (la app no responde, pero el ALB sigue).
- Detener RDS (`aws rds stop-db-instance`) hasta 7 días.
- Reemplazar NAT Gateway por VPC endpoints es más caro para este tamaño.

---

## 12. Destruir

```bash
cd infra/terraform

# RDS tiene deletion_protection = true y snapshot final.
terraform apply -var="db_deletion_protection=false"
terraform destroy
```

Orden recomendado si algo queda trabado:

1. Vaciar el bucket de assets (`aws s3 rm s3://... --recursive`), porque
   versionado impide borrar un bucket no vacío.
2. Confirmar que ECR no tenga imágenes (o dejar que Terraform lo fuerce).
3. Revisar el snapshot final de RDS y borrarlo si no se necesita.

---

## 13. Troubleshooting

| Síntoma                                               | Causa probable                        | Acción                                         |
| ----------------------------------------------------- | ------------------------------------- | ---------------------------------------------- |
| Tasks en `STOPPED` con `CannotPullContainerError`     | imagen inexistente o rol sin permisos | publicar la imagen; revisar `task_execution`   |
| `ResourceInitializationError: unable to pull secrets` | secreto o policy mal                  | revisar `task_execution_secrets`               |
| Healthcheck unhealthy                                 | app no conecta a RDS                  | revisar `DATABASE_URL`, SG y `sslmode=require` |
| `P1001` en logs                                       | RDS inaccesible                       | SG de DB, subredes, estado de RDS              |
| 502 del ALB                                           | target sin respuesta en `:3000`       | logs de la task; puerto y `HOSTNAME=0.0.0.0`   |
| Migración falla por SSL                               | RDS fuerza SSL                        | la URL ya incluye `sslmode=require`            |
| `terraform apply` falla en el budget                  | cuenta sin Budgets                    | dejar `alarm_email` vacío                      |

---

## 14. Checklist de salida a producción

- [ ] `terraform plan` revisado y sin destrucciones inesperadas.
- [ ] `github_repo` configurado y rol OIDC verificado desde Actions.
- [ ] Certificado ACM emitido y DNS apuntando al ALB.
- [ ] `AUTH_SECRET` propio (no el de desarrollo).
- [ ] Migraciones aplicadas por la task, no a mano.
- [ ] `/api/health` en 200 desde Internet.
- [ ] Login, reserva y cancelación probados en el entorno real.
- [ ] Alarmas y dashboard revisados.
- [ ] Backup manual creado antes del primer día productivo.
- [ ] Runbook y contactos actualizados.
