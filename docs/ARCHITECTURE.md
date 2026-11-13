# Arquitectura

Documento técnico de Aurea Studio: cómo está organizado el sistema, por qué se tomó
cada decisión y dónde están los puntos delicados.

---

## 1. Contexto y objetivos

Aurea Studio es una aplicación web para que un estudio de belleza gestione su agenda:

- Los **clientes** reservan turnos y los administran.
- Los **profesionales** ven su agenda y actualizan estados.
- El **admin** opera el negocio: servicios, equipo, métricas y turnos.

Restricciones de diseño:

1. **Nunca** dos turnos activos del mismo profesional pueden solaparse.
2. La disponibilidad mostrada debe ser real (horarios, buffers, ausencias, lead time).
3. El sistema tiene que ser operable: migraciones, healthchecks, logs, deploy repetible.
4. El código debe poder explicarse y testearse pieza por pieza.

---

## 2. Vista de contenedores

```mermaid
flowchart TB
  subgraph Client["Navegador"]
    React["React 19<br/>Server/Client Components"]
  end

  subgraph App["Next.js 16 · ECS Fargate"]
    Proxy["proxy.ts<br/>cookie + rol"]
    Pages["Páginas RSC<br/>/ /book /dashboard /admin"]
    API["Route Handlers<br/>/api/*"]
    Domain["Dominio<br/>availability · booking · stats"]
    Worker["Dispatcher de outbox"]
  end

  subgraph Infra["AWS"]
    RDS[("RDS PostgreSQL 16")]
    SM["Secrets Manager"]
    CW["CloudWatch Logs"]
    ALB["Application Load Balancer"]
  end

  Resend["Resend (email)"]

  React --> ALB --> Proxy
  Proxy --> Pages
  Proxy --> API
  Pages --> Domain
  API --> Domain
  Domain --> RDS
  Domain --> Worker --> Resend
  App --> CW
  SM -.-> App
```

En local, RDS/ALB/CloudWatch se reemplazan por Docker Compose y logs de consola. La
app no cambia: solo cambian variables de entorno.

---

## 3. Capas del código

| Capa         | Ubicación                                           | Responsabilidad                        |
| ------------ | --------------------------------------------------- | -------------------------------------- |
| Presentación | `src/app/**/page.tsx`, `src/components`             | Render, navegación, estados de UI      |
| Borde HTTP   | `src/app/api/**/route.ts`, `src/proxy.ts`           | Parseo, auth, validación, status codes |
| Dominio      | `src/lib/booking.ts`, `availability.ts`, `stats.ts` | Reglas de negocio y transacciones      |
| Persistencia | `src/lib/prisma.ts`, `prisma/`                      | Acceso tipado y migraciones            |
| Plataforma   | `env.ts`, `logger.ts`, `rate-limit.ts`, `http.ts`   | Configuración, errores, observabilidad |

Regla: las páginas y los handlers **no** escriben SQL ni reglas de negocio. El dominio
no conoce `Request`/`Response`. Eso permite testearlo sin levantar Next.js.

---

## 4. Modelo de datos

```mermaid
erDiagram
  User ||--o| StaffProfile : "perfil profesional"
  User ||--o{ Appointment : "como cliente"
  User ||--o{ Appointment : "creado por"
  User ||--o{ AuditLog : "actor"

  StaffProfile ||--o{ StaffService : ""
  Service ||--o{ StaffService : ""
  StaffProfile ||--o{ WorkingHour : ""
  StaffProfile ||--o{ TimeOff : ""
  StaffProfile ||--o{ Appointment : ""

  Service ||--o{ Appointment : ""
  Appointment ||--o{ Notification : "outbox"

  User {
    string id PK
    string email UK
    string name
    string phone
    string passwordHash
    Role role "ADMIN|STAFF|CLIENT"
    bool isActive
  }
  StaffProfile {
    string id PK
    string userId FK,UK
    string title
    string bio
    string color
    bool isActive
  }
  Service {
    string id PK
    string slug UK
    string name
    int durationMin
    int bufferBeforeMin
    int bufferAfterMin
    int priceCents
    bool isActive
  }
  WorkingHour {
    string staffId FK
    int weekday "0=domingo"
    int startMinute
    int endMinute
  }
  TimeOff {
    string staffId FK
    datetime startsAt
    datetime endsAt
    string reason
  }
  Appointment {
    string id PK
    string serviceId FK
    string staffId FK
    string clientId FK
    string createdById FK
    datetime startsAt
    datetime endsAt
    datetime blockedStartsAt "incluye buffer"
    datetime blockedEndsAt
    AppointmentStatus status
    int priceCents
    string cancellationReason
  }
  Notification {
    string id PK
    string appointmentId FK
    string to
    string subject
    string body
    NotificationStatus status
    int attempts
    string lastError
  }
  AuditLog {
    string id PK
    string actorId FK
    string action
    string entity
    string entityId
    json metadata
    string ip
  }
```

