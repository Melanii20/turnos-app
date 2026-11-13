/**
 * Seed de demostración.
 *
 * Crea el equipo, el catálogo de servicios, horarios, ausencias y un
 * histórico de turnos (pasados y futuros) para que el dashboard y los
 * gráficos tengan datos realistas desde el primer arranque.
 *
 * Uso: npm run db:seed
 */
import "dotenv/config";
import { PrismaClient, type AppointmentStatus, type Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { addMinutes, format } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

const prisma = new PrismaClient();

const TZ = process.env.BUSINESS_TIMEZONE ?? "America/Argentina/Buenos_Aires";

const dayKey = (date: Date) => formatInTimeZone(date, TZ, "yyyy-MM-dd");

const at = (date: Date, time: string) => {
  return fromZonedTime(`${dayKey(date)}T${time}:00`, TZ);
};

const weekdayOf = (date: Date) => new Date(`${dayKey(date)}T12:00:00Z`).getUTCDay();

const money = (ars: number) => ars * 100;

async function main() {
  console.log("🌱 Seeding Aurea Studio...");

  // Orden de borrado respetando FKs
  await prisma.notification.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.timeOff.deleteMany();
  await prisma.workingHour.deleteMany();
  await prisma.staffService.deleteMany();
  await prisma.staffProfile.deleteMany();
  await prisma.service.deleteMany();
  await prisma.user.deleteMany();

  const password = await bcrypt.hash("Admin123!", 10);
  const staffPassword = await bcrypt.hash("Staff123!", 10);
  const clientPassword = await bcrypt.hash("Cliente123!", 10);

  const admin = await prisma.user.create({
    data: {
      email: "admin@aurea.studio",
      name: "Valentina Ríos",
      phone: "+54 11 5555-1000",
      passwordHash: password,
      role: "ADMIN" as Role,
    },
  });

  const staffSeed = [
    {
      email: "camila@aurea.studio",
      name: "Camila Ferrer",
      title: "Colorista senior",
      bio: "Especialista en colorimetría y balayage. 9 años de experiencia.",
      color: "#0f766e",
      services: ["coloracion-completa", "corte-y-styling", "tratamiento-capilar"],
    },
    {
      email: "matias@aurea.studio",
      name: "Matías Duarte",
      title: "Barbero",
      bio: "Cortes clásicos, fades y diseño de barba.",
      color: "#b45309",
      services: ["corte-y-styling", "corte-de-barba"],
    },
    {
      email: "lucia@aurea.studio",
      name: "Lucía Bianchi",
      title: "Estilista & manicura",
      bio: "Peinados, brushing y manicura semipermanente.",
      color: "#7e22ce",
      services: ["corte-y-styling", "brushing", "manicura-semipermanente"],
    },
  ];

  const services = await Promise.all(
    [
      {
        name: "Corte y styling",
        slug: "corte-y-styling",
        description:
          "Diagnóstico, corte personalizado y peinado con productos profesionales.",
        durationMin: 45,
        bufferBeforeMin: 5,
        bufferAfterMin: 10,
        priceCents: money(18000),
        color: "#0f766e",
      },
      {
        name: "Coloración completa",
        slug: "coloracion-completa",
        description:
          "Color de raíz a puntas con técnica de cobertura total y tratamiento sellador.",
        durationMin: 120,
        bufferBeforeMin: 10,
        bufferAfterMin: 15,
        priceCents: money(52000),
        color: "#7e22ce",
      },
      {
        name: "Brushing",
        slug: "brushing",
        description: "Lavado, secado y peinado con acabado de larga duración.",
        durationMin: 30,
        bufferBeforeMin: 0,
        bufferAfterMin: 5,
        priceCents: money(12000),
        color: "#be123c",
      },
      {
        name: "Manicura semipermanente",
        slug: "manicura-semipermanente",
        description: "Preparación de uña, esmaltado semipermanente y cutícula.",
        durationMin: 60,
        bufferBeforeMin: 5,
        bufferAfterMin: 5,
        priceCents: money(16000),
        color: "#c2410c",
      },
      {
        name: "Corte de barba",
        slug: "corte-de-barba",
        description: "Perfilado, navaja y ritual de toalla caliente.",
        durationMin: 30,
        bufferBeforeMin: 0,
        bufferAfterMin: 5,
        priceCents: money(9000),
        color: "#b45309",
      },
      {
        name: "Tratamiento capilar",
        slug: "tratamiento-capilar",
        description: "Hidratación profunda con masaje y sellado de cutícula.",
        durationMin: 60,
        bufferBeforeMin: 5,
        bufferAfterMin: 10,
        priceCents: money(28000),
        color: "#0369a1",
      },
    ].map((s) => prisma.service.create({ data: s })),
  );

  const serviceBySlug = new Map(services.map((s) => [s.slug, s]));

  const staffProfiles: Array<{ id: string; name: string; color: string }> = [];
  for (const s of staffSeed) {
    const user = await prisma.user.create({
      data: {
        email: s.email,
        name: s.name,
        passwordHash: staffPassword,
        role: "STAFF" as Role,
        phone: "+54 11 5555-20" + String(staffProfiles.length + 1).padStart(2, "0"),
      },
    });
    const profile = await prisma.staffProfile.create({
      data: {
        userId: user.id,
        title: s.title,
        bio: s.bio,
        color: s.color,
        services: {
          create: s.services.map((slug) => ({
            serviceId: serviceBySlug.get(slug)!.id,
          })),
        },
        workingHours: {
          create: [1, 2, 3, 4, 5, 6].map((weekday) => ({
            weekday,
            startMinute: 9 * 60,
            endMinute: 19 * 60,
          })),
        },
      },
    });
    staffProfiles.push({ ...profile, name: s.name });
  }

  // Ausencia: Camila no atiende mañana entre 12 y 16.
  const tomorrow = addMinutes(new Date(), 24 * 60);
  await prisma.timeOff.create({
    data: {
      staffId: staffProfiles[0]!.id,
      startsAt: at(tomorrow, "12:00"),
      endsAt: at(tomorrow, "16:00"),
      reason: "Capacitación de colorimetría",
    },
  });

  // Clientes
  const clientNames = [
    "Sofía Gómez",
    "Martina Paz",
    "Julieta Rojas",
    "Agustina Vera",
    "Rocío Medina",
    "Tomás Ledesma",
    "Carolina Sosa",
    "Florencia Ayala",
  ];
  const clients = [];
  for (const [i, name] of clientNames.entries()) {
    const email =
      i === 0
        ? "cliente@demo.com"
        : `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`;
    clients.push(
      await prisma.user.create({
        data: {
          email,
          name,
          phone: `+54 9 11 4444-${String(3000 + i)}`,
          passwordHash: clientPassword,
          role: "CLIENT" as Role,
        },
      }),
    );
  }

  const slots = ["09:00", "10:00", "11:30", "14:00", "15:30", "17:00"];
  let created = 0;

  for (let offset = -21; offset <= 14; offset++) {
    const day = addMinutes(new Date(), offset * 24 * 60);
    if (weekdayOf(day) === 0) continue; // domingo cerrado

    for (const [staffIndex, staff] of staffProfiles.entries()) {
      const staffServices = staffSeed[staffIndex]!.services.map((slug) =>
        serviceBySlug.get(slug)!,
      ).filter(Boolean);

      for (const [slotIndex, time] of slots.entries()) {
        // No todos los huecos están ocupados: así la agenda respira.
        if ((offset + staffIndex + slotIndex) % 3 !== 0) continue;

        const service =
          staffServices[
            (((offset + slotIndex) % staffServices.length) + staffServices.length) %
              staffServices.length
          ]!;
        const client =
          clients[
            (((offset + staffIndex + slotIndex + 30) % clients.length) + clients.length) %
              clients.length
          ]!;
        const startsAt = at(day, time);
        const endsAt = addMinutes(startsAt, service.durationMin);
        const blockedStartsAt = addMinutes(startsAt, -service.bufferBeforeMin);
        const blockedEndsAt = addMinutes(endsAt, service.bufferAfterMin);

        let status: AppointmentStatus = "CONFIRMED";
        if (offset < 0) {
          status = (offset + slotIndex) % 11 === 0 ? "CANCELLED" : "COMPLETED";
        } else if (offset === 0 && startsAt.getTime() < Date.now()) {
          status = "COMPLETED";
        } else if ((offset + staffIndex) % 9 === 0) {
          status = "PENDING";
        }

        try {
          const appointment = await prisma.appointment.create({
            data: {
              serviceId: service.id,
              staffId: staff.id,
              clientId: client.id,
              createdById: offset > 0 && slotIndex % 2 === 0 ? client.id : admin.id,
              startsAt,
              endsAt,
              blockedStartsAt,
              blockedEndsAt,
              status,
              priceCents: service.priceCents,
              notes: slotIndex === 2 ? "Cliente pidió estacionamiento." : null,
            },
          });
          created++;

          if (status !== "CANCELLED" && offset >= 0 && created % 4 === 0) {
            await prisma.notification.create({
              data: {
                appointmentId: appointment.id,
                to: client.email,
                subject: "Tu turno en Aurea Studio está confirmado",
                body: `Hola ${client.name}, te esperamos el ${format(startsAt, "dd/MM")} a las ${format(startsAt, "HH:mm")}.`,
                status: "SENT",
                attempts: 1,
                sentAt: new Date(),
              },
            });
          }
        } catch {
          // Si el seed genera un solapamiento, la constraint lo bloquea: se ignora.
        }
      }
    }
  }

  await prisma.auditLog.createMany({
    data: [
      {
        actorId: admin.id,
        action: "service.created",
        entity: "Service",
        entityId: services[0]!.id,
        metadata: { name: services[0]!.name },
        ip: "127.0.0.1",
      },
      {
        actorId: admin.id,
        action: "staff.created",
        entity: "StaffProfile",
        entityId: staffProfiles[0]!.id,
        metadata: { name: staffSeed[0]!.name },
        ip: "127.0.0.1",
      },
    ],
  });

  console.log(
    `✅ Listo. ${created} turnos, ${services.length} servicios, ${staffProfiles.length} profesionales.`,
  );
  console.log("   admin@aurea.studio / Admin123!");
  console.log("   camila@aurea.studio / Staff123!");
  console.log("   cliente@demo.com / Cliente123!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
