# ADR-0002 · PostgreSQL + Prisma como fuente de verdad

- **Estado:** aceptado
- **Fecha:** 2026-11-13

## Contexto

Una agenda de turnos necesita integridad temporal: dos reservas del mismo profesional
no pueden solaparse. Además, el modelo incluye roles, servicios con buffers, horarios,
ausencias y auditoría.

## Decisión

Usar **PostgreSQL 16** con **Prisma 6**:

- Rangos `tstzrange` y constraint `EXCLUDE USING gist` para impedir solapamientos.
- `btree_gist` para combinar igualdad de `staffId` con solapamiento de rango.
- Migraciones SQL versionadas en `prisma/migrations/`.
- Transacciones con aislamiento `Serializable` para el alta de turnos.

## Consecuencias

**Positivas**

- La base garantiza la regla más crítica incluso ante bugs o scripts.
- Prisma da tipos generados, consultas seguras y migraciones reproducibles.
- PostgreSQL es estándar en AWS (RDS), CI y Docker.

**Negativas**

- La constraint requiere SQL manual en la migración; no se expresa en el schema de
  Prisma.
- `SERIALIZABLE` puede producir reintentos (`P2034`), manejados con backoff.
- Se depende de una característica específica de PostgreSQL (no portable a MySQL).

## Alternativas consideradas

- **SQLite:** no soporta exclusion constraints ni concurrencia realista.
- **MongoDB:** sin garantías transaccionales de rango; habría que implementar locks en
  la aplicación.
- **MySQL:** sin `EXCLUDE USING gist`.

## Referencias

- `prisma/schema.prisma`
- `prisma/migrations/20261113224900_booking_overlap_guard/migration.sql`
- `src/lib/booking.ts`
