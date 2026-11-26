# Aurea Studio · Turnos & Reservas

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Tests](https://img.shields.io/badge/tests-52%20unit%20%2B%20integración-16a34a)](#testing)
[![E2E](https://img.shields.io/badge/e2e-Playwright-2EAD33?logo=playwright&logoColor=white)](#testing)
[![CI](https://github.com/Melanii20/turnos-app/actions/workflows/ci.yml/badge.svg)](https://github.com/Melanii20/turnos-app/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-MIT-0f766e)](LICENSE)

> Aplicación fullstack de **gestión de turnos y reservas** para un estudio de belleza.
> Next.js + TypeScript + PostgreSQL + Prisma, con autenticación por roles, motor de
> disponibilidad, protección anti doble-reserva en tres capas, notificaciones por
> outbox, tests, CI/CD e infraestructura como código para AWS.

![Landing de Aurea Studio](docs/screenshots/01-landing.png)

---

## Tabla de contenidos

- [Por qué este proyecto](#por-qué-este-proyecto)
- [Funcionalidades](#funcionalidades)
- [Stack](#stack)
- [Capturas](#capturas)
- [Arquitectura](#arquitectura)
- [Empezar en local](#empezar-en-local)
- [Cuentas de demostración](#cuentas-de-demostración)
- [Scripts](#scripts)
- [Testing](#testing)
- [Decisiones técnicas](#decisiones-técnicas)
- [API](#api)
- [Deploy en AWS](#deploy-en-aws)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Roadmap](#roadmap)
- [Licencia](#licencia)

---

## Por qué este proyecto

Aurea Studio es un producto completo, no un CRUD de ejemplo. Cubre el ciclo entero
de una reserva: descubrimiento del servicio, elección de profesional, disponibilidad
real, confirmación atómica, notificación, gestión y cancelación con reglas de negocio.

Lo que demuestra a nivel técnico:

- **Modelado de dominio real** con Prisma: usuarios multi-rol, profesionales,
  servicios con buffers, horarios laborales, ausencias, turnos, auditoría y outbox.
- **Concurrencia correcta**: validación de dominio + transacción `SERIALIZABLE` +
  constraint `EXCLUDE USING gist` en PostgreSQL. Dos personas no pueden reservar el
  mismo horario ni en una carrera de milisegundos.
- **Motor de disponibilidad puro y testeable**, separado de la base de datos.
- **Autenticación propia** con bcrypt, JWT HS256 en cookie `httpOnly` y guards por rol.
- **Testing en tres niveles**: unitario, integración contra PostgreSQL real y E2E con
  Playwright sobre una base sembrada.
- **Operación**: Docker multi-stage, healthchecks, migraciones versionadas, outbox de
  emails, rate limiting, logs estructurados, CI/CD y Terraform para AWS.

---

## Funcionalidades

### Experiencia del cliente

- Landing pública con agenda del día en vivo.
- Registro e inicio de sesión; sesión persistente por 7 días.
- Wizard de reserva en 4 pasos con disponibilidad real (sin horarios fantasma).
- Recuperación ante conflictos: si el horario se ocupa mientras reservás, la UI
  refresca la grilla y te invita a elegir otro.
- Agenda personal con próximos turnos, historial y cancelación (hasta 2 horas antes).
- Diseño responsive y accesible, con estados vacíos y de error cuidados.

### Panel del equipo (STAFF / ADMIN)

- KPIs del estudio: turnos de hoy, ocupación semanal, ingresos del mes.
- Agenda diaria y tabla de turnos con filtros por estado.
- Acciones de estado con transiciones validadas: confirmar, completar, cancelar,
  marcar ausencia.
- ABM de servicios (precio, duración, buffers, color, activación).
- ABM de profesionales con asignación de servicios y horarios por defecto.
- Todo cambio sensible queda registrado en `AuditLog`.

### Plataforma

- Roles `ADMIN`, `STAFF` y `CLIENT` con autorización en proxy, páginas y API.
- Protección CSRF por validación de origen en mutaciones.
- Rate limiting en login, registro y reservas (memoria o Upstash Redis).
- Notificaciones por email con patrón **outbox** (Resend opcional; consola en local).
- Healthcheck `/api/health` con chequeo real de base de datos.
- Migraciones SQL versionadas, incluida la constraint anti solapamiento.

---

## Stack

| Capa          | Tecnología                                         | Por qué                                                                   |
| ------------- | -------------------------------------------------- | ------------------------------------------------------------------------- |
| Framework     | Next.js 16 (App Router) + React 19                 | Server Components, rutas API y proxy en un solo deploy                    |
| Lenguaje      | TypeScript estricto                                | Contratos de datos y refactors seguros                                    |
| Base de datos | PostgreSQL 16                                      | Rangos `tstzrange`, constraints de exclusión, transacciones serializables |
| ORM           | Prisma 6                                           | Esquema tipado, migraciones SQL versionadas                               |
| Estilos       | Tailwind CSS v4                                    | Design system propio con tokens                                           |
| Validación    | Zod 4                                              | Esquemas compartidos entre API y formularios                              |
| Auth          | bcryptjs + jose (JWT HS256)                        | Control total del ciclo de sesión y testeabilidad                         |
| Tests         | Vitest + Playwright                                | Unitarios, integración real y E2E                                         |
| Infra         | Docker, GitHub Actions, Terraform, AWS ECS Fargate | Deploy reproducible y documentado                                         |

---

## Capturas

| Reserva paso a paso                                   | Agenda del cliente                                  |
| ----------------------------------------------------- | --------------------------------------------------- |
| ![Servicios](docs/screenshots/03-booking-service.png) | ![Agenda](docs/screenshots/08-client-dashboard.png) |

| Panel de administración                          | Turnos                                                |
| ------------------------------------------------ | ----------------------------------------------------- |
| ![Admin](docs/screenshots/09-admin-overview.png) | ![Turnos](docs/screenshots/10-admin-appointments.png) |

| Login                                   | Mobile                                            |
| --------------------------------------- | ------------------------------------------------- |
| ![Login](docs/screenshots/02-login.png) | ![Mobile](docs/screenshots/13-mobile-landing.png) |

Todas las capturas se regeneran con `npm run screenshots` (ver [Scripts](#scripts)).
El script reserva un turno de demostración y lo cancela al terminar, para no ensuciar
la agenda. La [galería completa](docs/SCREENSHOTS.md) muestra los 13 estados del
producto, incluyendo el flujo de reserva paso a paso y el panel del equipo.

---

## Arquitectura

```mermaid
flowchart LR
  subgraph Browser
    UI[React 19 · App Router]
  end

  subgraph Next["Next.js 16 (ECS Fargate)"]
    Proxy[proxy.ts<br/>sesión + roles]
    RSC[Server Components<br/>páginas]
    API[Route Handlers<br/>/api/*]
    Domain[Dominio<br/>availability · booking · stats]
    Outbox[Dispatcher<br/>notificaciones]
  end

  subgraph Data["Datos"]
    PG[(PostgreSQL 16<br/>RDS)]
    Secrets[Secrets Manager]
  end

  Email[Resend API]
  Logs[CloudWatch Logs]

  UI -->|HTTP| Proxy
  Proxy --> RSC
  Proxy --> API
  RSC --> Domain
  API --> Domain
  Domain --> PG
  Domain --> Outbox
  Outbox -->|outbox pattern| Email
  Domain --> Logs
  Secrets -.-> Next
```

Puntos clave:

- **`proxy.ts`** reemplaza al antiguo `middleware.ts` en Next.js 16: valida la cookie
  antes de renderizar y redirige según rol.
- Las páginas leen datos en el servidor; las mutaciones pasan por Route Handlers con
  validación Zod, guards y auditoría.
- El **motor de disponibilidad** (`src/lib/availability.ts`) es una función pura que
  recibe ventanas, ocupaciones y configuración. La capa de persistencia solo arma la
  entrada.
- El **booking** (`src/lib/booking.ts`) es el único lugar que crea turnos: aplica
  reglas, transacción serializable y constraint de base de datos.

Diagramas de secuencia, modelo de datos y trade-offs: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Empezar en local

### Requisitos

- Node.js **20.9+** (probado con Node 22/26)
- Docker Desktop (para PostgreSQL)
- npm 10+

### Pasos

```bash
# 1. Clonar
git clone https://github.com/Melanii20/turnos-app.git
cd turnos-app

# 2. Variables de entorno
cp .env.example .env          # Windows: copy .env.example .env
# Editá AUTH_SECRET si querés; el ejemplo ya trae uno válido para desarrollo.

# 3. Base de datos (PostgreSQL en localhost:5433)
docker compose up -d db

# 4. Dependencias y esquema
npm install
npm run db:deploy
npm run db:seed

# 5. Servidor de desarrollo
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000).

> El puerto **5433** se usa para no chocar con un PostgreSQL que ya esté en 5432.
> Si preferís otro, ajustá `docker-compose.yml` y `DATABASE_URL` en `.env`.

### Alternativa con Docker completo

```bash
docker compose --profile prod up --build
```

Esto construye la imagen standalone, corre `prisma migrate deploy` y levanta la app en
`http://localhost:3000`.

---

## Cuentas de demostración

| Rol         | Email                 | Contraseña    | Acceso                             |
| ----------- | --------------------- | ------------- | ---------------------------------- |
| Admin       | `admin@aurea.studio`  | `Admin123!`   | Panel completo, servicios y equipo |
| Profesional | `camila@aurea.studio` | `Staff123!`   | Panel de turnos de su agenda       |
| Cliente     | `cliente@demo.com`    | `Cliente123!` | Reservas y agenda personal         |

En la pantalla de login hay botones para autocompletar cada cuenta.

---

## Scripts

| Comando                | Descripción                                   |
| ---------------------- | --------------------------------------------- |
| `npm run dev`          | Servidor de desarrollo con Turbopack          |
| `npm run build`        | Build de producción (standalone)              |
| `npm start`            | Servidor de producción                        |
| `npm run lint`         | ESLint                                        |
| `npm run typecheck`    | TypeScript sin emitir                         |
| `npm test`             | Tests unitarios + integración (Vitest)        |
| `npm run test:watch`   | Vitest en modo watch                          |
| `npm run test:e2e`     | E2E con Playwright (requiere `npm run build`) |
| `npm run screenshots`  | Genera `docs/screenshots/`                    |
| `npm run db:deploy`    | Aplica migraciones en producción/CI           |
| `npm run db:migrate`   | Crea migraciones en desarrollo                |
| `npm run db:seed`      | Siembra datos de demostración (destructivo)   |
| `npm run db:reset`     | Reinicia la base y vuelve a sembrar           |
| `npm run format`       | Prettier (escribe cambios)                    |
| `npm run format:check` | Verifica formato sin escribir                 |

### Tests de integración

Usan una base separada (`turnos_test`) para no tocar los datos de desarrollo:

```bash
docker exec aurea-db psql -U turnos -d postgres -c "CREATE DATABASE turnos_test"
# La primera vez (o al cambiar migraciones):
$env:DATABASE_URL="postgresql://turnos:turnos_dev_password@localhost:5433/turnos_test?schema=public"
npx prisma migrate deploy
npm test
```

En Linux/macOS:

```bash
DATABASE_URL="postgresql://turnos:turnos_dev_password@localhost:5433/turnos_test?schema=public" npx prisma migrate deploy
```

### E2E

Playwright levanta un servidor propio en el puerto **3100** contra `turnos_test`,
aplica migraciones, siembra y corre los flujos reales:

```bash
npm run build
npm run test:e2e
```

---

## Testing

| Nivel       | Qué cubre                                                                                                                                          | Herramienta     |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Unitario    | Motor de disponibilidad (buffers, lead time, ventanas, dedupe), validaciones Zod, JWT, roles y hashing                                             | Vitest          |
| Integración | Creación de turnos, notificaciones outbox, auditoría, transiciones de estado, ventana de cancelación y constraint `EXCLUDE` contra PostgreSQL real | Vitest + Prisma |
| E2E         | Landing, login de admin, reserva completa de cliente y bloqueo de rutas por rol                                                                    | Playwright      |

La suite de integración **no mockea la base**: prueba la constraint real
`appointment_no_overlap` insertando solapamientos que saltean la capa de dominio.
Eso es intencional: demuestra que la última barrera funciona.

---

## Decisiones técnicas

1. **Tres capas contra doble reserva.** Validar en la app no alcanza en producción.
   Ver [ADR-0004](docs/adr/0004-doble-reserva.md).
2. **Motor de disponibilidad puro.** Sin base de datos, sin relojes globales: recibe
   `now`, ventanas y ocupaciones. Es la pieza más testeada del proyecto.
3. **Auth propia en vez de Auth.js.** El flujo es chico y así se demuestra dominio de
   JWT, cookies, hashing y guards. Ver [ADR-0003](docs/adr/0003-autenticacion-jwt.md).
4. **Outbox para notificaciones.** La notificación se escribe en la misma transacción
   que el turno; el envío es reintentable. Ver [ADR-0005](docs/adr/0005-outbox-notificaciones.md).
5. **PostgreSQL como fuente de verdad de la agenda.** Sin caché de disponibilidad que
   se desincronice; los índices y la constraint hacen el trabajo.

Más contexto en [`docs/adr/`](docs/adr/).

---

## API

API REST con envelope `{ data }` / `{ error: { code, message, details } }`, validación
Zod, guards por rol y códigos de error estables.

| Método   | Ruta                          | Auth                    | Descripción                                       |
| -------- | ----------------------------- | ----------------------- | ------------------------------------------------- |
| `GET`    | `/api/health`                 | Público                 | Estado del servicio y de la base                  |
| `POST`   | `/api/auth/register`          | Público                 | Alta de cliente + sesión                          |
| `POST`   | `/api/auth/login`             | Público                 | Inicio de sesión                                  |
| `POST`   | `/api/auth/logout`            | Público                 | Cierre de sesión                                  |
| `GET`    | `/api/auth/me`                | Público                 | Usuario actual o `null`                           |
| `GET`    | `/api/services`               | Público                 | Servicios activos                                 |
| `POST`   | `/api/services`               | ADMIN                   | Crear servicio                                    |
| `PATCH`  | `/api/services/:id`           | ADMIN                   | Editar servicio                                   |
| `DELETE` | `/api/services/:id`           | ADMIN                   | Archivar (soft delete)                            |
| `GET`    | `/api/staff`                  | Público                 | Profesionales activos y sus servicios             |
| `POST`   | `/api/staff`                  | ADMIN                   | Crear profesional                                 |
| `GET`    | `/api/availability`           | Público                 | Horarios libres por servicio, fecha y profesional |
| `GET`    | `/api/appointments`           | Sesión                  | Turnos según rol                                  |
| `POST`   | `/api/appointments`           | Sesión                  | Reservar                                          |
| `PATCH`  | `/api/appointments/:id`       | Sesión                  | Cambiar estado / cancelar                         |
| `POST`   | `/api/notifications/dispatch` | ADMIN o `x-cron-secret` | Procesar outbox                                   |

Ejemplos completos, códigos de error y reglas de negocio:
[`docs/API.md`](docs/API.md).

---

## Deploy en AWS

La carpeta [`infra/terraform`](infra/terraform) define una arquitectura productiva:

- VPC con subredes públicas/privadas y NAT.
- RDS PostgreSQL 16 privado con backups y cifrado.
- ECR para imágenes, ECS Fargate para la app y una tarea one-off de migraciones.
- ALB con healthcheck, autoescalado por CPU/requests y logs en CloudWatch.
- Secrets Manager para `DATABASE_URL`, `AUTH_SECRET` y `CRON_SECRET`.
- Rol OIDC para que GitHub Actions despliegue sin credenciales estáticas.

El workflow [`.github/workflows/deploy-aws.yml`](.github/workflows/deploy-aws.yml)
construye la imagen, corre migraciones y actualiza el servicio. El pipeline de
[`ci.yml`](.github/workflows/ci.yml) valida lint, tipos, formato, tests,
E2E y el build de la imagen en cada push y pull request.

> ⚠️ **No se aplicó** en una cuenta real: requiere credenciales AWS y genera costos.
> La guía paso a paso, costos estimados y limpieza están en
> [`docs/DEPLOY-AWS.md`](docs/DEPLOY-AWS.md).

---

## Estructura del proyecto

```text
turnos-app/
├─ prisma/
│  ├─ schema.prisma              # modelo multi-rol + outbox + auditoría
│  ├─ migrations/                # SQL versionado (incluye constraint EXCLUDE)
│  └─ seed.ts                    # datos realistas para demo
├─ scripts/
│  └─ screenshots.ts             # capturas automáticas con Playwright
├─ src/
│  ├─ app/                       # App Router: páginas y Route Handlers
│  │  ├─ admin/                  # panel del equipo
│  │  ├─ api/                    # endpoints REST
│  │  ├─ book/                   # wizard de reserva
│  │  ├─ dashboard/              # agenda del cliente
│  │  └─ login/ · register/
│  ├─ proxy.ts                   # sesión + autorización por rol
│  ├─ components/                # design system y UI de producto
│  └─ lib/
│     ├─ availability.ts         # motor de disponibilidad (puro)
│     ├─ booking.ts              # creación y transiciones de turnos
│     ├─ auth/                   # jwt, password, session, guards
│     ├─ notifications.ts        # outbox + Resend
│     ├─ stats.ts · audit.ts
│     └─ env.ts · validation.ts · http.ts
├─ tests/
│  ├─ unit/                      # disponibilidad, validación, auth
│  ├─ integration/               # PostgreSQL real + constraint
│  ├─ e2e/                       # Playwright
│  └─ helpers/fixtures.ts
├─ infra/terraform/              # VPC, RDS, ECR, ECS, ALB, S3, IAM
├─ docs/                         # arquitectura, API, deploy, runbook, ADRs
├─ Dockerfile                    # multi-stage standalone
└─ docker-compose.yml            # Postgres + app opcional
```

---

## Roadmap

- [ ] Pagos online (Mercado Pago / Stripe) con seña.
- [ ] Recordatorios 24 h antes vía EventBridge + outbox.
- [ ] Sincronización con Google Calendar.
- [ ] Multi-sucursal / multi-tenant con aislamiento por `tenantId`.
- [ ] Reagendamiento en un clic.
- [ ] Panel de métricas con series temporales.
- [ ] Recuperación de contraseña por email.

---

## Licencia

MIT. Ver [`LICENSE`](LICENSE).

Hecho con foco en **corrección bajo concurrencia**, **experiencia de uso** y
**operabilidad**. Si te sirve como referencia, dejá una ⭐.
