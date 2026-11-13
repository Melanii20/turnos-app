import { describe, expect, it } from "vitest";
import {
  availabilityQuerySchema,
  createAppointmentSchema,
  loginSchema,
  registerSchema,
  serviceSchema,
  staffSchema,
  updateStatusSchema,
} from "@/lib/validation";

describe("registerSchema", () => {
  it("normaliza nombre y email", () => {
    const parsed = registerSchema.parse({
      name: "  Valentina Ríos ",
      email: "  VALENTINA@Aurea.Studio ",
      password: "secreto123",
    });
    expect(parsed.name).toBe("Valentina Ríos");
    expect(parsed.email).toBe("valentina@aurea.studio");
  });

  it("rechaza emails inválidos", () => {
    for (const email of ["sin-arroba", "a@b", "a b@c.com", ""]) {
      expect(
        registerSchema.safeParse({ name: "Ana", email, password: "secreto123" }).success,
      ).toBe(false);
    }
  });

  it("exige contraseñas con letra y número", () => {
    expect(
      registerSchema.safeParse({
        name: "Ana",
        email: "ana@test.com",
        password: "solamenteletras",
      }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({
        name: "Ana",
        email: "ana@test.com",
        password: "12345678",
      }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ name: "Ana", email: "ana@test.com", password: "corta1" })
        .success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({
        name: "Ana",
        email: "ana@test.com",
        password: "letras123",
      }).success,
    ).toBe(true);
  });

  it("acepta teléfono vacío", () => {
    expect(
      registerSchema.safeParse({
        name: "Ana",
        email: "ana@test.com",
        password: "letras123",
        phone: "",
      }).success,
    ).toBe(true);
  });
});

describe("loginSchema", () => {
  it("no aplica la política de complejidad al login (solo valida presencia)", () => {
    expect(loginSchema.safeParse({ email: "ana@test.com", password: "x" }).success).toBe(
      true,
    );
  });

  it("rechaza password vacío", () => {
    expect(loginSchema.safeParse({ email: "ana@test.com", password: "" }).success).toBe(
      false,
    );
  });
});

describe("createAppointmentSchema", () => {
  it("convierte el ISO string a Date", () => {
    const parsed = createAppointmentSchema.parse({
      serviceId: "svc_1",
      staffId: "stf_1",
      startsAt: "2030-01-15T13:00:00.000Z",
      notes: "  Primera visita  ",
    });
    expect(parsed.startsAt).toBeInstanceOf(Date);
    expect(parsed.startsAt.toISOString()).toBe("2030-01-15T13:00:00.000Z");
    expect(parsed.notes).toBe("Primera visita");
  });

  it("rechaza fechas inválidas y servicios vacíos", () => {
    expect(
      createAppointmentSchema.safeParse({ serviceId: "", startsAt: "no-es-fecha" })
        .success,
    ).toBe(false);
    expect(
      createAppointmentSchema.safeParse({ serviceId: "svc_1", startsAt: "" }).success,
    ).toBe(false);
  });

  it("permite notas vacías y staffId opcional", () => {
    const parsed = createAppointmentSchema.parse({
      serviceId: "svc_1",
      startsAt: "2030-01-15T13:00:00.000Z",
      notes: "",
    });
    expect(parsed.staffId).toBeUndefined();
    expect(parsed.notes).toBe("");
  });
});

describe("serviceSchema", () => {
  it("coacciona números y aplica defaults", () => {
    const parsed = serviceSchema.parse({
      name: "Corte",
      description: "Corte de cabello con lavado y peinado",
      durationMin: "45",
      priceCents: "1200000",
    });
    expect(parsed.durationMin).toBe(45);
    expect(parsed.priceCents).toBe(1_200_000);
    expect(parsed.bufferBeforeMin).toBe(0);
    expect(parsed.bufferAfterMin).toBe(0);
    expect(parsed.color).toBe("#0f766e");
    expect(parsed.isActive).toBe(true);
  });

  it("rechaza duraciones fuera de rango y colores inválidos", () => {
    const base = {
      name: "Corte",
      description: "Corte de cabello con lavado y peinado",
      durationMin: 45,
      priceCents: 100,
    };
    expect(serviceSchema.safeParse({ ...base, durationMin: 1 }).success).toBe(false);
    expect(serviceSchema.safeParse({ ...base, durationMin: 1000 }).success).toBe(false);
    expect(serviceSchema.safeParse({ ...base, color: "rojo" }).success).toBe(false);
    expect(serviceSchema.safeParse({ ...base, color: "#FFF" }).success).toBe(false);
  });
});

describe("staffSchema", () => {
  it("exige al menos un servicio asignado", () => {
    const base = {
      name: "Camila",
      email: "camila@test.com",
      title: "Estilista",
      serviceIds: [],
    };
    expect(staffSchema.safeParse(base).success).toBe(false);
    expect(staffSchema.safeParse({ ...base, serviceIds: ["svc_1"] }).success).toBe(true);
  });

  it("valida la contraseña cuando se envía", () => {
    const base = {
      name: "Camila",
      email: "camila@test.com",
      title: "Estilista",
      serviceIds: ["svc_1"],
    };
    expect(staffSchema.safeParse({ ...base, password: "debil" }).success).toBe(false);
    expect(staffSchema.safeParse({ ...base, password: "fuerte123" }).success).toBe(true);
    expect(staffSchema.safeParse(base).success).toBe(true);
  });
});

describe("availabilityQuerySchema", () => {
  it("solo acepta fechas YYYY-MM-DD", () => {
    expect(
      availabilityQuerySchema.safeParse({ serviceId: "svc_1", date: "2030-01-15" })
        .success,
    ).toBe(true);
    expect(
      availabilityQuerySchema.safeParse({ serviceId: "svc_1", date: "15/01/2030" })
        .success,
    ).toBe(false);
    expect(availabilityQuerySchema.safeParse({ date: "2030-01-15" }).success).toBe(false);
  });
});

describe("updateStatusSchema", () => {
  it("solo permite estados conocidos", () => {
    expect(updateStatusSchema.safeParse({ status: "CONFIRMED" }).success).toBe(true);
    expect(
      updateStatusSchema.safeParse({ status: "CANCELLED", reason: "Viaje" }).success,
    ).toBe(true);
    expect(updateStatusSchema.safeParse({ status: "DONE" }).success).toBe(false);
  });
});
