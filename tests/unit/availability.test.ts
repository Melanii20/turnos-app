import { describe, expect, it } from "vitest";
import { addMinutes } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import {
  buildDaySlots,
  intervalsOverlap,
  isValidDayKey,
  weekdayFromKey,
  type Interval,
} from "@/lib/availability";

const TZ = "America/Argentina/Buenos_Aires";

// 2030-01-15 es martes.
const DAY_KEY = "2030-01-15";
const WEEKDAY = 2;

const service = { durationMin: 60, bufferBeforeMin: 0, bufferAfterMin: 0 };

const baseInput = {
  dayKey: DAY_KEY,
  weekday: WEEKDAY,
  windows: [{ startMinute: 9 * 60, endMinute: 12 * 60 }],
  busy: [] as Interval[],
  service,
  slotMinutes: 30,
  now: new Date("2030-01-01T00:00:00Z"),
  minLeadMinutes: 0,
  maxDaysAhead: 365,
  timezone: TZ,
};

function labels(slots: { startsAt: Date }[]) {
  return slots.map((slot) => formatInTimeZone(slot.startsAt, TZ, "HH:mm"));
}

describe("intervalsOverlap", () => {
  it("detecta solapamiento parcial y total", () => {
    const a = {
      startsAt: new Date("2030-01-15T12:00:00Z"),
      endsAt: new Date("2030-01-15T13:00:00Z"),
    };
    expect(
      intervalsOverlap(a, {
        startsAt: new Date("2030-01-15T12:30:00Z"),
        endsAt: new Date("2030-01-15T13:30:00Z"),
      }),
    ).toBe(true);
    expect(
      intervalsOverlap(a, {
        startsAt: new Date("2030-01-15T12:15:00Z"),
        endsAt: new Date("2030-01-15T12:45:00Z"),
      }),
    ).toBe(true);
  });

  it("no considera solapamiento cuando los rangos solo se tocan", () => {
    const a = {
      startsAt: new Date("2030-01-15T12:00:00Z"),
      endsAt: new Date("2030-01-15T13:00:00Z"),
    };
    expect(
      intervalsOverlap(a, {
        startsAt: new Date("2030-01-15T13:00:00Z"),
        endsAt: new Date("2030-01-15T14:00:00Z"),
      }),
    ).toBe(false);
    expect(
      intervalsOverlap(a, {
        startsAt: new Date("2030-01-15T11:00:00Z"),
        endsAt: new Date("2030-01-15T12:00:00Z"),
      }),
    ).toBe(false);
  });
});

describe("isValidDayKey / weekdayFromKey", () => {
  it("acepta fechas ISO reales", () => {
    expect(isValidDayKey("2030-01-15")).toBe(true);
    expect(isValidDayKey("2032-02-29")).toBe(true);
  });

  it("rechaza formatos y fechas inexistentes", () => {
    expect(isValidDayKey("15-01-2030")).toBe(false);
    expect(isValidDayKey("2030-1-15")).toBe(false);
    expect(isValidDayKey("2030-02-31")).toBe(false);
    expect(isValidDayKey("no-es-fecha")).toBe(false);
  });

  it("calcula el día de la semana de la clave", () => {
    expect(weekdayFromKey("2030-01-15")).toBe(2); // martes
    expect(weekdayFromKey("2030-01-20")).toBe(0); // domingo
  });
});

describe("buildDaySlots", () => {
  it("genera la grilla completa dentro del horario laboral", () => {
    const slots = buildDaySlots(baseInput);
    expect(labels(slots)).toEqual(["09:00", "09:30", "10:00", "10:30", "11:00"]);
  });

  it("respeta la duración del servicio (no ofrece turnos que se pasen del cierre)", () => {
    const slots = buildDaySlots({
      ...baseInput,
      service: { ...service, durationMin: 120 },
    });
    expect(labels(slots)).toEqual(["09:00", "09:30", "10:00"]);
  });

  it("excluye turnos ocupados", () => {
    const busy = [
      {
        startsAt: fromZonedTime(`${DAY_KEY}T10:00:00`, TZ),
        endsAt: fromZonedTime(`${DAY_KEY}T11:00:00`, TZ),
      },
    ];
    const slots = buildDaySlots({ ...baseInput, busy });
    expect(labels(slots)).toEqual(["09:00", "11:00"]);
  });

  it("aplica buffers antes y después del servicio", () => {
    const busy = [
      {
        startsAt: fromZonedTime(`${DAY_KEY}T10:00:00`, TZ),
        endsAt: fromZonedTime(`${DAY_KEY}T11:00:00`, TZ),
      },
    ];
    const slots = buildDaySlots({
      ...baseInput,
      busy,
      service: { durationMin: 60, bufferBeforeMin: 15, bufferAfterMin: 15 },
    });
    expect(labels(slots)).toEqual([]);
  });

  it("respeta el lead time mínimo", () => {
    // now = 09:00 local; con 120 minutos de anticipación el primer turno es 11:00.
    const now = fromZonedTime(`${DAY_KEY}T09:00:00`, TZ);
    const slots = buildDaySlots({ ...baseInput, now, minLeadMinutes: 120 });
    expect(labels(slots)).toEqual(["11:00"]);
  });

  it("no ofrece fechas más allá del máximo configurado", () => {
    const slots = buildDaySlots({ ...baseInput, maxDaysAhead: 5 });
    expect(slots).toEqual([]);
  });

  it("devuelve vacío si no hay horarios laborales", () => {
    expect(buildDaySlots({ ...baseInput, windows: [] })).toEqual([]);
  });

  it("deduplica turnos cuando hay ventanas superpuestas", () => {
    const slots = buildDaySlots({
      ...baseInput,
      windows: [
        { startMinute: 9 * 60, endMinute: 12 * 60 },
        { startMinute: 10 * 60, endMinute: 13 * 60 },
      ],
      service: { durationMin: 60, bufferBeforeMin: 0, bufferAfterMin: 0 },
      slotMinutes: 60,
    });
    expect(labels(slots)).toEqual(["09:00", "10:00", "11:00", "12:00"]);
  });

  it("ordena los turnos cronológicamente", () => {
    const slots = buildDaySlots({
      ...baseInput,
      windows: [
        { startMinute: 14 * 60, endMinute: 16 * 60 },
        { startMinute: 9 * 60, endMinute: 11 * 60 },
      ],
      service: { durationMin: 60, bufferBeforeMin: 0, bufferAfterMin: 0 },
    });
    expect(labels(slots)).toEqual(["09:00", "09:30", "10:00", "14:00", "14:30", "15:00"]);
  });

  it("los turnos devueltos siempre terminan dentro de la ventana", () => {
    const slots = buildDaySlots(baseInput);
    for (const slot of slots) {
      expect(slot.endsAt.getTime()).toBe(addMinutes(slot.startsAt, 60).getTime());
      expect(slot.endsAt.getTime()).toBeLessThanOrEqual(
        fromZonedTime(`${DAY_KEY}T12:00:00`, TZ).getTime(),
      );
    }
  });
});
