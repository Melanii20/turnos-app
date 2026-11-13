import { prisma } from "@/lib/prisma";

export type BookingFixture = Awaited<ReturnType<typeof createBookingFixture>>;

let counter = 0;

/**
 * Crea un set aislado de usuarios/servicio/profesional para un test de
 * integración. Cada fixture usa un sufijo único para poder limpiarlo sin
 * tocar los datos de seed.
 */
export async function createBookingFixture(options?: {
  durationMin?: number;
  bufferBeforeMin?: number;
  bufferAfterMin?: number;
}) {
  counter += 1;
  const suffix = `${Date.now().toString(36)}-${counter}`;

  const staffUser = await prisma.user.create({
    data: {
      email: `staff-${suffix}@test.local`,
      name: "Profesional Test",
      passwordHash: "not-used-in-tests",
      role: "STAFF",
    },
  });

  const staff = await prisma.staffProfile.create({
    data: {
      userId: staffUser.id,
      title: "Estilista",
      color: "#0f766e",
    },
  });

  const service = await prisma.service.create({
    data: {
      name: `Servicio ${suffix}`,
      slug: `servicio-${suffix}`,
      description: "Servicio de prueba para los tests de integración",
      durationMin: options?.durationMin ?? 60,
      bufferBeforeMin: options?.bufferBeforeMin ?? 0,
      bufferAfterMin: options?.bufferAfterMin ?? 0,
      priceCents: 1_500_000,
    },
  });

  await prisma.staffService.create({
    data: { staffId: staff.id, serviceId: service.id },
  });

  const clientUser = await prisma.user.create({
    data: {
      email: `client-${suffix}@test.local`,
      name: "Cliente Test",
      passwordHash: "not-used-in-tests",
      role: "CLIENT",
    },
  });

  const otherClient = await prisma.user.create({
    data: {
      email: `other-${suffix}@test.local`,
      name: "Otro Cliente",
      passwordHash: "not-used-in-tests",
      role: "CLIENT",
    },
  });

  const adminUser = await prisma.user.create({
    data: {
      email: `admin-${suffix}@test.local`,
      name: "Admin Test",
      passwordHash: "not-used-in-tests",
      role: "ADMIN",
    },
  });

  return {
    suffix,
    staffUser,
    staff,
    service,
    clientUser,
    otherClient,
    adminUser,
  };
}

export async function addWorkingHours(
  staffId: string,
  weekday: number,
  startMinute: number,
  endMinute: number,
) {
  return prisma.workingHour.create({
    data: { staffId, weekday, startMinute, endMinute },
  });
}

/** Borra todo lo creado por un fixture (respetando el orden de FKs). */
export async function cleanupBookingFixture(fixture: BookingFixture) {
  const userIds = [
    fixture.staffUser.id,
    fixture.clientUser.id,
    fixture.otherClient.id,
    fixture.adminUser.id,
  ];
  const appointmentIds = (
    await prisma.appointment.findMany({
      where: { staffId: fixture.staff.id },
      select: { id: true },
    })
  ).map((appointment) => appointment.id);

  await prisma.notification.deleteMany({
    where: { appointmentId: { in: appointmentIds } },
  });
  await prisma.auditLog.deleteMany({
    where: {
      OR: [{ actorId: { in: userIds } }, { entityId: { in: appointmentIds } }],
    },
  });
  await prisma.appointment.deleteMany({ where: { staffId: fixture.staff.id } });
  await prisma.timeOff.deleteMany({ where: { staffId: fixture.staff.id } });
  await prisma.workingHour.deleteMany({ where: { staffId: fixture.staff.id } });
  await prisma.staffService.deleteMany({ where: { staffId: fixture.staff.id } });
  await prisma.staffProfile.delete({ where: { id: fixture.staff.id } });
  await prisma.service.delete({ where: { id: fixture.service.id } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}
