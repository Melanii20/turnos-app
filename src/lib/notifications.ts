import "server-only";
import type { Appointment, Prisma, Service, StaffProfile, User } from "@prisma/client";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

type Db = Prisma.TransactionClient | typeof prisma;

export type NotificationKind = "created" | "confirmed" | "cancelled";

type AppointmentForEmail = Appointment & {
  service: Pick<Service, "name">;
  staff: { user: Pick<User, "name"> };
  client: Pick<User, "name" | "email">;
};

function buildMessage(appointment: AppointmentForEmail, kind: NotificationKind) {
  const when = new Intl.DateTimeFormat("es-AR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: process.env.BUSINESS_TIMEZONE ?? "America/Argentina/Buenos_Aires",
  }).format(appointment.startsAt);

  switch (kind) {
    case "created":
      return {
        subject: `Reserva recibida: ${appointment.service.name}`,
        body: `Hola ${appointment.client.name}, recibimos tu reserva de ${appointment.service.name} con ${appointment.staff.user.name} para el ${when}. Te avisaremos cuando esté confirmada.`,
      };
    case "confirmed":
      return {
        subject: `Turno confirmado: ${appointment.service.name}`,
        body: `Hola ${appointment.client.name}, tu turno de ${appointment.service.name} con ${appointment.staff.user.name} quedó confirmado para el ${when}. ¡Te esperamos!`,
      };
    case "cancelled":
      return {
        subject: `Turno cancelado: ${appointment.service.name}`,
        body: `Hola ${appointment.client.name}, tu turno del ${when} fue cancelado. Podés reservar otro horario cuando quieras.`,
      };
  }
}

/**
 * Patrón outbox: la notificación se persiste en la misma transacción que el
 * turno. Un worker (o el dispatcher de abajo) la envía después. Así nunca se
 * pierde un aviso si el proveedor de email falla.
 */
export async function queueAppointmentNotification(
  db: Db,
  appointment: AppointmentForEmail,
  kind: NotificationKind,
) {
  const { subject, body } = buildMessage(appointment, kind);
  return db.notification.create({
    data: {
      appointmentId: appointment.id,
      to: appointment.client.email,
      subject,
      body,
      status: "PENDING",
    },
  });
}

type DeliveryResult = { ok: boolean; transport: "resend" | "console"; error?: string };

async function deliver(notification: {
  to: string;
  subject: string;
  body: string;
}): Promise<DeliveryResult> {
  if (!env.RESEND_API_KEY) {
    logger.info("email.console", {
      to: notification.to,
      subject: notification.subject,
    });
    return { ok: true, transport: "console" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: notification.to,
        subject: notification.subject,
        text: notification.body,
      }),
    });
    if (!response.ok) {
      return { ok: false, transport: "resend", error: `HTTP ${response.status}` };
    }
    return { ok: true, transport: "resend" };
  } catch (error) {
    return {
      ok: false,
      transport: "resend",
      error: error instanceof Error ? error.message : "unknown",
    };
  }
}

/** Procesa la cola de notificaciones pendientes. Idempotente y reintentable. */
export async function dispatchPendingNotifications(limit = 20) {
  const pending = await prisma.notification.findMany({
    where: { status: "PENDING", attempts: { lt: 5 } },
    orderBy: { createdAt: "asc" },
    take: limit,
  });

  let sent = 0;
  for (const notification of pending) {
    const result = await deliver(notification);
    await prisma.notification.update({
      where: { id: notification.id },
      data: {
        attempts: { increment: 1 },
        status: result.ok ? "SENT" : "FAILED",
        sentAt: result.ok ? new Date() : null,
        lastError: result.ok ? null : result.error,
      },
    });
    if (result.ok) sent += 1;
  }

  return { processed: pending.length, sent };
}