### Decisiones de modelado

- **`startsAt` vs `blockedStartsAt`**: `startsAt/endsAt` es lo que ve el cliente;
  `blockedStartsAt/blockedEndsAt` incluye los buffers del servicio. La constraint de
  exclusión usa el rango bloqueado, así que dos turnos no se pisan ni por la limpieza.
- **`priceCents` en el turno**: snapshot del precio al reservar. Si mañana cambia el
  servicio, el historial no se reescribe.
- **Soft delete** en servicios y profesionales (`isActive`): preserva integridad
  referencial e historial.
- **`AuditLog`**: append-only, con actor, acción, entidad, metadata e IP.
- **`Notification`**: outbox transaccional, no un envío directo.

---

## 5. Flujo de reserva

```mermaid
sequenceDiagram
  autonumber
  actor C as Cliente
  participant W as BookingWizard
  participant A as POST /api/appointments
  participant B as booking.ts
  participant V as availability.ts
  participant DB as PostgreSQL

  C->>W: Elige servicio, profesional, fecha y hora
  W->>A: POST { serviceId, staffId?, startsAt, notes }
  A->>A: assertSameOrigin + requireUser + rate limit
  A->>A: Zod parse
  A->>B: createAppointment(...)
  B->>DB: servicio y cliente existen
  B->>V: isSlotBookable(service, staffId, startsAt)
  V->>DB: horarios, turnos activos, ausencias
  V-->>B: true/false
  alt no disponible
    B-->>A: AppError SLOT_UNAVAILABLE (409)
    A-->>W: error + code
    W->>W: refresca grilla y pide otro horario
  else disponible
    B->>DB: BEGIN SERIALIZABLE
    B->>DB: re-chequeo de solapamiento
    B->>DB: INSERT Appointment
    Note over DB: EXCLUDE appointment_no_overlap<br/>valida la carrera final
    B->>DB: INSERT AuditLog + Notification
    B->>DB: COMMIT
    B->>DB: dispatchPendingNotifications()
    B-->>A: appointment
    A-->>W: 201 { data: { appointment } }
    W-->>C: ¡Turno confirmado!
  end
```

### Las tres capas contra doble reserva

**Capa 1 · Dominio.** `isSlotBookable` recalcula la grilla y verifica que el horario
exista. Rechaza buffers, ausencias, lead time, día no laborable y turnos ya tomados.

**Capa 2 · Transacción serializable.** Dentro de `$transaction` con aislamiento
`Serializable` se vuelve a consultar solapamiento y se inserta. Si dos transacciones
compiten, PostgreSQL aborta una con `40001`; Prisma la expone como `P2034` y el código
reintenta hasta 3 veces con backoff corto.

**Capa 3 · Constraint de base de datos.**

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Appointment"
  ADD CONSTRAINT "appointment_no_overlap"
  EXCLUDE USING gist (
    "staffId" WITH =,
    tstzrange("blockedStartsAt", "blockedEndsAt") WITH &&
  )
  WHERE ("status" IN ('PENDING', 'CONFIRMED'));
