import { z } from "zod";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(5, "Email inválido")
  .max(160)
  .refine((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "Email inválido");

const password = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .max(72, "La contraseña es demasiado larga")
  .refine((value) => /[a-zA-Z]/.test(value), "Debe incluir al menos una letra")
  .refine((value) => /\d/.test(value), "Debe incluir al menos un número");

const isoDate = z
  .string()
  .min(1)
  .refine((value) => !Number.isNaN(Date.parse(value)), "Fecha inválida")
  .transform((value) => new Date(value));

const hexColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Color inválido (formato #RRGGBB)");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Ingresá tu nombre").max(80),
  email,
  password,
  phone: z.string().trim().max(30).optional().or(z.literal("")),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Ingresá tu contraseña").max(72),
});

export const createAppointmentSchema = z.object({
  serviceId: z.string().min(1, "Elegí un servicio"),
  staffId: z.string().min(1).optional(),
  startsAt: isoDate,
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  clientId: z.string().min(1).optional(),
});

export const updateStatusSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"]),
  reason: z.string().trim().max(300).optional(),
});

export const serviceSchema = z.object({
  name: z.string().trim().min(2, "Nombre demasiado corto").max(80),
  description: z.string().trim().min(10, "Agregá una descripción").max(400),
  durationMin: z.coerce.number().int().min(5).max(480),
  bufferBeforeMin: z.coerce.number().int().min(0).max(60).default(0),
  bufferAfterMin: z.coerce.number().int().min(0).max(60).default(0),
  priceCents: z.coerce.number().int().min(0).max(100_000_000),
  color: hexColor.default("#0f766e"),
  isActive: z.boolean().default(true),
});

export const staffSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  password: password.optional(),
  title: z.string().trim().min(2).max(80),
  bio: z.string().trim().max(400).optional().or(z.literal("")),
  color: hexColor.default("#0f766e"),
  serviceIds: z.array(z.string().min(1)).min(1, "Asigná al menos un servicio"),
});

export const availabilityQuerySchema = z.object({
  serviceId: z.string().min(1, "serviceId es obligatorio"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha: YYYY-MM-DD"),
  staffId: z.string().min(1).optional(),
});

export const listAppointmentsQuerySchema = z.object({
  status: z
    .enum(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"])
    .optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateAppointmentBody = z.infer<typeof createAppointmentSchema>;
export type ServiceInput = z.infer<typeof serviceSchema>;
export type StaffInput = z.infer<typeof staffSchema>;
