import "server-only";
import { z } from "zod";

const booleanish = z
  .string()
  .optional()
  .transform((v) => v === "true" || v === "1");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL es obligatoria"),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET debe tener al menos 32 caracteres"),
  AUTH_COOKIE_NAME: z.string().default("aurea_session"),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  BUSINESS_TIMEZONE: z.string().default("America/Argentina/Buenos_Aires"),
  BOOKING_SLOT_MINUTES: z.coerce.number().int().min(5).max(60).default(15),
  BOOKING_MIN_LEAD_MINUTES: z.coerce.number().int().min(0).default(120),
  BOOKING_MAX_DAYS_AHEAD: z.coerce.number().int().min(1).max(365).default(60),
  RESEND_API_KEY: z.string().optional().default(""),
  EMAIL_FROM: z.string().default("turnos@aurea.studio"),
  UPSTASH_REDIS_REST_URL: z.string().optional().default(""),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional().default(""),
  CRON_SECRET: z.string().optional().default(""),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  SKIP_ENV_VALIDATION: booleanish,
});

function loadEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Variables de entorno inválidas:\n${details}`);
  }
  return parsed.data;
}

export const env = loadEnv();

export const isProduction = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";
