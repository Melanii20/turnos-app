import "server-only";
import { addMinutes } from "date-fns";
import { Prisma, type AppointmentStatus } from "@prisma/client";
import { businessConfig } from "@/lib/config";
import { AppError, ErrorCodes } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { recordAudit } from "@/lib/audit";
import {
  queueAppointmentNotification,
  dispatchPendingNotifications,
} from "@/lib/notifications";
import { isSlotBookable } from "@/lib/availability";
import type { SessionUser } from "@/lib/auth/jwt";

const appointmentInclude = {
  service: true,
  staff: { include: { user: { select: { id: true, name: true, email: true } } } },
  client: { select: { id: true, name: true, email: true, phone: true } },
} satisfies Prisma.AppointmentInclude;

export type AppointmentWithRelations = Prisma.AppointmentGetPayload<{
  include: typeof appointmentInclude;
}>;

export type CreateAppointmentInput = {
  clientId: string;
  serviceId: string;
  staffId?: string;
  startsAt: Date;
  notes?: string;
  createdById: string;
  ip?: string;
};

const MAX_TX_ATTEMPTS = 3;

function isTransactionConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
}

/**
 * Crea una reserva.
 *
 * Defensas en capas:
 *  1. Validación de dominio: el horario debe existir en la grilla de
 *     disponibilidad (horario laboral, buffers, ausencias, lead time).
 *  2. Transacción SERIALIZABLE con re-chequeo de solapamiento.
 *  3. Constraint EXCLUDE en PostgreSQL como última barrera ante carreras.
 */
export async function createAppointment(
  input: CreateAppointmentInput,
): Promise<AppointmentWithRelations> {
  const service = await prisma.service.findUnique({ where: { id: input.serviceId } });
  if (!service || !service.isActive) {
    throw new AppError(ErrorCodes.NOT_FOUND, "Servicio no disponible", 404);
  }

  if (Number.isNaN(input.startsAt.getTime())) {
    throw new AppError(ErrorCodes.VALIDATION_ERROR, "Fecha y hora inválidas", 422);
  }

  const client = await prisma.user.findFirst({
    where: { id: input.clientId, isActive: true },
    select: { id: true },
  });
  if (!client) {
    throw new AppError(ErrorCodes.NOT_FOUND, "Cliente no encontrado", 404);
  }

  let staffId = input.staffId;

  if (staffId) {
    const staff = await prisma.staffProfile.findFirst({
      where: {
        id: staffId,
        isActive: true,
        services: { some: { serviceId: service.id } },
      },
      select: { id: true },
    });
    if (!staff) {
      throw new AppError(
        ErrorCodes.NOT_FOUND,
        "El profesional no realiza ese servicio",
        404,
      );
    }
  } else {
    const candidates = await prisma.staffProfile.findMany({
      where: { isActive: true, services: { some: { serviceId: service.id } } },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });
    for (const candidate of candidates) {
      if (
        await isSlotBookable({ service, staffId: candidate.id, startsAt: input.startsAt })
      ) {
        staffId = candidate.id;
        break;
      }
    }
    if (!staffId) {
      throw new AppError(
        ErrorCodes.SLOT_UNAVAILABLE,
        "No hay profesionales disponibles en ese horario",
        409,
      );
    }
  }

  const bookable = await isSlotBookable({
    service,
    staffId,
    startsAt: input.startsAt,
  });
  if (!bookable) {
    throw new AppError(
      ErrorCodes.SLOT_UNAVAILABLE,
      "Ese horario ya no está disponible. Elegí otro.",
      409,
    );
  }

  const endsAt = addMinutes(input.startsAt, service.durationMin);
  const blockedStartsAt = addMinutes(input.startsAt, -service.bufferBeforeMin);
  const blockedEndsAt = addMinutes(endsAt, service.bufferAfterMin);

  for (let attempt = 1; attempt <= MAX_TX_ATTEMPTS; attempt++) {
    try {
      const appointment = await prisma.$transaction(
        async (tx) => {
          const conflict = await tx.appointment.findFirst({
            where: {
              staffId,
              status: { in: ["PENDING", "CONFIRMED"] },
              blockedStartsAt: { lt: blockedEndsAt },
              blockedEndsAt: { gt: blockedStartsAt },
            },
            select: { id: true },
          });

          if (conflict) {
            throw new AppError(
              ErrorCodes.SLOT_TAKEN,
              "Ese horario acaba de ser reservado. Elegí otro.",
              409,
            );
          }

          const created = await tx.appointment.create({
            data: {
              serviceId: service.id,
              staffId: staffId!,
              clientId: client.id,
              createdById: input.createdById,
              startsAt: input.startsAt,
              endsAt,
              blockedStartsAt,
              blockedEndsAt,
              priceCents: service.priceCents,
              notes: input.notes?.trim() || null,
              status: "CONFIRMED",
            },
            include: appointmentInclude,
          });

          await recordAudit(tx, {
            actorId: input.createdById,
            action: "appointment.created",
            entity: "Appointment",
            entityId: created.id,
            metadata: {
              serviceId: service.id,
              staffId,
              startsAt: input.startsAt.toISOString(),
            },
            ip: input.ip,
          });

          await queueAppointmentNotification(tx, created, "created");

          return created;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      await dispatchPendingNotifications().catch((error) =>
        logger.warn("notification.dispatch.failed", { error }),
      );

      return appointment;
    } catch (error) {
      if (isTransactionConflict(error) && attempt < MAX_TX_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, 25 * attempt));
        continue;
      }
      throw error;
    }
  }

  throw new AppError(
    ErrorCodes.CONFLICT,
    "No pudimos completar la reserva por concurrencia. Reintentá.",
    409,
  );
}

