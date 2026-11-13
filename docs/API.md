# API

API REST de Aurea Studio. Todos los endpoints devuelven JSON.

- Base local: `http://localhost:3000`
- Autenticación: cookie de sesión `aurea_session` (JWT HS256, `httpOnly`).
- Formato de éxito: `{ "data": ... }`
- Formato de error: `{ "error": { "code": "...", "message": "...", "details": ... } }`
- Fechas: ISO 8601 en UTC (`2030-01-15T13:00:00.000Z`).
- Zona horaria del negocio: `America/Argentina/Buenos_Aires` (configurable).

---

## Autenticación

La sesión se crea con `POST /api/auth/login` o `POST /api/auth/register`. El servidor
responde con `Set-Cookie: aurea_session=...; HttpOnly; SameSite=Lax`.

Ejemplo con `curl` guardando cookies:

```bash
curl -i -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@aurea.studio","password":"Admin123!"}'

curl -b cookies.txt http://localhost:3000/api/auth/me
```

Las mutaciones (`POST`, `PATCH`, `DELETE`) validan el header `Origin` si está presente.
Los clientes no-browser (curl, tests) pueden omitirlo.

### Rate limits

| Acción   | Límite                     | Ventana |
| -------- | -------------------------- | ------- |
| Login    | 10 intentos por IP + email | 15 min  |
| Registro | 5 por IP                   | 1 hora  |
| Reservas | 20 por usuario             | 1 hora  |

Al excederse: `429 RATE_LIMITED`.

---

## Códigos de error

| HTTP | `code`                | Cuándo                                          |
| ---- | --------------------- | ----------------------------------------------- |
| 400  | `VALIDATION_ERROR`    | Body/query inválido (Zod)                       |
| 401  | `UNAUTHORIZED`        | Sin sesión                                      |
| 401  | `INVALID_CREDENTIALS` | Email o contraseña incorrectos                  |
| 403  | `FORBIDDEN`           | Rol insuficiente, turno ajeno u origen inválido |
| 404  | `NOT_FOUND`           | Recurso inexistente                             |
| 409  | `EMAIL_IN_USE`        | Email ya registrado                             |
| 409  | `SLOT_UNAVAILABLE`    | El horario no existe en la grilla               |
| 409  | `SLOT_TAKEN`          | Carrera: otro usuario tomó el horario           |
| 409  | `CONFLICT`            | Transición de estado inválida o concurrencia    |
| 422  | `VALIDATION_ERROR`    | Datos semánticamente inválidos                  |
| 429  | `RATE_LIMITED`        | Demasiados intentos                             |
| 500  | `INTERNAL`            | Error inesperado                                |

