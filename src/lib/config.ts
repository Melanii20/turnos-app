import "server-only";
import { env } from "@/lib/env";

/**
 * Configuración de negocio. Se mantiene separada de `env` para que el resto
 * del dominio no dependa de detalles de infraestructura.
 */
export const businessConfig = {
  name: process.env.NEXT_PUBLIC_BUSINESS_NAME ?? "Aurea Studio",
  timezone: env.BUSINESS_TIMEZONE,
  slotMinutes: env.BOOKING_SLOT_MINUTES,
  minLeadMinutes: env.BOOKING_MIN_LEAD_MINUTES,
  maxDaysAhead: env.BOOKING_MAX_DAYS_AHEAD,
  /** Un cliente puede cancelar sin costo hasta N minutos antes. */
  cancellationWindowMinutes: 120,
} as const;

export type BusinessConfig = typeof businessConfig;
