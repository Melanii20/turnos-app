output "app_url" {
  description = "URL pública de la aplicación"
  value       = var.certificate_arn == "" ? "http://${aws_lb.this.dns_name}" : "https://${aws_lb.this.dns_name}"
}

output "alb_dns_name" {
  description = "DNS del ALB (para apuntar un CNAME o alias de Route 53)"
  value       = aws_lb.this.dns_name
}

output "alb_zone_id" {
  description = "Hosted zone ID del ALB (necesario para un alias de Route 53)"
  value       = aws_lb.this.zone_id
}

output "ecr_repository_url" {
  description = "Repositorio ECR donde publica el pipeline"
  value       = aws_ecr_repository.app.repository_url
}

output "ecs_cluster_name" {
  description = "Nombre del cluster ECS"
  value       = aws_ecs_cluster.this.name
}

output "ecs_service_name" {
  description = "Nombre del servicio ECS"
  value       = aws_ecs_service.app.name
}

output "ecs_migrate_task_definition" {
  description = "Family de la task de migraciones que ejecuta el pipeline"
  value       = aws_ecs_task_definition.migrate.family
}

output "db_endpoint" {
  description = "Endpoint de RDS (sin credenciales)"
  value       = aws_db_instance.this.endpoint
}

output "db_secret_arn" {
  description = "ARN del secreto con DATABASE_URL"
  value       = aws_secretsmanager_secret.database_url.arn
}

output "assets_bucket" {
  description = "Bucket S3 de assets"
  value       = aws_s3_bucket.assets.bucket
}

output "cloudwatch_dashboard" {
  description = "Nombre del dashboard de CloudWatch"
  value       = aws_cloudwatch_dashboard.this.dashboard_name
}

output "github_actions_role_arn" {
  description = "ARN del rol OIDC para GitHub Actions (vacío si github_repo no está definido)"
  value       = var.github_repo == "" ? "" : aws_iam_role.github_deploy[0].arn
}

output "private_subnet_ids" {
  description = "Subredes privadas donde corren las tasks"
  value       = aws_subnet.private[*].id
}

output "app_security_group_id" {
  description = "Security group de las tasks"
  value       = aws_security_group.app.id
}