Los errores de validación incluyen `details.fields`:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Datos inválidos",
    "details": {
      "fields": [{ "path": "email", "message": "Email inválido" }]
    }
  }
}
```

---

## Salud

### `GET /api/health`

Público. Verifica la base de datos.

```json
{
  "status": "ok",
  "service": "aurea-turnos",
  "database": "up",
  "uptimeSeconds": 1234,
  "latencyMs": 2,
  "timestamp": "2026-11-13T23:00:00.000Z"
}
```

Si la base no responde: `503 { "status": "error", "database": "down" }`.

---

## Autenticación

### `POST /api/auth/register`

Público. Crea un usuario `CLIENT` e inicia sesión.

```json
{
  "name": "Sofía Gómez",
  "email": "sofia@example.com",
  "password": "MiClave123",
  "phone": "+54 9 11 5555-0000"
}
```

- `name`: 2–80 caracteres.
- `email`: se normaliza a minúsculas.
- `password`: 8–72 caracteres, al menos una letra y un número.
- `phone`: opcional.

`201`:

```json
{
  "data": {
    "user": {
      "id": "usr_...",
      "name": "Sofía Gómez",
      "email": "sofia@example.com",
      "role": "CLIENT"
    }
  }
}
```

Errores: `422 VALIDATION_ERROR`, `409 EMAIL_IN_USE`, `429 RATE_LIMITED`.

### `POST /api/auth/login`

```json
{ "email": "cliente@demo.com", "password": "Cliente123!" }
```

`200`:

```json
{
  "data": {
    "user": {
      "id": "usr_...",
      "name": "Sofía Gómez",
      "email": "cliente@demo.com",
      "role": "CLIENT"
    }
  }
}
```

Errores: `401 INVALID_CREDENTIALS`, `403 FORBIDDEN` (cuenta deshabilitada),
`429 RATE_LIMITED`.

### `POST /api/auth/logout`

Borra la cookie. `200 { "data": { "success": true } }`.

### `GET /api/auth/me`

Devuelve el usuario de la sesión o `null`. Nunca falla por falta de sesión.

```json
{
  "data": { "user": { "id": "usr_...", "email": "...", "name": "...", "role": "CLIENT" } }
}
```

---

## Servicios

### `GET /api/services`

Público. Lista servicios activos con cantidad de profesionales.

```json
{
  "data": {
    "services": [
      {
        "id": "svc_...",
        "name": "Corte y styling",
        "slug": "corte-y-styling",
        "description": "Diagnóstico, corte personalizado y peinado...",
        "durationMin": 45,
        "bufferBeforeMin": 5,
        "bufferAfterMin": 10,
        "priceCents": 1800000,
        "color": "#0f766e",
        "isActive": true,
        "_count": { "staff": 3 }
      }
    ]
  }
}
```

### `POST /api/services` · ADMIN

```json
{
  "name": "Masaje capilar",
  "description": "Masaje relajante con aceites y lavado",
  "durationMin": 30,
  "bufferBeforeMin": 0,
  "bufferAfterMin": 10,
  "priceCents": 1500000,
  "color": "#0f766e",
  "isActive": true
}
```

`201 { "data": { "service": { ... } } }`. El `slug` se genera automáticamente.

### `PATCH /api/services/:id` · ADMIN

Acepta los mismos campos, todos opcionales (`.partial()`).

### `DELETE /api/services/:id` · ADMIN

No borra físicamente: marca `isActive = false`. Devuelve el servicio archivado.

---

## Profesionales

### `GET /api/staff`

Público. Lista profesionales activos con usuario y servicios.

```json
{
  "data": {
    "staff": [
      {
        "id": "stf_...",
        "title": "Colorista senior",
        "color": "#0f766e",
        "user": {
          "id": "usr_...",
          "name": "Camila Ferrer",
          "email": "camila@aurea.studio"
        },
        "services": [{ "service": { "id": "svc_...", "name": "Coloración completa" } }]
      }
    ]
  }
}
```

### `POST /api/staff` · ADMIN

```json
{
  "name": "Nuevo Profesional",
  "email": "nuevo@aurea.studio",
  "password": "Opcional123",
  "title": "Estilista",
  "bio": "Especialista en peinados",
  "color": "#7e22ce",
  "serviceIds": ["svc_1", "svc_2"]
}
```

- `password` es opcional. Si se omite, se genera una temporal y se devuelve una única
  vez en `temporaryPassword`.
- Se crean horarios por defecto de lunes a sábado, 09:00–19:00.

`201`:

```json
{
  "data": {
    "staff": { "...": "..." },
    "temporaryPassword": "Aureaab12cd341"
  }
}
```

Errores: `409 EMAIL_IN_USE`, `422 VALIDATION_ERROR`.

---

## Disponibilidad

### `GET /api/availability`

Público. Query params:

| Param       | Obligatorio | Formato                                           |
| ----------- | ----------- | ------------------------------------------------- |
| `serviceId` | Sí          | id                                                |
| `date`      | Sí          | `YYYY-MM-DD`                                      |
| `staffId`   | No          | id (si se omite, todos los que hacen el servicio) |

```bash
curl "http://localhost:3000/api/availability?serviceId=svc_...&date=2030-01-15"
```

```json
{
  "data": {
    "date": "2030-01-15",
    "timezone": "America/Argentina/Buenos_Aires",
    "service": {
      "id": "svc_...",
      "name": "Corte y styling",
      "durationMin": 45,
      "priceCents": 1800000
    },
    "staff": [
      {
        "staffId": "stf_...",
        "name": "Camila Ferrer",
        "title": "Colorista senior",
        "color": "#0f766e",
        "slots": [
          {
            "startsAt": "2030-01-15T12:00:00.000Z",
            "endsAt": "2030-01-15T12:45:00.000Z",
            "label": "09:00"
          }
        ]
      }
    ]
  }
}
```

Notas:

- `label` está en hora local del negocio; `startsAt` en UTC.
- Se excluyen horarios fuera de la ventana laboral, con buffers, ausencias, lead time
  mínimo y días máximos a futuro.
- Si no hay profesionales, `staff` es `[]` con `200`.

---

## Turnos

### `GET /api/appointments`

Requiere sesión. Query params opcionales:

| Param    | Valores                                                     | Default    |
| -------- | ----------------------------------------------------------- | ---------- |
| `status` | `PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED`, `NO_SHOW` | todos      |
| `from`   | ISO date                                                    | ahora      |
| `to`     | ISO date                                                    | sin límite |
| `limit`  | 1–100                                                       | 50         |

Visibilidad:

- `CLIENT`: solo sus turnos.
- `STAFF`: solo los de su perfil.
- `ADMIN`: todos.

```json
{
  "data": {
    "appointments": [
      {
        "id": "apt_...",
        "startsAt": "2030-01-15T12:00:00.000Z",
        "endsAt": "2030-01-15T12:45:00.000Z",
        "status": "CONFIRMED",
        "priceCents": 1800000,
        "notes": null,
        "service": { "id": "svc_...", "name": "Corte y styling" },
        "staff": { "id": "stf_...", "user": { "name": "Camila Ferrer" } },
        "client": {
          "id": "usr_...",
          "name": "Sofía Gómez",
          "email": "...",
          "phone": "..."
        }
      }
    ]
  }
}
```

### `POST /api/appointments`

Requiere sesión. Un `CLIENT` solo puede reservar para sí; staff/admin pueden indicar
`clientId`.

```json
{
  "serviceId": "svc_...",
  "staffId": "stf_...",
  "startsAt": "2030-01-15T12:00:00.000Z",
  "notes": "Primera visita",
  "clientId": "usr_..."
}
```

- `staffId` opcional: si se omite, se asigna el primer profesional libre.
- `notes` máximo 500 caracteres.
- `startsAt` debe coincidir exactamente con un slot de la grilla.

`201`:

```json
{
  "data": {
    "appointment": {
      "id": "apt_...",
      "status": "CONFIRMED",
      "startsAt": "2030-01-15T12:00:00.000Z",
      "endsAt": "2030-01-15T12:45:00.000Z",
      "service": { "...": "..." },
      "staff": { "...": "..." },
      "client": { "...": "..." }
    }
  }
}
```

Errores típicos:

- `404 NOT_FOUND`: servicio/cliente/profesional inexistente o inactivo.
- `409 SLOT_UNAVAILABLE`: el horario no está en la grilla.
- `409 SLOT_TAKEN`: carrera con otra reserva.
- `403 FORBIDDEN`: un cliente intenta reservar para otra persona.
- `429 RATE_LIMITED`.

### `PATCH /api/appointments/:id`

Requiere sesión. Cambia el estado.

```json
{ "status": "CANCELLED", "reason": "Me surgió un viaje" }
```

Reglas:

| Actor         | Permitido                                                      |
| ------------- | -------------------------------------------------------------- |
| CLIENT        | Solo `CANCELLED` sobre su turno, con ≥ 120 min de anticipación |
| STAFF / ADMIN | Cualquier transición válida                                    |

Transiciones válidas:

```text
PENDING   → CONFIRMED | CANCELLED | NO_SHOW
CONFIRMED → COMPLETED | CANCELLED | NO_SHOW
COMPLETED → (final)
CANCELLED → (final)
NO_SHOW   → (final)
```

`200 { "data": { "appointment": { ... } } }`.

Errores: `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` (transición inválida o
ventana de cancelación).

---

## Notificaciones (outbox)

### `POST /api/notifications/dispatch`

Procesa hasta 50 notificaciones pendientes.

Autenticación: sesión `ADMIN` **o** header `x-cron-secret` con el valor de `CRON_SECRET`.

```bash
curl -X POST http://localhost:3000/api/notifications/dispatch \
  -H "x-cron-secret: dev-cron-secret"
