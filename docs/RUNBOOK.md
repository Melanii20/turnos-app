# Runbook operativo

Guía para operar Aurea Studio en producción (AWS ECS + RDS) y en local.

---

## 1. Servicios y URLs

| Componente    | Producción                           | Local                   |
| ------------- | ------------------------------------ | ----------------------- |
| App           | `https://turnos.tudominio.com` (ALB) | `http://localhost:3000` |
| Healthcheck   | `GET /api/health`                    | igual                   |
| Base de datos | RDS PostgreSQL privado               | `localhost:5433`        |
| Logs          | CloudWatch `/ecs/aurea-turnos/app`   | consola                 |
| Imágenes      | ECR `aurea-turnos`                   | build local             |
| Secretos      | Secrets Manager `aurea-turnos/*`     | `.env`                  |

---

## 2. Verificación rápida

```bash
curl -fsS https://turnos.tudominio.com/api/health | jq
```

Respuesta sana: `status: "ok"`, `database: "up"`, `latencyMs` bajo (idealmente < 20 ms
desde la misma región).

Checklist de 60 segundos ante una alerta:

1. ¿`/api/health` responde 200?
2. ¿El target group del ALB tiene targets healthy?
3. ¿Los logs de ECS muestran errores repetidos?
4. ¿RDS está disponible y con conexiones libres?
5. ¿El último deploy cambió algo? (ver §4)

---

## 3. Deploy

### Automático (recomendado)

Push a `main` o tag `v*` dispara `.github/workflows/deploy-aws.yml`:

1. Build y push de la imagen a ECR (tag = SHA corto).
2. Tarea one-off de migraciones (`prisma migrate deploy`).
3. Update del servicio ECS.
4. Espera a que el servicio quede estable.
5. Smoke test contra `/api/health`.

### Manual

```bash
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin <account>.dkr.ecr.us-east-1.amazonaws.com

docker build -t aurea-turnos:<sha> .
docker tag aurea-turnos:<sha> <account>.dkr.ecr.us-east-1.amazonaws.com/aurea-turnos:<sha>
docker push <account>.dkr.ecr.us-east-1.amazonaws.com/aurea-turnos:<sha>

aws ecs update-service --cluster aurea-turnos --service aurea-turnos-app \
  --force-new-deployment --region us-east-1
```

---

## 4. Migraciones

Las migraciones viven en `prisma/migrations/` y se aplican con
`prisma migrate deploy` (nunca `migrate dev` en producción).

- En CI/CD corren como tarea ECS one-off **antes** del deploy de la app.
- Son **forward-only**: Prisma no genera rollback automático.
- Para cambios destructivos, usar el patrón expand/contract:
  1. Deploy A: agregar columna/tabla nueva, escribir en ambas.
  2. Deploy B: migrar datos y cambiar lecturas.
  3. Deploy C: eliminar lo viejo.
- Probar siempre contra una copia restaurada de producción.

### Migración manual

```bash
aws ecs run-task \
  --cluster aurea-turnos \
  --task-definition aurea-turnos-migrate \
  --launch-type FARGATE \
  --network-configuration 'awsvpcConfiguration={subnets=[subnet-...],securityGroups=[sg-...],assignPublicIp=DISABLED}'
```

La tarea ejecuta `prisma migrate deploy --schema=/app/prisma/schema.prisma`.

---

## 5. Backups y restauración

RDS tiene backups automáticos (7–30 días según `backup_retention_days`) y snapshot final
al eliminar (configurable).

### Restaurar a un punto en el tiempo

```bash
aws rds restore-db-instance-to-point-in-time \
  --source-db-instance-identifier aurea-turnos-db \
  --target-db-instance-identifier aurea-turnos-db-restore \
  --restore-time 2026-11-13T22:00:00Z
```

Luego:

1. Apuntar una instancia de staging al restore.
2. Validar integridad (conteos de turnos, últimos IDs).
3. Si es producción, actualizar el secreto `DATABASE_URL` y reiniciar el servicio.

### Snapshot manual antes de un cambio riesgoso

```bash
aws rds create-db-snapshot \
  --db-instance-identifier aurea-turnos-db \
  --db-snapshot-identifier aurea-turnos-pre-migracion-$(date +%Y%m%d)
```

---

## 6. Playbooks de incidentes

### 6.1 `/api/health` devuelve 503

**Síntomas:** ALB marca targets unhealthy; ECS reinicia tareas.

1. Revisar logs: `healthcheck.failed`.
2. Verificar RDS: estado, CPU, conexiones, almacenamiento.
3. Si es saturación de conexiones: reiniciar tareas una por una o habilitar RDS Proxy.
4. Si es un deploy reciente: rollback (§7).

### 6.2 Pico de 5xx

1. Buscar en CloudWatch Logs Insights:

```sql
fields @timestamp, level, message, error.name, error.message
| filter level = "error"
| sort @timestamp desc
| limit 50
```

2. Identificar si es un patrón (un endpoint, un usuario, una migración).
3. Errores `23P01`/`SLOT_TAKEN` son esperables bajo concurrencia; no son incidentes.
4. Errores `P1001`/`P1017` indican problemas de conexión a RDS.

