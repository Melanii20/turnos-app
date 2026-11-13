import type { AppointmentStatus } from "@prisma/client";

export const statusMeta: Record<
  AppointmentStatus,
  { label: string; tone: "warning" | "success" | "info" | "danger" | "neutral" }
> = {
  PENDING: { label: "Pendiente", tone: "warning" },
  CONFIRMED: { label: "Confirmado", tone: "success" },
  COMPLETED: { label: "Completado", tone: "info" },
  CANCELLED: { label: "Cancelado", tone: "danger" },
  NO_SHOW: { label: "No asistió", tone: "neutral" },
};
