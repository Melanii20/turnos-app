import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Filter } from "lucide-react";
import type { AppointmentStatus } from "@prisma/client";
import { fromZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import { businessConfig } from "@/lib/config";
import { requirePageRole } from "@/lib/auth/page-guards";
import { dayKeyInTz, formatCurrency, formatDateLong, formatTime } from "@/lib/format";
import { statusMeta } from "@/lib/status";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { AppointmentActions } from "@/components/admin/appointment-actions";

export const metadata: Metadata = { title: "Turnos" };

const STATUSES: AppointmentStatus[] = [
  "PENDING",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
];

export default async function AdminAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; status?: string }>;
}) {
  await requirePageRole("STAFF", "/admin/appointments");
  const params = await searchParams;
  const tz = businessConfig.timezone;
  const todayKey = dayKeyInTz(new Date(), tz);
  const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "") ? params.date! : todayKey;
  const status = STATUSES.includes(params.status as AppointmentStatus)
    ? (params.status as AppointmentStatus)
    : undefined;

  const dayStart = fromZonedTime(`${dateKey}T00:00:00`, tz);
  const dayEnd = fromZonedTime(`${dateKey}T23:59:59.999`, tz);

  const appointments = await prisma.appointment.findMany({
    where: {
      startsAt: { gte: dayStart, lte: dayEnd },
      ...(status ? { status } : {}),
    },
    include: {
      service: true,
      staff: { include: { user: { select: { name: true } } } },
      client: { select: { name: true, email: true, phone: true } },
    },
    orderBy: { startsAt: "asc" },
  });

  const counts = appointments.reduce<Record<string, number>>((acc, appointment) => {
    acc[appointment.status] = (acc[appointment.status] ?? 0) + 1;
    return acc;
  }, {});

  const totalRevenue = appointments
    .filter((appointment) => appointment.status === "COMPLETED")
    .reduce((sum, appointment) => sum + appointment.priceCents, 0);

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-brand-700 text-xs font-semibold tracking-[0.22em] uppercase">
            Operación
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl">Turnos</h1>
          <p className="text-ink-500 mt-1 text-sm capitalize">
            {formatDateLong(dayStart, tz)}
          </p>
        </div>
        <Link href="/book" className={buttonStyles({ variant: "primary", size: "md" })}>
          Nuevo turno
        </Link>
      </header>

      <Card className="mt-6 p-4">
        <form className="flex flex-wrap items-end gap-3" method="get">
          <div>
            <label
              htmlFor="date"
              className="text-ink-500 mb-1.5 block text-xs font-medium"
            >
              Fecha
            </label>
            <Input
              id="date"
              type="date"
              name="date"
              defaultValue={dateKey}
              className="h-10 w-44"
            />
          </div>
          <div>
            <label
              htmlFor="status"
              className="text-ink-500 mb-1.5 block text-xs font-medium"
            >
              Estado
            </label>
            <Select
              id="status"
              name="status"
              defaultValue={status ?? ""}
              className="h-10 w-44"
            >
              <option value="">Todos</option>
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {statusMeta[value].label}
                </option>
              ))}
            </Select>
          </div>
          <button type="submit" className={buttonStyles({ size: "sm" })}>
            <Filter className="h-4 w-4" />
            Filtrar
          </button>
          <Link
            href="/admin/appointments"
            className="text-ink-500 pb-2.5 text-xs underline-offset-4 hover:underline"
          >
            Ver hoy
          </Link>
        </form>
      </Card>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge tone="neutral">{appointments.length} turnos</Badge>
        <Badge tone="success">{counts.CONFIRMED ?? 0} confirmados</Badge>
        <Badge tone="warning">{counts.PENDING ?? 0} pendientes</Badge>
        <Badge tone="info">{counts.COMPLETED ?? 0} completados</Badge>
        <Badge tone="danger">{counts.CANCELLED ?? 0} cancelados</Badge>
        <span className="text-ink-500 ml-auto text-sm">
          Facturado:{" "}
          <span className="text-ink-900 font-medium">{formatCurrency(totalRevenue)}</span>
        </span>
      </div>

      <Card className="mt-4 overflow-hidden">
        {appointments.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <CalendarDays className="text-ink-500/40 mx-auto h-8 w-8" />
            <p className="mt-3 font-medium">No hay turnos con esos filtros</p>
            <p className="text-ink-500 mt-1 text-sm">
              Probá con otra fecha o quitá el filtro de estado.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-cream-100 text-ink-500 text-xs tracking-wider uppercase">
                <tr>
                  <th className="px-5 py-3 font-medium">Hora</th>
                  <th className="px-5 py-3 font-medium">Cliente</th>
                  <th className="px-5 py-3 font-medium">Servicio</th>
                  <th className="px-5 py-3 font-medium">Profesional</th>
                  <th className="px-5 py-3 font-medium">Estado</th>
                  <th className="px-5 py-3 text-right font-medium">Importe</th>
                  <th className="px-5 py-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-ink-900/6 divide-y">
                {appointments.map((appointment) => (
                  <tr key={appointment.id} className="hover:bg-cream-50">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="font-medium">
                        {formatTime(appointment.startsAt, tz)}
                      </span>
                      <span className="text-ink-500">
                        {" "}
                        – {formatTime(appointment.endsAt, tz)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium">{appointment.client.name}</p>
                      <p className="text-ink-500 text-xs">{appointment.client.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: appointment.service.color }}
                        />
                        {appointment.service.name}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">{appointment.staff.user.name}</td>
                    <td className="px-5 py-3.5">
                      <Badge tone={statusMeta[appointment.status].tone}>
                        {statusMeta[appointment.status].label}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right font-medium">
                      {formatCurrency(appointment.priceCents)}
                    </td>
                    <td className="px-5 py-3.5">
                      <AppointmentActions
                        appointmentId={appointment.id}
                        status={appointment.status}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
