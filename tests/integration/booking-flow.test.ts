import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays, addMinutes } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import type { SessionUser } from "@/lib/auth/jwt";
import { getAvailability } from "@/lib/availability";
import { createAppointment, updateAppointmentStatus } from "@/lib/booking";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import {
  addWorkingHours,
  cleanupBookingFixture,
  createBookingFixture,
  type BookingFixture,
} from "../helpers/fixtures";

const TZ = "America/Argentina/Buenos_Aires";
const DAY_KEY = formatInTimeZone(addDays(new Date(), 14), TZ, "yyyy-MM-dd");
const WEEKDAY = new Date(`${DAY_KEY}T12:00:00Z`).getUTCDay();

function at(time: string) {
  return fromZonedTime(`${DAY_KEY}T${time}:00`, TZ);
}

function asUser(user: {
  id: string;
  email: string;
  name: string;
  role: string;
}): SessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as SessionUser["role"],
  };
}

describe("flujo de reservas (integración)", () => {
  let fixture: BookingFixture;

  beforeAll(async () => {
    fixture = await createBookingFixture();
    await addWorkingHours(fixture.staff.id, WEEKDAY, 9 * 60, 18 * 60);
  });

  afterAll(async () => {
    await cleanupBookingFixture(fixture);
  });

  it("la disponibilidad incluye los horarios libres del profesional", async () => {
    const availability = await getAvailability({
      serviceId: fixture.service.id,
      staffId: fixture.staff.id,
      date: DAY_KEY,
    });

    expect(availability.timezone).toBe(TZ);
    expect(availability.staff).toHaveLength(1);

    const labels = availability.staff[0]?.slots.map((slot) => slot.label);
    expect(labels).toContain("10:00");
    expect(labels).toContain("14:00");
    expect(labels).toContain("17:00");
  });

  it("crea una reserva confirmada, audita y encola la notificación", async () => {
    const appointment = await createAppointment({
      clientId: fixture.clientUser.id,
      serviceId: fixture.service.id,
      staffId: fixture.staff.id,
      startsAt: at("10:00"),
      notes: "Primera visita",
      createdById: fixture.clientUser.id,
    });

    expect(appointment.status).toBe("CONFIRMED");
    expect(appointment.startsAt.toISOString()).toBe(at("10:00").toISOString());
    expect(appointment.endsAt.toISOString()).toBe(at("11:00").toISOString());
    expect(appointment.priceCents).toBe(fixture.service.priceCents);
    expect(appointment.notes).toBe("Primera visita");

    const audit = await prisma.auditLog.findFirst({
      where: { entityId: appointment.id, action: "appointment.created" },
    });
    expect(audit).not.toBeNull();
    expect(audit?.actorId).toBe(fixture.clientUser.id);

    const notification = await prisma.notification.findFirst({
      where: { appointmentId: appointment.id },
    });
    expect(notification).not.toBeNull();
    // Sin RESEND_API_KEY el transporte es consola y la notificación se marca SENT.
    expect(notification?.status).toBe("SENT");
    expect(notification?.to).toBe(fixture.clientUser.email);
  });

  it("deja de ofrecer el horario ya reservado", async () => {
    const availability = await getAvailability({
      serviceId: fixture.service.id,
      staffId: fixture.staff.id,
      date: DAY_KEY,
    });

    const labels = availability.staff[0]?.slots.map((slot) => slot.label);
    expect(labels).not.toContain("10:00");
    expect(labels).not.toContain("10:30");
    expect(labels).toContain("11:00");
  });

  it("rechaza una segunda reserva en el mismo horario", async () => {
    await expect(
      createAppointment({
        clientId: fixture.otherClient.id,
        serviceId: fixture.service.id,
        staffId: fixture.staff.id,
        startsAt: at("10:00"),
        createdById: fixture.otherClient.id,
      }),
    ).rejects.toMatchObject({ code: "SLOT_UNAVAILABLE", status: 409 });
  });

  it("la constraint EXCLUDE de PostgreSQL bloquea solapamientos aunque se saltee el dominio", async () => {
    let error: unknown;

    try {
      await prisma.appointment.create({
        data: {
          serviceId: fixture.service.id,
          staffId: fixture.staff.id,
          clientId: fixture.clientUser.id,
          createdById: fixture.clientUser.id,
          startsAt: at("10:30"),
          endsAt: at("11:30"),
          blockedStartsAt: at("10:30"),
          blockedEndsAt: at("11:30"),
          priceCents: fixture.service.priceCents,
          status: "CONFIRMED",
        },
      });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeDefined();
    const code = (error as { code?: string }).code ?? "";
    const message = error instanceof Error ? error.message : "";
    expect(`${code} ${message}`).toMatch(/appointment_no_overlap|P2004|23P01/);
  });

  it("permite al staff completar un turno y bloquea transiciones inválidas", async () => {
    const appointment = await createAppointment({
      clientId: fixture.clientUser.id,
      serviceId: fixture.service.id,
      staffId: fixture.staff.id,
      startsAt: at("14:00"),
      createdById: fixture.adminUser.id,
    });

    const completed = await updateAppointmentStatus({
      appointmentId: appointment.id,
      status: "COMPLETED",
      actor: asUser(fixture.adminUser),
    });
    expect(completed.status).toBe("COMPLETED");

    await expect(
      updateAppointmentStatus({
        appointmentId: appointment.id,
        status: "CANCELLED",
        actor: asUser(fixture.adminUser),
      }),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
  });

  it("permite al cliente cancelar con más de 2 horas de anticipación", async () => {
    const appointment = await createAppointment({
      clientId: fixture.clientUser.id,
      serviceId: fixture.service.id,
      staffId: fixture.staff.id,
      startsAt: at("16:00"),
      createdById: fixture.clientUser.id,
    });

    const cancelled = await updateAppointmentStatus({
      appointmentId: appointment.id,
      status: "CANCELLED",
      actor: asUser(fixture.clientUser),
      reason: "Me surgió un viaje",
    });

    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelled.cancellationReason).toBe("Me surgió un viaje");

    const notification = await prisma.notification.findFirst({
      where: { appointmentId: appointment.id, subject: { contains: "cancelado" } },
    });
    expect(notification).not.toBeNull();
  });

  it("bloquea la cancelación del cliente dentro de las 2 horas previas", async () => {
    const startsAt = addMinutes(new Date(), 60);
    const appointment = await prisma.appointment.create({
      data: {
        serviceId: fixture.service.id,
        staffId: fixture.staff.id,
        clientId: fixture.clientUser.id,
        createdById: fixture.clientUser.id,
        startsAt,
        endsAt: addMinutes(startsAt, 60),
        blockedStartsAt: startsAt,
        blockedEndsAt: addMinutes(startsAt, 60),
        priceCents: fixture.service.priceCents,
        status: "CONFIRMED",
      },
    });

    await expect(
      updateAppointmentStatus({
        appointmentId: appointment.id,
        status: "CANCELLED",
        actor: asUser(fixture.clientUser),
      }),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
  });

  it("no permite que otro cliente modifique un turno ajeno", async () => {
    const appointment = await createAppointment({
      clientId: fixture.clientUser.id,
      serviceId: fixture.service.id,
      staffId: fixture.staff.id,
      startsAt: at("15:00"),
      createdById: fixture.adminUser.id,
    });

    await expect(
      updateAppointmentStatus({
        appointmentId: appointment.id,
        status: "CANCELLED",
        actor: asUser(fixture.otherClient),
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("lanza AppError de validación con fechas inexistentes", async () => {
    await expect(
      createAppointment({
        clientId: fixture.clientUser.id,
        serviceId: fixture.service.id,
        staffId: fixture.staff.id,
        startsAt: new Date("invalid"),
        createdById: fixture.clientUser.id,
      }),
    ).rejects.toBeInstanceOf(AppError);
  });
});
