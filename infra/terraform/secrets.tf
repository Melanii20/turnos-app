resource "random_password" "db" {
  length  = 32
  special = false
}

resource "random_password" "auth_secret" {
  length  = 48
  special = false
}

resource "random_password" "cron_secret" {
  length  = 32
  special = false
}

resource "aws_secretsmanager_secret" "database_url" {
  name                    = "${local.name}/database-url"
  description             = "Cadena de conexión de PostgreSQL para Aurea Studio"
  recovery_window_in_days = 0

  tags = { Name = "${local.name}-database-url" }
}

resource "aws_secretsmanager_secret_version" "database_url" {
  secret_id = aws_secretsmanager_secret.database_url.id
  secret_string = format(
    "postgresql://%s:%s@%s:5432/%s?schema=public&sslmode=require",
    var.db_username,
    random_password.db.result,
    aws_db_instance.this.address,
    var.db_name,
  )
}

resource "aws_secretsmanager_secret" "auth_secret" {
  name                    = "${local.name}/auth-secret"
  description             = "Secreto para firmar JWT de sesión"
  recovery_window_in_days = 0

  tags = { Name = "${local.name}-auth-secret" }
}

resource "aws_secretsmanager_secret_version" "auth_secret" {
  secret_id     = aws_secretsmanager_secret.auth_secret.id
  secret_string = random_password.auth_secret.result
}

resource "aws_secretsmanager_secret" "cron_secret" {
  name                    = "${local.name}/cron-secret"
  description             = "Secreto para invocar el dispatcher de notificaciones"
  recovery_window_in_days = 0

  tags = { Name = "${local.name}-cron-secret" }
}

resource "aws_secretsmanager_secret_version" "cron_secret" {
  secret_id     = aws_secretsmanager_secret.cron_secret.id
  secret_string = random_password.cron_secret.result
}