```

Es la única capa que no se puede saltear: aunque un script, un bug o una migración
intenten insertar un solapamiento, PostgreSQL lo rechaza. Los tests de integración
insertan solapamientos directos para comprobarlo.

> ¿Por qué no solo la constraint? Porque el error de base es genérico. Las capas 1 y 2
> permiten devolver mensajes claros y evitar trabajo innecesario. ¿Por qué no solo la
> app? Porque dos requests concurrentes pueden pasar la validación a la vez.

### Transiciones de estado

```text
PENDING   → CONFIRMED | CANCELLED | NO_SHOW
CONFIRMED → COMPLETED | CANCELLED | NO_SHOW
COMPLETED → (final)
CANCELLED → (final)
NO_SHOW   → (final)
```

Reglas adicionales:

- Un cliente solo puede cancelar **su** turno y solo hasta **120 minutos** antes.
- Staff/Admin pueden operar cualquier turno.
- Cada transición genera auditoría y, cuando corresponde, notificación.

---

## 6. Motor de disponibilidad

`buildDaySlots` es una función pura:

```ts
buildDaySlots({
  dayKey, weekday, windows, busy, service,
  slotMinutes, now, minLeadMinutes, maxDaysAhead, timezone,
}) => SlotCandidate[]
```

Algoritmo:

1. Para cada ventana laboral del día, convierte `HH:mm` local a instantes UTC con
   `date-fns-tz`.
2. Avanza en pasos de `slotMinutes` (15 por defecto).
3. Descarta el turno si no entra completo antes del cierre de la ventana.
4. Descarta si empieza antes de `now + minLeadMinutes`.
5. Descarta si empieza después de `now + maxDaysAhead`.
6. Expande el turno con buffers y lo compara contra turnos activos y ausencias.
7. Deduplica por timestamp y ordena.

La función no lee la base ni usa `Date.now()`: `now` entra por parámetro. Eso la hace
determinista y permite tests con fechas fijas (incluidos cambios de horario de verano).

`getAvailability` es la capa de persistencia: carga servicio, profesionales que lo
realizan, horarios del weekday, turnos activos y ausencias; arma la entrada y devuelve
la grilla por profesional.

---

## 7. Autenticación y autorización

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant F as AuthForm
  participant L as POST /api/auth/login
  participant DB as PostgreSQL
  participant C as Cookie httpOnly

  U->>F: email + password
  F->>L: POST JSON
  L->>L: rate limit por IP+email
  L->>DB: buscar usuario
  L->>L: bcrypt.compare
  alt credenciales inválidas
    L-->>F: 401 INVALID_CREDENTIALS
  else ok
    L->>L: firmar JWT HS256 (sub, role, 7d)
    L->>C: Set-Cookie httpOnly, SameSite=Lax, Secure en prod
    L->>DB: AuditLog auth.login
    L-->>F: 200 { user }
  end
```

- **Contraseñas**: bcrypt con 12 rondas.
- **Token**: JWT HS256 firmado con `AUTH_SECRET` (mínimo 32 caracteres), `sub` + rol +
  nombre + email. Expiración configurable (7 días por defecto).
- **Cookie**: `httpOnly`, `SameSite=Lax`, `Secure` en producción, `Path=/`.
- **Proxy** (`src/proxy.ts`): valida la cookie en cada request, redirige a login con
  `?next=` y bloquea `/admin` para clientes.
- **Guards de API**: `requireUser`, `requireRole`, `requireAtLeast`.
- **CSRF**: las mutaciones validan `Origin` contra `Host`. La cookie `SameSite=Lax`
  agrega una segunda barrera.

### Matriz de permisos

| Recurso                     | Público | CLIENT                      | STAFF             | ADMIN                |
| --------------------------- | ------- | --------------------------- | ----------------- | -------------------- |
| Landing, login, registro    | ✅      | ✅                          | ✅                | ✅                   |
| Servicios y staff (lectura) | ✅      | ✅                          | ✅                | ✅                   |
| Disponibilidad              | ✅      | ✅                          | ✅                | ✅                   |
| Reservar                    | ❌      | ✅ (para sí)                | ✅                | ✅                   |
| Ver turnos                  | ❌      | Solo propios                | Solo de su perfil | Todos                |
| Cambiar estado              | ❌      | Solo cancelar propio (>2 h) | Cualquiera        | Cualquiera           |
| ABM servicios / staff       | ❌      | ❌                          | ❌                | ✅                   |
| Dispatcher de outbox        | ❌      | ❌                          | ❌                | ✅ o `x-cron-secret` |

---

## 8. Notificaciones: patrón outbox

El envío de emails no ocurre dentro de la transacción del turno. En su lugar:

1. `queueAppointmentNotification(tx, ...)` inserta una fila `Notification` en la misma
   transacción que crea/cambia el turno.
2. Al commitear, `dispatchPendingNotifications()` procesa hasta 20 pendientes.
3. Sin `RESEND_API_KEY`, el transporte es consola y la fila queda `SENT` (útil en
   desarrollo y tests).
4. Con Resend, si falla, la fila queda `FAILED`, incrementa `attempts` y se reintenta
   hasta 5 veces.
5. Un cron externo (EventBridge Scheduler) puede llamar
   `POST /api/notifications/dispatch` con `x-cron-secret`.

Ventajas: nunca se pierde un aviso por un fallo del proveedor; el envío es observable y
reintentable; la transacción del turno no depende de la latencia de un tercero.

---

## 9. Observabilidad y operación

- **Logs estructurados** en JSON (`src/lib/logger.ts`) con nivel configurable.
- **Healthcheck** `/api/health`: `SELECT 1` + latencia + uptime. Lo usan Docker, el ALB
  y ECS.
- **Auditoría** de acciones sensibles en `AuditLog`.
- **Métricas de negocio** calculadas en SQL (`src/lib/stats.ts`): turnos de hoy,
  ocupación semanal, ingresos del mes, servicios más pedidos.
- **Rate limiting**: memoria por proceso (suficiente para una instancia) o Upstash
  Redis cuando hay varias tareas.
- **Errores**: `AppError` para errores esperables; mapeo centralizado de Zod, Prisma
  (`P2002`, `P2025`, `P2034`, `23P01`) y fallback 500 sin filtrar detalles internos.

Runbook operativo: [`RUNBOOK.md`](RUNBOOK.md).

---

## 10. Performance y escalabilidad

- Índices en `Appointment(staffId, blockedStartsAt, blockedEndsAt)`,
  `Appointment(clientId, startsAt)`, `Appointment(startsAt)`, `Appointment(status)`.
- La consulta de disponibilidad trae solo turnos que intersectan el día pedido.
- El dashboard usa agregaciones en SQL, no carga todo en memoria.
- La app es **stateless**: escala horizontalmente en ECS. La sesión vive en cookie
  firmada; no hay sesiones en memoria.
- Para varias instancias: rate limiting con Upstash y connection pooling de RDS
  (RDS Proxy o PgBouncer) si crece la concurrencia.

---

## 11. Seguridad

| Riesgo                  | Mitigación                                                    |
| ----------------------- | ------------------------------------------------------------- |
| Inyección SQL           | Prisma parametriza; no hay SQL concatenado                    |
| XSS                     | React escapa por defecto; no se usa `dangerouslySetInnerHTML` |
| CSRF                    | Validación de `Origin` + `SameSite=Lax`                       |
| Fuerza bruta            | Rate limit en login/registro; bcrypt 12 rondas                |
| Escalada de privilegios | Guards por rol en proxy, páginas y API                        |
| Secretos                | Variables de entorno; Secrets Manager en AWS                  |
| Clickjacking            | `X-Frame-Options: DENY`                                       |
| MIME sniffing           | `X-Content-Type-Options: nosniff`                             |
| Fuga de errores         | Mensajes genéricos 500; detalles solo en logs                 |

Más detalle: [`SECURITY.md`](../SECURITY.md).

---

## 12. Trade-offs y evolución

| Decisión                                 | Costo                                        | Beneficio                                    |
| ---------------------------------------- | -------------------------------------------- | -------------------------------------------- |
| Auth propia                              | Hay que mantenerla                           | Control, transparencia y foco en JWT/cookies |
| PostgreSQL como fuente de disponibilidad | Más carga de lectura                         | Nunca hay horarios fantasma                  |
| Constraint `EXCLUDE`                     | Requiere `btree_gist` y migración SQL manual | Garantía absoluta ante carreras              |
| Outbox                                   | Un worker/dispatcher extra                   | Envíos confiables y reintentables            |
| Sin caché de agenda                      | Latencia de consulta                         | Consistencia inmediata                       |

Próximos pasos naturales: pagos con seña, recordatorios programados, reagendamiento,
multi-sucursal con `tenantId`, y métricas históricas en una tabla de agregados.