### 6.3 Reporte de doble reserva

La constraint debería hacerlo imposible. Si alguien reporta un caso:

1. Consultar turnos activos solapados:

```sql
SELECT a.id, a."staffId", a."startsAt", a."endsAt", a.status
FROM "Appointment" a
JOIN "Appointment" b
  ON a."staffId" = b."staffId"
 AND a.id <> b.id
 AND tstzrange(a."blockedStartsAt", a."blockedEndsAt")
  && tstzrange(b."blockedStartsAt", b."blockedEndsAt")
WHERE a.status IN ('PENDING','CONFIRMED')
  AND b.status IN ('PENDING','CONFIRMED');
```

2. Si devuelve filas, verificar que la constraint exista:

```sql
SELECT conname FROM pg_constraint WHERE conname = 'appointment_no_overlap';
```

3. Si falta, aplicar la migración `20261113224900_booking_overlap_guard`.
4. Corregir manualmente el turno duplicado y registrar el incidente.

### 6.4 Cola de notificaciones atascada

1. Consultar pendientes:

```sql
SELECT status, count(*) FROM "Notification" GROUP BY status;
SELECT * FROM "Notification" WHERE status = 'FAILED' ORDER BY "createdAt" DESC LIMIT 20;
```

2. Revisar `lastError` (API key, dominio no verificado, rate limit del proveedor).
3. Corregir la causa y reintentar:

```bash
curl -X POST https://turnos.tudominio.com/api/notifications/dispatch \
  -H "x-cron-secret: $CRON_SECRET"
```

4. Las filas con `attempts >= 5` requieren reset manual:

```sql
UPDATE "Notification" SET attempts = 0, status = 'PENDING' WHERE id = '...';
```

### 6.5 Rate limiting agresivo

- En una sola tarea, el límite es en memoria y se reinicia con el proceso.
- Con varias tareas, configurar Upstash (`UPSTASH_REDIS_REST_URL/TOKEN`) para que el
  límite sea compartido.
- Si un usuario legítimo quedó bloqueado, esperar la ventana o reiniciar la tarea
  (solo en memoria).

### 6.6 Base de datos lenta

1. Revisar RDS Performance Insights: top SQL.
2. Las consultas de disponibilidad usan índices; verificar que existan:

```sql
\d "Appointment"
```

3. Si el volumen creció, considerar RDS Proxy, read replica para métricas y archivado
   de turnos históricos.

---

## 7. Rollback

### App

```bash
aws ecs update-service \
  --cluster aurea-turnos \
  --service aurea-turnos-app \
  --task-definition aurea-turnos-app:<revision-anterior>
```

### Migraciones

No hay rollback automático. Opciones:

- **Restaurar** el snapshot previo (pierde escrituras posteriores).
- **Forward fix**: nueva migración que revierta el cambio.
- Mantener compatibilidad hacia atrás durante al menos un deploy.

---

## 8. Rotación de secretos

### `AUTH_SECRET`

Rotarlo invalida todas las sesiones (los usuarios deben volver a loguearse).

1. Generar: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
2. Actualizar el secreto en Secrets Manager.
3. Forzar nuevo deploy de ECS.
4. Comunicar a los usuarios si es necesario.

### Credenciales de base de datos

1. Cambiar password en RDS (o rotar con Secrets Manager).
2. Actualizar `DATABASE_URL` en Secrets Manager.
3. Reiniciar tareas de ECS.
4. Verificar `/api/health`.

### `CRON_SECRET`

1. Actualizar secreto y la configuración del scheduler.
2. Reiniciar ECS.
3. Probar el dispatcher con el nuevo valor.

---

## 9. Escalado

- **Horizontal**: aumentar `desired_count` o los límites de autoescalado (CPU 60 %,
  requests por target 1000).
- **Vertical**: subir CPU/memoria de la task definition (las tasks se recrean).
- **Base de datos**: cambiar clase de instancia (requiere ventana de mantenimiento) o
  agregar read replica.
- **Connection pooling**: si hay muchas tasks, usar RDS Proxy.

---

## 10. Checklist post-deploy

- [ ] `/api/health` responde 200 y `database: "up"`.
- [ ] Login de admin funciona.
- [ ] La landing muestra la agenda del día.
- [ ] Se puede reservar un turno de prueba y cancelarlo.
- [ ] No hay errores nuevos en CloudWatch.
- [ ] La tarea de migraciones terminó con exit code 0.
- [ ] El target group tiene todos los targets healthy.

---

## 11. Contactos y escalamiento

| Nivel | Responsable        | Cuándo                                 |
| ----- | ------------------ | -------------------------------------- |
| L1    | On-call de guardia | Alerta de healthcheck o 5xx            |
| L2    | Backend owner      | Fallo de base, migraciones o seguridad |
| L3    | Infra owner        | VPC, RDS, IAM, caída regional          |

Registrar cada incidente con: hora de inicio, impacto, causa raíz, mitigación y acción
preventiva.