```

```json
{ "data": { "processed": 3, "sent": 3 } }
```

Sin `RESEND_API_KEY`, el transporte es consola: las notificaciones se marcan `SENT` y se
imprime un log. Con Resend, los fallos quedan `FAILED` con `lastError` y se reintentan
hasta 5 veces.

---

## Ejemplo end-to-end

```bash
# 1. Login
curl -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"cliente@demo.com","password":"Cliente123!"}'

# 2. Servicios
curl http://localhost:3000/api/services

# 3. Disponibilidad (reemplazar SERVICE_ID y DATE)
curl "http://localhost:3000/api/availability?serviceId=SERVICE_ID&date=2030-01-15"

# 4. Reservar (reemplazar STARTS_AT por un slot devuelto)
curl -b cookies.txt -X POST http://localhost:3000/api/appointments \
  -H "Content-Type: application/json" \
  -d '{"serviceId":"SERVICE_ID","startsAt":"STARTS_AT","notes":"Reserva de prueba"}'

# 5. Ver mi agenda
curl -b cookies.txt http://localhost:3000/api/appointments

# 6. Cancelar (reemplazar APPOINTMENT_ID)
curl -b cookies.txt -X PATCH http://localhost:3000/api/appointments/APPOINTMENT_ID \
  -H "Content-Type: application/json" \
  -d '{"status":"CANCELLED","reason":"Prueba"}'
```
