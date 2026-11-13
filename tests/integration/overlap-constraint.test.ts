import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays, addMinutes } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import {
  cleanupBookingFixture,
  createBookingFixture,
  type BookingFixture,
} from "../helpers/fixtures";

const TZ = "America/Argentina/Buenos_Aires";
const DAY_KEY = formatInTimeZone(addDays(new Date(), 20), TZ, "yyyy-MM-dd");

function at(time: string) {
  return fromZonedTime(`${DAY_KEY}T${time}:00`, TZ);
}

type InsertInput = {
  staffId: string;
  clientId: string;
  serviceId: string;
  start: string;
  durationMin: number;
  bufferBeforeMin?: number;
  bufferAfterMin?: number;
  status?: "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
};

async function insertRawAppointment(fixture: BookingFixture, input: InsertInput) {
  const startsAt = at(input.start);
  const endsAt = addMinutes(startsAt, input.durationMin);
  return prisma.appointment.create({
    data: {
      serviceId: input.serviceId,
      staffId: input.staffId,
      clientId: input.clientId,
      createdById: input.clientId,
      startsAt,
      endsAt,
      blockedStartsAt: addMinutes(startsAt, -(input.bufferBeforeMin ?? 0)),
      blockedEndsAt: addMinutes(endsAt, input.bufferAfterMin ?? 0),
      priceCents: fixture.service.priceCents,
      status: input.status ?? "CONFIRMED",
    },
  });
}

async function expectConstraintViolation(promise: Promise<unknown>) {
  let error: unknown;
  try {
    await promise;
  } catch (caught) {
    error = caught;
  }

  expect(error).toBeDefined();
  const code = (error as { code?: string }).code ?? "";
  const message = error instanceof Error ? error.message : "";
  expect(`${code} ${message}`).toMatch(/appointment_no_overlap|P2004|23P01/);
}

describe("constraint appointment_no_overlap (PostgreSQL)", () => {
  let fixture: BookingFixture;

  beforeAll(async () => {
    fixture = await createBookingFixture({
      durationMin: 30,
      bufferBeforeMin: 15,
      bufferAfterMin: 15,
    });
  });

  afterAll(async () => {
    await cleanupBookingFixture(fixture);
  });

  it("rechaza turnos que se pisan en el mismo profesional", async () => {
    await insertRawAppointment(fixture, {
      staffId: fixture.staff.id,
      clientId: fixture.clientUser.id,
      serviceId: fixture.service.id,
      start: "10:00",
      durationMin: 30,
      bufferBeforeMin: 15,
      bufferAfterMin: 15,
    });

    await expectConstraintViolation(
      insertRawAppointment(fixture, {
        staffId: fixture.staff.id,
        clientId: fixture.otherClient.id,
        serviceId: fixture.service.id,
        start: "10:30",
        durationMin: 30,
        bufferBeforeMin: 15,
        bufferAfterMin: 15,
      }),
    );
  });

  it("respeta los buffers de limpieza entre turnos", async () => {
    // El turno de 10:00 con buffer deja bloqueado hasta 10:45.
    await expectConstraintViolation(
      insertRawAppointment(fixture, {
        staffId: fixture.staff.id,
        clientId: fixture.otherClient.id,
        serviceId: fixture.service.id,
        start: "10:30",
        durationMin: 30,
        bufferBeforeMin: 0,
        bufferAfterMin: 0,
      }),
    );
  });

  it("permite turnos consecutivos cuando los buffers no se tocan", async () => {
    const appointment = await insertRawAppointment(fixture, {
      staffId: fixture.staff.id,
      clientId: fixture.otherClient.id,
      serviceId: fixture.service.id,
      start: "11:00",
      durationMin: 30,
      bufferBeforeMin: 15,
      bufferAfterMin: 15,
    });

    expect(appointment.status).toBe("CONFIRMED");
  });

  it("permite el mismo horario para profesionales distintos", async () => {
    const second = await createBookingFixture({ durationMin: 30 });

    try {
      const first = await insertRawAppointment(fixture, {
        staffId: fixture.staff.id,
        clientId: fixture.clientUser.id,
        serviceId: fixture.service.id,
        start: "15:00",
        durationMin: 30,
      });
      const other = await insertRawAppointment(second, {
        staffId: second.staff.id,
        clientId: second.clientUser.id,
        serviceId: second.service.id,
        start: "15:00",
        durationMin: 30,
      });

      expect(first.staffId).not.toBe(other.staffId);
    } finally {
      await cleanupBookingFixture(second);
    }
  });

  it("no bloquea horarios de turnos cancelados", async () => {
    const cancelled = await insertRawAppointment(fixture, {
      staffId: fixture.staff.id,
      clientId: fixture.clientUser.id,
      serviceId: fixture.service.id,
      start: "16:00",
      durationMin: 30,
      status: "CANCELLED",
    });

    const replacement = await insertRawAppointment(fixture, {
      staffId: fixture.staff.id,
      clientId: fixture.otherClient.id,
      serviceId: fixture.service.id,
      start: "16:00",
      durationMin: 30,
    });

    expect(cancelled.status).toBe("CANCELLED");
    expect(replacement.status).toBe("CONFIRMED");
  });
});
