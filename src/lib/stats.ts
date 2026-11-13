import "server-only";
import { addDays, startOfMonth } from "date-fns";
import { fromZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import { businessConfig } from "@/lib/config";
import { dayKeyInTz } from "@/lib/format";

export async function getAdminOverview() {
  const tz = businessConfig.timezone;
  const now = new Date();
  const todayKey = dayKeyInTz(now, tz);
  const tomorrowKey = dayKeyInTz(addDays(now, 1), tz);

  const dayStart = fromZonedTime(`${todayKey}T00:00:00`, tz);
  const dayEnd = fromZonedTime(`${tomorrowKey}T00:00:00`, tz);

  const monthStartKey = dayKeyInTz(startOfMonth(now), tz);
  const monthStart = fromZonedTime(`${monthStartKey}T00:00:00`, tz);
  const nextMonthStart = fromZonedTime(
    `${dayKeyInTz(startOfMonth(addDays(startOfMonth(now), 32)), tz)}T00:00:00`,
    tz,
  );

  const [todayAppointments, monthAgg, newClients, staff, weekAppointments, pending] =
    await Promise.all([
      prisma.appointment.findMany({
        where: { startsAt: { gte: dayStart, lt: dayEnd } },
        include: {
          service: true,
          staff: { include: { user: { select: { name: true } } } },
          client: { select: { name: true, email: true, phone: true } },
        },
        orderBy: { startsAt: "asc" },
      }),
      prisma.appointment.aggregate({
        where: {
          status: "COMPLETED",
          startsAt: { gte: monthStart, lt: nextMonthStart },
        },
        _sum: { priceCents: true },
        _count: { _all: true },
      }),
      prisma.user.count({
        where: { role: "CLIENT", createdAt: { gte: monthStart } },
      }),
      prisma.staffProfile.findMany({
        where: { isActive: true },
        select: { id: true, workingHours: true },
      }),
      prisma.appointment.findMany({
        where: {
          status: { in: ["PENDING", "CONFIRMED", "COMPLETED"] },
          startsAt: {
            gte: fromZonedTime(`${dayKeyInTz(addDays(now, -6), tz)}T00:00:00`, tz),
            lt: dayEnd,
          },
        },
        select: { startsAt: true, endsAt: true, status: true, serviceId: true },
      }),
      prisma.appointment.count({ where: { status: "PENDING", startsAt: { gte: now } } }),
    ]);

  const activeToday = todayAppointments.filter(
    (appointment) => appointment.status !== "CANCELLED",
  );
  const bookedMinutes = activeToday.reduce(
    (total, appointment) =>
      total + (appointment.endsAt.getTime() - appointment.startsAt.getTime()) / 60000,
    0,
  );
  const capacityMinutes = staff.reduce((total, member) => {
    return (
      total +
      member.workingHours.reduce(
        (sum, window) => sum + Math.max(0, window.endMinute - window.startMinute),
        0,
      )
    );
  }, 0);

  const occupancy =
    capacityMinutes > 0
      ? Math.min(100, Math.round((bookedMinutes / capacityMinutes) * 100))
      : 0;

  const week = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(now, index - 6);
    const key = dayKeyInTz(date, tz);
    const count = weekAppointments.filter(
      (appointment) => dayKeyInTz(appointment.startsAt, tz) === key,
    ).length;
    return {
      key,
      label: new Intl.DateTimeFormat("es-AR", { weekday: "short", timeZone: tz }).format(
        date,
      ),
      count,
    };
  });

  const serviceCounts = new Map<string, number>();
  for (const appointment of weekAppointments) {
    serviceCounts.set(
      appointment.serviceId,
      (serviceCounts.get(appointment.serviceId) ?? 0) + 1,
    );
  }

  const topServiceIds = [...serviceCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  const topServices = topServiceIds.length
    ? await prisma.service.findMany({
        where: { id: { in: topServiceIds.map(([id]) => id) } },
        select: { id: true, name: true, color: true, priceCents: true },
      })
    : [];

  return {
    todayKey,
    todayAppointments,
    activeTodayCount: activeToday.length,
    todayRevenue: activeToday
      .filter((appointment) => appointment.status === "COMPLETED")
      .reduce((total, appointment) => total + appointment.priceCents, 0),
    monthRevenue: monthAgg._sum.priceCents ?? 0,
    monthCompleted: monthAgg._count._all,
    newClients,
    occupancy,
    pending,
    week,
    topServices: topServices
      .map((service) => ({
        ...service,
        count: serviceCounts.get(service.id) ?? 0,
      }))
      .sort((a, b) => b.count - a.count),
    staffCount: staff.length,
  };
}
