import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  History,
  MapPin,
  Plus,
  Sparkles,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { businessConfig } from "@/lib/config";
import { requirePageUser } from "@/lib/auth/page-guards";
import { formatCurrency, formatDateLong, formatDateTime, formatTime } from "@/lib/format";
import { statusMeta } from "@/lib/status";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { CancelAppointmentButton } from "@/components/cancel-appointment-button";

export const metadata: Metadata = { title: "Mi agenda" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ forbidden?: string }>;
}) {
  const user = await requirePageUser("/dashboard");
  const { forbidden } = await searchParams;
  const tz = businessConfig.timezone;
  const now = new Date();

  const [upcoming, past, totals] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        clientId: user.id,
        startsAt: { gte: now },
        status: { in: ["PENDING", "CONFIRMED"] },
      },
      include: {
        service: true,
        staff: { include: { user: { select: { name: true } } } },
      },
      orderBy: { startsAt: "asc" },
    }),
    prisma.appointment.findMany({
      where: { clientId: user.id, startsAt: { lt: now } },
      include: {
        service: true,
        staff: { include: { user: { select: { name: true } } } },
      },
      orderBy: { startsAt: "desc" },
      take: 8,
    }),
    prisma.appointment.aggregate({
      where: { clientId: user.id, status: "COMPLETED" },
      _count: { _all: true },
      _sum: { priceCents: true },
    }),
  ]);

  const nextAppointment = upcoming[0];
  const firstName = user.name.split(" ")[0];

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        {forbidden ? (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Esa sección es solo para el equipo del estudio.
          </div>
        ) : null}

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-brand-700 text-xs font-semibold tracking-[0.22em] uppercase">
              Mi agenda
            </p>
            <h1 className="mt-2 text-4xl sm:text-5xl">Hola, {firstName}</h1>
            <p className="text-ink-500 mt-2">
              {upcoming.length > 0
                ? `Tenés ${upcoming.length} ${upcoming.length === 1 ? "turno agendado" : "turnos agendados"}.`
                : "No tenés turnos próximos. ¿Reservamos uno?"}
            </p>
          </div>
          <Link href="/book" className={buttonStyles({ size: "md" })}>
            <Plus className="h-4 w-4" />
            Reservar turno
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <span className="bg-brand-50 text-brand-700 flex h-10 w-10 items-center justify-center rounded-xl">
                <CalendarDays className="h-5 w-5" />
              </span>
              <div>
                <p className="text-ink-500 text-xs">Próximos turnos</p>
                <p className="text-2xl font-semibold">{upcoming.length}</p>
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <span className="bg-gold-300/30 text-ink-800 flex h-10 w-10 items-center justify-center rounded-xl">
                <History className="h-5 w-5" />
              </span>
              <div>
                <p className="text-ink-500 text-xs">Visitas completadas</p>
                <p className="text-2xl font-semibold">{totals._count._all}</p>
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <span className="bg-cream-200 text-ink-800 flex h-10 w-10 items-center justify-center rounded-xl">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <p className="text-ink-500 text-xs">Total invertido</p>
                <p className="text-2xl font-semibold">
                  {formatCurrency(totals._sum.priceCents ?? 0)}
                </p>
              </div>
            </div>
          </Card>
        </div>

        {/* Próximo turno destacado */}
        {nextAppointment ? (
          <section className="mt-8">
            <div className="bg-ink-900 text-cream-50 relative overflow-hidden rounded-[2rem] p-7 sm:p-9">
              <div
                className="pointer-events-none absolute inset-0 opacity-60"
                style={{
                  backgroundImage:
                    "radial-gradient(35rem 20rem at 90% 10%, rgba(20,184,166,0.28), transparent 65%)",
                }}
              />
              <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <Badge tone="gold" className="text-gold-300 bg-white/10 ring-white/15">
                    Próximo turno
                  </Badge>
                  <h2 className="font-display mt-4 text-3xl">
                    {nextAppointment.service.name}
                  </h2>
                  <p className="text-cream-200/70 mt-1">
                    {formatDateLong(nextAppointment.startsAt, tz)} ·{" "}
                    {formatTime(nextAppointment.startsAt, tz)} hs
                  </p>

                  <div className="text-cream-200/80 mt-5 flex flex-wrap items-center gap-4 text-sm">
                    <span className="inline-flex items-center gap-2">
                      <Avatar
                        name={nextAppointment.staff.user.name}
                        color={nextAppointment.staff.color}
                        size="sm"
                      />
                      {nextAppointment.staff.user.name}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="text-gold-400 h-4 w-4" />
                      {nextAppointment.service.durationMin} min
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="text-gold-400 h-4 w-4" />
                      Palermo, CABA
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-start gap-3 sm:items-end">
                  <p className="font-display text-gold-400 text-3xl">
                    {formatCurrency(nextAppointment.priceCents)}
                  </p>
                  <div className="flex gap-2">
                    <CancelAppointmentButton
                      appointmentId={nextAppointment.id}
                      disabled={
                        (nextAppointment.startsAt.getTime() - now.getTime()) / 60000 <
                        businessConfig.cancellationWindowMinutes
                      }
                      disabledReason="Solo se puede cancelar hasta 2 horas antes"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="border-ink-900/15 mt-8 rounded-[2rem] border border-dashed bg-white/60 p-10 text-center">
            <CalendarDays className="text-ink-500/50 mx-auto h-8 w-8" />
            <h2 className="mt-4 text-2xl">Tu agenda está libre</h2>
            <p className="text-ink-500 mx-auto mt-2 max-w-md text-sm">
              Reservá tu primer turno y lo vas a ver acá con todos los detalles.
            </p>
            <Link
              href="/book"
              className={buttonStyles({ size: "md", className: "mt-5" })}
            >
              Ver disponibilidad
              <ArrowRight className="h-4 w-4" />
            </Link>
          </section>
        )}

        {/* Próximos */}
        {upcoming.length > 1 ? (
          <section className="mt-10">
            <h2 className="text-2xl">Más adelante</h2>
            <div className="mt-4 space-y-3">
              {upcoming.slice(1).map((appointment) => (
                <Card
                  key={appointment.id}
                  className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap"
                >
                  <div className="bg-cream-100 flex h-14 w-14 flex-col items-center justify-center rounded-2xl">
                    <span className="text-ink-500 text-xs uppercase">
                      {new Intl.DateTimeFormat("es-AR", {
                        month: "short",
                        timeZone: tz,
                      }).format(appointment.startsAt)}
                    </span>
                    <span className="text-lg leading-none font-semibold">
                      {new Intl.DateTimeFormat("es-AR", {
                        day: "numeric",
                        timeZone: tz,
                      }).format(appointment.startsAt)}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{appointment.service.name}</p>
                    <p className="text-ink-500 text-sm">
                      {formatDateTime(appointment.startsAt, tz)} ·{" "}
                      {appointment.staff.user.name}
                    </p>
                  </div>
                  <Badge tone={statusMeta[appointment.status].tone}>
                    {statusMeta[appointment.status].label}
                  </Badge>
                  <CancelAppointmentButton
                    appointmentId={appointment.id}
                    disabled={
                      (appointment.startsAt.getTime() - now.getTime()) / 60000 <
                      businessConfig.cancellationWindowMinutes
                    }
                  />
                </Card>
              ))}
            </div>
          </section>
        ) : null}

        {/* Historial */}
        <section className="mt-10">
          <h2 className="text-2xl">Historial</h2>
          {past.length === 0 ? (
            <p className="text-ink-500 mt-3 text-sm">
              Todavía no tenés visitas anteriores.
            </p>
          ) : (
            <div className="border-ink-900/8 mt-4 overflow-hidden rounded-2xl border bg-white">
              <table className="w-full text-left text-sm">
                <thead className="bg-cream-100 text-ink-500 text-xs tracking-wider uppercase">
                  <tr>
                    <th className="px-5 py-3 font-medium">Fecha</th>
                    <th className="px-5 py-3 font-medium">Servicio</th>
                    <th className="hidden px-5 py-3 font-medium sm:table-cell">
                      Profesional
                    </th>
                    <th className="px-5 py-3 font-medium">Estado</th>
                    <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">
                      Importe
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-ink-900/6 divide-y">
                  {past.map((appointment) => (
                    <tr key={appointment.id}>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {formatDateTime(appointment.startsAt, tz)}
                      </td>
                      <td className="px-5 py-3.5">{appointment.service.name}</td>
                      <td className="hidden px-5 py-3.5 sm:table-cell">
                        {appointment.staff.user.name}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone={statusMeta[appointment.status].tone}>
                          {statusMeta[appointment.status].label}
                        </Badge>
                      </td>
                      <td className="hidden px-5 py-3.5 text-right sm:table-cell">
                        {formatCurrency(appointment.priceCents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
