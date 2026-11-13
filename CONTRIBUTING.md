# Contribuir

Gracias por el interés. Este proyecto es una demo de portfolio, pero las contribuciones
con criterio son bienvenidas.

---

## Setup

```bash
git clone https://github.com/<TU_USUARIO>/turnos-app.git
cd turnos-app
cp .env.example .env
docker compose up -d db
npm install
npm run db:deploy
npm run db:seed
npm run dev
```

Requisitos: Node.js 20.9+, Docker y npm 10+.

---

## Flujo de trabajo

1. Creá una rama desde `main`: `feat/nombre-corto`, `fix/...`, `docs/...`.
2. Hacé cambios chicos y enfocados.
3. Agregá o actualizá tests cuando cambie comportamiento.
4. Verificá localmente:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e   # requiere build previo
```

5. Abrí un Pull Request describiendo **qué** y **por qué**.

### Commits

Convención sugerida (Conventional Commits):

```text
feat: agregar reagendamiento de turnos
fix: corregir ventana de cancelación en zona horaria
docs: documentar constraint de solapamiento
test: cubrir buffers en disponibilidad
chore: actualizar dependencias
```

---

## Estándares de código

- TypeScript estricto; evitar `any` salvo en fronteras externas justificadas.
- Validar todo input con Zod en el borde HTTP.
- Las reglas de negocio van en `src/lib`, no en componentes ni handlers.
- Los componentes de UI no acceden a Prisma directamente.
- Errores esperables: `AppError` con código y status.
- Fechas: guardar en UTC; mostrar con `Intl`/`date-fns-tz` en la zona del negocio.
- Español para textos de producto y documentación; inglés para nombres de código.

---

## Tests

| Cambio                          | Test esperado                     |
| ------------------------------- | --------------------------------- |
| Disponibilidad / buffers        | `tests/unit/availability.test.ts` |
| Validaciones                    | `tests/unit/validation.test.ts`   |
| Auth / JWT / roles              | `tests/unit/auth.test.ts`         |
| Reservas / estados / constraint | `tests/integration/*`             |
| Flujo de usuario                | `tests/e2e/booking.spec.ts`       |

Para integración, creá `turnos_test` y aplicá migraciones:

```bash
docker exec aurea-db psql -U turnos -d postgres -c "CREATE DATABASE turnos_test"
$env:DATABASE_URL="postgresql://turnos:turnos_dev_password@localhost:5433/turnos_test?schema=public"
npx prisma migrate deploy
```

---

## Checklist del PR

- [ ] `npm run lint` sin errores.
- [ ] `npm run typecheck` sin errores.
- [ ] `npm test` en verde.
- [ ] `npm run build` en verde.
- [ ] Tests nuevos/actualizados si cambió comportamiento.
- [ ] Documentación actualizada (README, API, ADR si aplica).
- [ ] Sin secretos ni datos personales en el diff.
- [ ] Migraciones incluidas si cambió el schema.

---

## Migraciones

```bash
npm run db:migrate   # crea migración en desarrollo
```

- No editar migraciones ya aplicadas en `main`.
- Para constraints o SQL específico, revisar el SQL generado.
- En producción se aplican con `prisma migrate deploy` (nunca `migrate dev`).

---

## Reportes

- Bugs y mejoras: issue con pasos de reproducción y contexto.
- Vulnerabilidades: ver [`SECURITY.md`](SECURITY.md).
