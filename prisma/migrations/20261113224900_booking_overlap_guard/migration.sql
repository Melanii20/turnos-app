-- Protección de doble reserva a nivel de base de datos.
-- Dos turnos del mismo profesional no pueden solaparse en el tiempo
-- (incluyendo los buffers de preparación/limpieza del servicio).
-- Se implementa con una constraint de exclusión GiST sobre rangos de tiempo.
-- Requiere btree_gist para combinar la igualdad de staffId con el solapamiento.

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Appointment"
  ADD CONSTRAINT "appointment_blocked_range_valid"
  CHECK ("blockedEndsAt" > "blockedStartsAt");

ALTER TABLE "Appointment"
  ADD CONSTRAINT "appointment_no_overlap"
  EXCLUDE USING gist (
    "staffId" WITH =,
    tstzrange("blockedStartsAt", "blockedEndsAt") WITH &&
  )
  WHERE ("status" IN ('PENDING', 'CONFIRMED'));
