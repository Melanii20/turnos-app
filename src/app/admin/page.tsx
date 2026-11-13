import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { getAdminOverview } from "@/lib/stats";
import { businessConfig } from "@/lib/config";
import { requirePageRole } from "@/lib/auth/page-guards";
import { formatCurrency, formatDateLong, formatTime } from "@/lib/format";
import { statusMeta } from "@/lib/status";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";

export default async function AdminOverviewPage() {
  const user = await requirePageRole("STAFF", "/admin");
  const overview = await getAdminOverview();
  const tz = businessConfig.timezone;

  const maxWeek = Math.max(...overview.week.map((day) => day.count), 1);
  const maxService = Math.max(...overview.topServices.map((s) => s.count), 1);

  const kpis = [
    {
      label: "Turnos hoy",
      value: String(overview.activeTodayCount),
      hint: `${overview.pending} pendientes de confirmar`,
      icon: CalendarDays,
      tone: "bg-brand-50 text-brand-700",
    },
    {
      label: "Ocupación",
      value: `${overview.occupancy}%`,
      hint: `${overview.staffCount} profesionales activos`,
      icon: TrendingUp,
      tone: "bg-gold-300/30 text-ink-800",
    },
    {
      label: "Ingresos del mes",
      value: formatCurrency(overview.monthRevenue),
      hint: `${overview.monthCompleted} turnos completados`,
      icon: Wallet,
      tone: "bg-cream-200 text-ink-800",
    },
    {
      label: "Clientes nuevos",
      value: String(overview.newClients),
      hint: "Este mes",
      icon: UserPlus,
      tone: "bg-sky-50 text-sky-700",
    },
  ];

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-brand-700 text-xs font-semibold tracking-[0.22em] uppercase">
            Panel de administración
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl">
            Buen día, {user.name.split(" ")[0]}
          </h1>
          <p className="text-ink-500 mt-1 text-sm">
            {formatDateLong(new Date(), tz)} · Resumen operativo del estudio
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/appointments"
            className={buttonStyles({ variant: "outline", size: "md" })}
          >
            Ver agenda
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/book" className={buttonStyles({ size: "md" })}>
            Nuevo turno
          </Link>
        </div>
      </header>

      {overview.pending > 0 ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>
            Hay <strong>{overview.pending}</strong> turnos pendientes de confirmación.
          </span>
          <Link
            href="/admin/appointments?status=PENDING"
            className="font-medium underline underline-offset-4"
          >
            Revisarlos
          </Link>
        </div>
      ) : null}

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-ink-500 text-xs font-medium tracking-wider uppercase">
                  {kpi.label}
                </p>
                <p className="font-display mt-2 text-3xl">{kpi.value}</p>
                <p className="text-ink-500 mt-1 text-xs">{kpi.hint}</p>
              </div>
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${kpi.tone}`}
              >
                <kpi.icon className="h-5 w-5" />
              </span>
            </div>
          </Card>
        ))}
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        {/* Agenda de hoy */}
        <Card className="overflow-hidden">
          <div className="border-ink-900/6 flex items-center justify-between border-b px-5 py-4">
            <div>
              <h2 className="text-xl">Agenda de hoy</h2>
              <p className="text-ink-500 text-xs">
                {overview.todayAppointments.length} turnos en total
              </p>
            </div>
            <Link
              href="/admin/appointments"
              className="text-brand-700 text-xs font-medium hover:underline"
            >
              Ver todos
            </Link>
          </div>

          {overview.todayAppointments.length === 0 ? (
            <div className="px-5 py-14 text-center">
              <Clock className="text-ink-500/40 mx-auto h-7 w-7" />
              <p className="text-ink-500 mt-3 text-sm">
                No hay turnos agendados para hoy.
              </p>
            </div>
          ) : (
            <ul className="divide-ink-900/6 divide-y">
              {overview.todayAppointments.slice(0, 9).map((appointment) => (
                <li
                  key={appointment.id}
                  className="flex flex-wrap items-center gap-3 px-5 py-3.5 sm:flex-nowrap"
                >
                  <div className="flex w-16 shrink-0 flex-col">
                    <span className="text-sm font-semibold">
                      {formatTime(appointment.startsAt, tz)}
                    </span>
                    <span className="text-ink-500 text-[11px]">
                      {formatTime(appointment.endsAt, tz)}
                    </span>
                  </div>
                  <span
                    className="hidden h-9 w-1 shrink-0 rounded-full sm:block"
                    style={{ backgroundColor: appointment.service.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {appointment.client.name}
                    </p>
                    <p className="text-ink-500 truncate text-xs">
                      {appointment.service.name} · {appointment.staff.user.name}
                    </p>
                  </div>
                  <Badge tone={statusMeta[appointment.status].tone}>
                    {statusMeta[appointment.status].label}
                  </Badge>
                  <span className="hidden text-sm font-medium sm:block">
                    {formatCurrency(appointment.priceCents)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-6">
          {/* Chart */}
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl">Ocupación semanal</h2>
                <p className="text-ink-500 text-xs">Turnos por día · últimos 7 días</p>
              </div>
              <Badge tone="brand">
                <Users className="h-3.5 w-3.5" />
                {overview.staffCount}
              </Badge>
            </div>
            <div className="mt-6 flex h-36 items-end gap-2">
              {overview.week.map((day) => (
                <div key={day.key} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="text-ink-500 text-[10px] font-medium">
                    {day.count}
                  </span>
                  <div
                    className="bg-brand-600/85 hover:bg-brand-700 w-full rounded-t-lg transition-all"
                    style={{ height: `${Math.max(6, (day.count / maxWeek) * 100)}%` }}
                  />
                  <span className="text-ink-500 text-[10px] capitalize">
                    {day.label.replace(".", "")}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Top services */}
          <Card className="p-5">
            <h2 className="text-xl">Servicios más pedidos</h2>
            <p className="text-ink-500 text-xs">Últimos 7 días</p>
            <div className="mt-5 space-y-4">
              {overview.topServices.length === 0 ? (
                <p className="text-ink-500 text-sm">Sin datos todavía.</p>
              ) : (
                overview.topServices.map((service) => (
                  <div key={service.id}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: service.color }}
                        />
                        {service.name}
                      </span>
                      <span className="text-ink-500 text-xs">{service.count}</span>
                    </div>
                    <div className="bg-cream-200 mt-1.5 h-1.5 overflow-hidden rounded-full">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${(service.count / maxService) * 100}%`,
                          backgroundColor: service.color,
                        }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      <div className="border-ink-900/8 text-ink-500 mt-6 flex items-center gap-3 rounded-2xl border bg-white px-5 py-4 text-sm">
        <Avatar name={user.name} size="sm" color="#0f766e" />
        Sesión iniciada como{" "}
        <span className="text-ink-900 font-medium">{user.email}</span>
        <span className="ml-auto hidden text-xs sm:block">
          {user.role === "ADMIN" ? "Acceso total" : "Acceso profesional"}
        </span>
      </div>
    </div>
  );
}