const ALLOWED_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED", "NO_SHOW"],
  CONFIRMED: ["COMPLETED", "CANCELLED", "NO_SHOW"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

export async function updateAppointmentStatus(params: {
  appointmentId: string;
  status: AppointmentStatus;
  actor: SessionUser;
  reason?: string;
  ip?: string;
}): Promise<AppointmentWithRelations> {
  const { appointmentId, status, actor, reason, ip } = params;

  const current = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: appointmentInclude,
  });
  if (!current) {
    throw new AppError(ErrorCodes.NOT_FOUND, "Turno no encontrado", 404);
  }

  const isOwner = current.clientId === actor.id;
  const isStaff = actor.role === "ADMIN" || actor.role === "STAFF";

  if (!isStaff && !isOwner) {
    throw new AppError(ErrorCodes.FORBIDDEN, "No podés modificar este turno", 403);
  }
  if (!isStaff && status !== "CANCELLED") {
    throw new AppError(ErrorCodes.FORBIDDEN, "Solo podés cancelar tu turno", 403);
  }

  if (!ALLOWED_TRANSITIONS[current.status].includes(status)) {
    throw new AppError(
      ErrorCodes.CONFLICT,
      `No se puede pasar de ${current.status} a ${status}`,
      409,
    );
  }

  if (!isStaff && status === "CANCELLED") {
    const minutesUntil = (current.startsAt.getTime() - Date.now()) / (60 * 1000);
    if (minutesUntil < businessConfig.cancellationWindowMinutes) {
      throw new AppError(
        ErrorCodes.CONFLICT,
        `Solo podés cancelar hasta ${businessConfig.cancellationWindowMinutes} minutos antes del turno.`,
        409,
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const appointment = await tx.appointment.update({
      where: { id: appointmentId },
      data: {
        status,
        cancellationReason: status === "CANCELLED" ? reason?.trim() || null : null,
      },
      include: appointmentInclude,
    });

    await recordAudit(tx, {
      actorId: actor.id,
      action: `appointment.${status.toLowerCase()}`,
      entity: "Appointment",
      entityId: appointment.id,
      metadata: { previousStatus: current.status, reason: reason ?? null },
      ip,
    });

    if (status === "CONFIRMED" || status === "CANCELLED") {
      await queueAppointmentNotification(
        tx,
        appointment,
        status === "CONFIRMED" ? "confirmed" : "cancelled",
      );
    }

    return appointment;
  });

  await dispatchPendingNotifications().catch((error) =>
    logger.warn("notification.dispatch.failed", { error }),
  );

  return updated;
}
