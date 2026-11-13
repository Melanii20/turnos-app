import "server-only";
import { addMinutes } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import type { Service } from "@prisma/client";
import { businessConfig } from "@/lib/config";
import { AppError, ErrorCodes } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export type Interval = { startsAt: Date; endsAt: Date };
export type WorkingWindow = { startMinute: number; endMinute: number };

export type SlotCandidate = { startsAt: Date; endsAt: Date };

export function intervalsOverlap(a: Interval, b: Interval): boolean {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

export function weekdayFromKey(dayKey: string): number {
  return new Date(`${dayKey}T12:00:00Z`).getUTCDay();
}

export function isValidDayKey(dayKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) return false;
  const parsed = new Date(`${dayKey}T12:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    formatInTimeZone(parsed, "UTC", "yyyy-MM-dd") === dayKey
  );
}

function zonedTime(dayKey: string, minutesFromMidnight: number, timezone: string): Date {
  const hours = Math.floor(minutesFromMidnight / 60);
  const minutes = minutesFromMidnight % 60;
  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  return fromZonedTime(`${dayKey}T${hh}:${mm}:00`, timezone);
}

/**
 * Motor de disponibilidad (función pura, testeable sin base de datos).
 *
 * Reglas:
 *  - Respeta los bloques horarios del profesional para ese día de la semana.
 *  - Respeta la duración del servicio y sus buffers.
 *  - Descarta horarios ocupados (turnos activos + ausencias).
 *  - Exige un lead time mínimo y un máximo de días a futuro.
 *  - Avanza en pasos de `slotMinutes` (grilla de 15 minutos por defecto).
 */
export function buildDaySlots(input: {
  dayKey: string;
  weekday: number;
  windows: WorkingWindow[];
  busy: Interval[];
  service: Pick<Service, "durationMin" | "bufferBeforeMin" | "bufferAfterMin">;
  slotMinutes: number;
  now: Date;
  minLeadMinutes: number;
  maxDaysAhead: number;
  timezone: string;
}): SlotCandidate[] {
  const {
    dayKey,
    weekday,
    windows,
    busy,
    service,
    slotMinutes,
    now,
    minLeadMinutes,
    maxDaysAhead,
    timezone,
  } = input;

  if (windows.length === 0) return [];

  const earliestStart = addMinutes(now, minLeadMinutes).getTime();
  const latestStart = addMinutes(now, maxDaysAhead * 24 * 60).getTime();
  const seen = new Set<number>();
  const slots: SlotCandidate[] = [];

  for (const window of windows) {
    const windowStart = zonedTime(dayKey, window.startMinute, timezone);
    const windowEnd = zonedTime(dayKey, window.endMinute, timezone);

    for (
      let cursor = windowStart;
      addMinutes(cursor, service.durationMin) <= windowEnd;
      cursor = addMinutes(cursor, slotMinutes)
    ) {
      const startsAt = cursor;
      const endsAt = addMinutes(startsAt, service.durationMin);

      if (startsAt.getTime() < earliestStart) continue;
      if (startsAt.getTime() > latestStart) continue;

      const blocked: Interval = {
        startsAt: addMinutes(startsAt, -service.bufferBeforeMin),
        endsAt: addMinutes(endsAt, service.bufferAfterMin),
      };

      if (busy.some((interval) => intervalsOverlap(blocked, interval))) continue;
      if (seen.has(startsAt.getTime())) continue;

      seen.add(startsAt.getTime());
      slots.push({ startsAt, endsAt });
    }
  }

  return slots.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

export type AvailabilitySlot = {
  startsAt: string;
  endsAt: string;
  label: string;
};

export type StaffAvailability = {
  staffId: string;
  name: string;
  title: string;
  color: string;
  slots: AvailabilitySlot[];
};

export type AvailabilityResult = {
  date: string;
  timezone: string;
  service: {
    id: string;
    name: string;
    durationMin: number;
    priceCents: number;
  };
  staff: StaffAvailability[];
};

export async function getAvailability(params: {
  serviceId: string;
  staffId?: string;
  date: string;
}): Promise<AvailabilityResult> {
  const { serviceId, staffId, date } = params;
  const tz = businessConfig.timezone;

  if (!isValidDayKey(date)) {
    throw new AppError(
      ErrorCodes.VALIDATION_ERROR,
      "Fecha inválida (usar YYYY-MM-DD)",
      422,
    );
  }

  const service = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!service || !service.isActive) {
    throw new AppError(ErrorCodes.NOT_FOUND, "Servicio no encontrado", 404);
  }

  const dayStart = fromZonedTime(`${date}T00:00:00`, tz);
  const dayEnd = fromZonedTime(`${date}T23:59:59.999`, tz);
  const weekday = weekdayFromKey(date);

  const staff = await prisma.staffProfile.findMany({
    where: {
      isActive: true,
      ...(staffId ? { id: staffId } : {}),
      services: { some: { serviceId } },
    },
    include: {
      user: { select: { name: true } },
      workingHours: { where: { weekday } },
    },
    orderBy: { createdAt: "asc" },
  });

  if (staff.length === 0) {
    return {
      date,
      timezone: tz,
      service: {
        id: service.id,
        name: service.name,
        durationMin: service.durationMin,
        priceCents: service.priceCents,
      },
      staff: [],
    };
  }

  const staffIds = staff.map((s) => s.id);

  const [appointments, timeOffs] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        staffId: { in: staffIds },
        status: { in: ["PENDING", "CONFIRMED"] },
        blockedStartsAt: { lt: dayEnd },
        blockedEndsAt: { gt: dayStart },
      },
      select: { staffId: true, blockedStartsAt: true, blockedEndsAt: true },
    }),
    prisma.timeOff.findMany({
      where: {
        staffId: { in: staffIds },
        startsAt: { lt: dayEnd },
        endsAt: { gt: dayStart },
      },
      select: { staffId: true, startsAt: true, endsAt: true },
    }),
  ]);

  const now = new Date();

  const result: StaffAvailability[] = staff.map((member) => {
    const busy: Interval[] = [
      ...appointments
        .filter((a) => a.staffId === member.id)
        .map((a) => ({ startsAt: a.blockedStartsAt, endsAt: a.blockedEndsAt })),
      ...timeOffs
        .filter((t) => t.staffId === member.id)
        .map((t) => ({ startsAt: t.startsAt, endsAt: t.endsAt })),
    ];

    const slots = buildDaySlots({
      dayKey: date,
      weekday,
      windows: member.workingHours.map((w) => ({
        startMinute: w.startMinute,
        endMinute: w.endMinute,
      })),
      busy,
      service,
      slotMinutes: businessConfig.slotMinutes,
      now,
      minLeadMinutes: businessConfig.minLeadMinutes,
      maxDaysAhead: businessConfig.maxDaysAhead,
      timezone: tz,
    });

    return {
      staffId: member.id,
      name: member.user.name,
      title: member.title,
      color: member.color,
      slots: slots.map((slot) => ({
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
        label: formatInTimeZone(slot.startsAt, tz, "HH:mm"),
      })),
    };
  });

  return {
    date,
    timezone: tz,
    service: {
      id: service.id,
      name: service.name,
      durationMin: service.durationMin,
      priceCents: service.priceCents,
    },
    staff: result,
  };
}

/** ¿El profesional puede tomar ese servicio exactamente a esa hora? */
export async function isSlotBookable(params: {
  service: Service;
  staffId: string;
  startsAt: Date;
}): Promise<boolean> {
  const tz = businessConfig.timezone;
  const dayKey = formatInTimeZone(params.startsAt, tz, "yyyy-MM-dd");

  const availability = await getAvailability({
    serviceId: params.service.id,
    staffId: params.staffId,
    date: dayKey,
  });

  const staffAvailability = availability.staff.find((s) => s.staffId === params.staffId);
  if (!staffAvailability) return false;

  return staffAvailability.slots.some(
    (slot) => new Date(slot.startsAt).getTime() === params.startsAt.getTime(),
  );
}
