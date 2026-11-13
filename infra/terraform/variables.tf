variable "aws_region" {
  description = "Región de AWS"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Nombre corto del proyecto (se usa en nombres de recursos)"
  type        = string
  default     = "aurea-turnos"
}

variable "environment" {
  description = "Entorno (prod, staging, dev)"
  type        = string
  default     = "prod"
}

# ---- Red ---------------------------------------------------------------

variable "vpc_cidr" {
  description = "CIDR de la VPC"
  type        = string
  default     = "10.40.0.0/16"
}

variable "public_subnet_cidrs" {
  description = "CIDRs de las subredes públicas (una por AZ)"
  type        = list(string)
  default     = ["10.40.1.0/24", "10.40.2.0/24"]
}

variable "private_subnet_cidrs" {
  description = "CIDRs de las subredes privadas (una por AZ)"
  type        = list(string)
  default     = ["10.40.11.0/24", "10.40.12.0/24"]
}

# ---- Base de datos ------------------------------------------------------

variable "db_name" {
  description = "Nombre de la base"
  type        = string
  default     = "turnos"
}

variable "db_username" {
  description = "Usuario administrador de PostgreSQL"
  type        = string
  default     = "turnos"
}

variable "db_instance_class" {
  description = "Clase de instancia RDS"
  type        = string
  default     = "db.t4g.micro"
}

variable "db_allocated_storage" {
  description = "Almacenamiento inicial en GB"
  type        = number
  default     = 20
}

variable "db_backup_retention_days" {
  description = "Días de retención de backups automáticos"
  type        = number
  default     = 7
}

variable "db_multi_az" {
  description = "Habilitar Multi-AZ (más caro, más disponibilidad)"
  type        = bool
  default     = false
}

variable "db_deletion_protection" {
  description = "Proteger la base contra borrado accidental"
  type        = bool
  default     = true
}

# ---- Contenedores -------------------------------------------------------

variable "image_tag" {
  description = "Tag de la imagen en ECR a desplegar"
  type        = string
  default     = "latest"
}

variable "app_cpu" {
  description = "CPU de la task Fargate (256, 512, 1024...)"
  type        = number
  default     = 512
}

variable "app_memory" {
  description = "Memoria de la task Fargate en MB"
  type        = number
  default     = 1024
}

variable "app_desired_count" {
  description = "Cantidad inicial de tasks"
  type        = number
  default     = 1
}

variable "app_min_count" {
  description = "Mínimo de tasks para autoescalado"
  type        = number
  default     = 1
}

variable "app_max_count" {
  description = "Máximo de tasks para autoescalado"
  type        = number
  default     = 4
}

variable "container_port" {
  description = "Puerto de la app dentro del contenedor"
  type        = number
  default     = 3000
}

# ---- Aplicación ---------------------------------------------------------

variable "business_name" {
  description = "Nombre público del negocio"
  type        = string
  default     = "Aurea Studio"
}

variable "business_timezone" {
  description = "Zona horaria del negocio"
  type        = string
  default     = "America/Argentina/Buenos_Aires"
}

variable "booking_slot_minutes" {
  description = "Grilla de turnos en minutos"
  type        = number
  default     = 15
}

variable "booking_min_lead_minutes" {
  description = "Anticipación mínima para reservar"
  type        = number
  default     = 120
}

variable "booking_max_days_ahead" {
  description = "Días máximos a futuro para reservar"
  type        = number
  default     = 60
}

variable "email_from" {
  description = "Remitente de emails"
  type        = string
  default     = "turnos@aurea.studio"
}

variable "log_level" {
  description = "Nivel de logs (debug, info, warn, error)"
  type        = string
  default     = "info"
}

# ---- TLS / dominio ------------------------------------------------------

variable "certificate_arn" {
  description = "ARN del certificado ACM para HTTPS. Si está vacío, el ALB escucha solo HTTP."
  type        = string
  default     = ""
}

# ---- Observabilidad -----------------------------------------------------

variable "log_retention_days" {
  description = "Retención de logs en CloudWatch"
  type        = number
  default     = 14
}

variable "alarm_email" {
  description = "Email para alarmas de CloudWatch (opcional)"
  type        = string
  default     = ""
}

# ---- CI/CD --------------------------------------------------------------

variable "github_repo" {
  description = "Repositorio GitHub para OIDC, formato owner/repo. Vacío desactiva el rol."
  type        = string
  default     = ""
}
