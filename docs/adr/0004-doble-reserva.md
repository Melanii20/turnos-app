# ADR-0004 · Tres capas contra la doble reserva

- **Estado:** aceptado
- **Fecha:** 2026-11-13

## Contexto

El riesgo más caro del producto es que dos clientes reserven el mismo horario. Una
validación en la aplicación no alcanza: dos requests concurrentes pueden leer “libre” al
mismo tiempo y ambas escribir.

## Decisión

Defender en tres capas independientes:

1. **Dominio** (`isSlotBookable`): recalcula la grilla con horarios, buffers, ausencias,
   lead time y turnos activos.
2. **Transacción `SERIALIZABLE`** (`createAppointment`): re-chequea solapamiento e
   inserta en la misma transacción. Reintenta hasta 3 veces si PostgreSQL aborta por
   conflicto de serialización (`P2034`).
3. **Constraint `EXCLUDE USING gist`** (`appointment_no_overlap`): última barrera en la
   base, sobre `tstzrange(blockedStartsAt, blockedEndsAt)` y `staffId`, solo para turnos
   `PENDING`/`CONFIRMED`.

## Consecuencias

**Positivas**

- La regla se cumple incluso si un script, una migración o un bug saltea la app.
- Mensajes de error claros en la mayoría de los casos (capa 1 y 2).
- Los tests de integración prueban la constraint real insertando solapamientos directos.

**Negativas**

- Mayor complejidad y una migración SQL específica de PostgreSQL.
- Reintentos y transacciones serializables tienen costo bajo alta concurrencia.
- Los buffers deben persistirse (`blockedStartsAt/blockedEndsAt`) para que la constraint
  los considere.

## Alternativas consideradas

- **Solo validación en app:** vulnerable a carreras.
- **Lock distribuido (Redis):** agrega infraestructura y no protege escrituras directas.
- **`SELECT ... FOR UPDATE`:** funciona, pero requiere lock explícito y no cubre inserts
  de otros caminos.

## Referencias

- `src/lib/booking.ts`
- `src/lib/availability.ts`
- `tests/integration/booking-flow.test.ts`
- `tests/integration/overlap-constraint.test.ts`
