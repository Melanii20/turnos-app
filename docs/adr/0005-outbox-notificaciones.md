# ADR-0005 · Outbox para notificaciones por email

- **Estado:** aceptado
- **Fecha:** 2026-11-13

## Contexto

Cada reserva, confirmación o cancelación genera un email. Enviarlo dentro de la
transacción del turno acopla la disponibilidad a la latencia y a la disponibilidad de un
proveedor externo. Si el email falla, no debería fallar la reserva; si la reserva falla,
no debería enviarse el email.

## Decisión

Aplicar el patrón **transactional outbox**:

1. La notificación se inserta en la tabla `Notification` dentro de la misma transacción
   que crea o cambia el turno.
2. Un dispatcher (`dispatchPendingNotifications`) procesa pendientes después del commit.
3. Sin `RESEND_API_KEY`, el transporte es consola (desarrollo/tests).
4. Con Resend, los fallos se registran (`status = FAILED`, `attempts`, `lastError`) y se
   reintentan hasta 5 veces.
5. Un cron externo puede invocar `POST /api/notifications/dispatch` con `x-cron-secret`.

## Consecuencias

**Positivas**

- Nunca se pierde un aviso por un fallo temporal del proveedor.
- La reserva no depende de la latencia de Resend.
- La cola es observable y reintentable.
- Fácil de testear: se verifica la fila creada, no un mock de email.

**Negativas**

- El envío es eventualmente consistente (segundos o hasta el próximo cron).
- Requiere un dispatcher y monitoreo de la cola.
- Hay que limpiar/archivar notificaciones antiguas.

## Alternativas consideradas

- **Envío inline:** simple, pero acopla y pierde avisos si falla.
- **Cola dedicada (SQS + worker):** más robusta a escala, pero agrega infraestructura
  innecesaria para este tamaño. La tabla funciona como cola durable.

## Referencias

- `src/lib/notifications.ts`
- `src/app/api/notifications/dispatch/route.ts`
- `prisma/schema.prisma` (`Notification`)
