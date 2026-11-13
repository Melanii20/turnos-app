import Link from "next/link";
import { addDays } from "date-fns";
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  Scissors,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { businessConfig } from "@/lib/config";
import { getAvailability } from "@/lib/availability";
import { dayKeyInTz, formatCurrency, formatDateLong, formatTime } from "@/lib/format";
import { fromZonedTime } from "date-fns-tz";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { DemoCredentials } from "@/components/demo-credentials";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const tz = businessConfig.timezone;
  const todayKey = dayKeyInTz(new Date(), tz);
  const tomorrowKey = dayKeyInTz(addDays(new Date(), 1), tz);
  const dayStart = fromZonedTime(`${todayKey}T00:00:00`, tz);
  const dayEnd = fromZonedTime(`${tomorrowKey}T00:00:00`, tz);

  const [services, staff, todayAppointments] = await Promise.all([
    prisma.service.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
      take: 6,
    }),
    prisma.staffProfile.findMany({
      where: { isActive: true },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.appointment.findMany({
      where: {
        status: { in: ["PENDING", "CONFIRMED", "COMPLETED"] },
        startsAt: {
          gte: dayStart,
          lt: dayEnd,
        },
      },
      include: {
        service: true,
        staff: { include: { user: { select: { name: true } } } },
      },
      orderBy: { startsAt: "asc" },
      take: 3,
    }),
  ]);

  let nextSlot: { label: string; staff: string; day: string } | null = null;
  if (services[0]) {
    for (const [key, dayLabel] of [
      [todayKey, "hoy"],
      [tomorrowKey, "mañana"],
    ] as const) {
      try {
        const availability = await getAvailability({
          serviceId: services[0].id,
          date: key,
        });
        const candidate = availability.staff.find((s) => s.slots.length > 0);
        if (candidate?.slots[0]) {
          nextSlot = {
            label: candidate.slots[0].label,
            staff: candidate.name,
            day: dayLabel,
          };
          break;
        }
      } catch {
        // La landing no debe romperse si la disponibilidad falla.
      }
    }
  }

  return (
    <>
      <SiteHeader />

      <main>
        {/* ---------------- HERO ---------------- */}
        <section className="bg-ink-900 text-cream-50 relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{
              backgroundImage:
                "radial-gradient(60rem 40rem at 85% -10%, rgba(20,184,166,0.28), transparent 60%), radial-gradient(40rem 30rem at 5% 110%, rgba(212,180,131,0.18), transparent 60%)",
            }}
          />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
              backgroundSize: "64px 64px",
            }}
          />

          <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pt-16 pb-20 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:pt-24 lg:pb-28">
            <div className="animate-fade-up">
              <span className="text-cream-100/80 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-medium tracking-wide">
                <Sparkles className="text-gold-400 h-3.5 w-3.5" />
                Agenda online para estudios de belleza
              </span>

              <h1 className="mt-6 text-5xl leading-[1.02] text-balance sm:text-6xl lg:text-7xl">
                Tu próximo turno,
                <br />
                <span className="text-gold-400 italic">a un clic.</span>
              </h1>

              <p className="text-cream-200/75 mt-6 max-w-xl text-lg leading-relaxed">
                Disponibilidad en tiempo real, confirmación inmediata y una agenda que se
                ordena sola. Para clientes que valoran su tiempo y equipos que quieren
                trabajar tranquilos.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link
                  href="/book"
                  className={buttonStyles({ variant: "gold", size: "lg" })}
                >
                  Reservar mi turno
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className={buttonStyles({
                    variant: "outline",
                    size: "lg",
                    className:
                      "text-cream-50 border-white/20 bg-transparent hover:bg-white/10",
                  })}
                >
                  Ver el panel del equipo
                </Link>
              </div>

              <div className="mt-12 flex flex-wrap items-center gap-6">
                <div className="flex -space-x-2">
                  {staff.slice(0, 4).map((member) => (
                    <Avatar
                      key={member.id}
                      name={member.user.name}
                      color={member.color}
                      size="md"
                    />
                  ))}
                </div>
                <div className="text-sm">
                  <div className="text-gold-400 flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-current" />
                    ))}
                    <span className="text-cream-50 ml-1.5 font-medium">4.9</span>
                  </div>
                  <p className="text-cream-200/60 mt-0.5">
                    +1.200 turnos gestionados este año
                  </p>
                </div>
              </div>
            </div>

            {/* Mock de agenda */}
            <div
              className="animate-fade-up relative lg:pl-6"
              style={{ animationDelay: "120ms" }}
            >
              <div className="border-gold-400/20 absolute top-10 -left-6 hidden h-40 w-40 rounded-full border lg:block" />
              <div className="relative rounded-[2rem] border border-white/10 bg-white/[0.06] p-3 backdrop-blur-xl">
                <div className="bg-cream-50 text-ink-900 rounded-[1.5rem] p-6 shadow-2xl">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-brand-700 text-xs font-semibold tracking-[0.18em] uppercase">
                        Agenda de hoy
                      </p>
                      <p className="font-display mt-1 text-2xl">
                        {formatDateLong(new Date(), tz)}
                      </p>
                    </div>
                    <Badge tone="success">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      En vivo
                    </Badge>
                  </div>

                  <div className="mt-6 space-y-3">
                    {todayAppointments.length === 0 ? (
                      <div className="border-ink-900/15 text-ink-500 rounded-2xl border border-dashed p-5 text-sm">
                        Todavía no hay turnos cargados para hoy.
                      </div>
                    ) : (
                      todayAppointments.map((appointment) => (
                        <div
                          key={appointment.id}
                          className="border-ink-900/8 flex items-center gap-4 rounded-2xl border bg-white p-3.5"
                        >
                          <div className="bg-cream-100 text-ink-900 flex h-12 w-12 flex-col items-center justify-center rounded-xl">
                            <span className="text-sm leading-none font-semibold">
                              {formatTime(appointment.startsAt, tz)}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {appointment.service.name}
                            </p>
                            <p className="text-ink-500 text-xs">
                              con {appointment.staff.user.name}
                            </p>
                          </div>
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: appointment.service.color }}
                          />
                        </div>
                      ))
                    )}

                    {nextSlot ? (
                      <div className="bg-brand-700 flex items-center justify-between rounded-2xl p-4 text-white">
                        <div>
                          <p className="text-brand-100/80 text-[11px] tracking-wider uppercase">
                            Próximo horario libre · {nextSlot.day}
                          </p>
                          <p className="mt-0.5 text-lg font-semibold">
                            {nextSlot.label} hs
                          </p>
                        </div>
                        <Link
                          href="/book"
                          className="rounded-full bg-white/15 px-4 py-2 text-xs font-medium backdrop-blur transition-colors hover:bg-white/25"
                        >
                          Reservar
                        </Link>
                      </div>
                    ) : null}
                  </div>

                  <div className="border-ink-900/8 text-ink-500 mt-5 flex items-center gap-2 border-t pt-4 text-xs">
                    <ShieldCheck className="text-brand-600 h-4 w-4" />
                    Sin doble reserva. Confirmación al instante.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="relative border-t border-white/10">
            <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-5 py-8 sm:px-8 md:grid-cols-4">
              {[
                { value: "24/7", label: "Reservas online" },
                { value: "< 30s", label: "Para reservar" },
                { value: "0", label: "Turnos superpuestos" },
                { value: "100%", label: "Trazabilidad de cambios" },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="font-display text-gold-400 text-2xl sm:text-3xl">
                    {stat.value}
                  </p>
                  <p className="text-cream-200/55 mt-1 text-xs sm:text-sm">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------- SERVICIOS ---------------- */}
        <section
          id="servicios"
          className="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 sm:px-8"
        >
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="text-brand-700 text-xs font-semibold tracking-[0.22em] uppercase">
                Catálogo
              </p>
              <h2 className="mt-3 text-4xl text-balance sm:text-5xl">
                Servicios pensados al detalle
              </h2>
              <p className="text-ink-500 mt-4 max-w-xl">
                Cada servicio tiene su duración real y su tiempo de preparación. La agenda
                lo respeta, así nadie espera de más.
              </p>
            </div>
            <Link
              href="/book"
              className={buttonStyles({ variant: "outline", size: "md" })}
            >
              Ver disponibilidad
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <Link
                key={service.id}
                href={`/book?service=${service.id}`}
                className="group border-ink-900/8 hover:border-brand-600/25 relative flex flex-col rounded-3xl border bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_-32px_rgba(10,23,20,0.45)]"
              >
                <div className="flex items-start justify-between">
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-2xl"
                    style={{
                      backgroundColor: `${service.color}14`,
                      color: service.color,
                    }}
                  >
                    <Scissors className="h-5 w-5" />
                  </span>
                  <span className="font-display text-xl">
                    {formatCurrency(service.priceCents)}
                  </span>
                </div>
                <h3 className="mt-5 text-xl">{service.name}</h3>
                <p className="text-ink-500 mt-2 flex-1 text-sm leading-relaxed">
                  {service.description}
                </p>
                <div className="border-ink-900/6 mt-5 flex items-center justify-between border-t pt-4">
                  <span className="text-ink-500 inline-flex items-center gap-1.5 text-xs">
                    <Clock className="h-3.5 w-3.5" />
                    {service.durationMin} min
                  </span>
                  <span className="text-brand-700 inline-flex items-center gap-1 text-sm font-medium">
                    Reservar
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ---------------- CÓMO FUNCIONA ---------------- */}
        <section id="como-funciona" className="bg-cream-100 scroll-mt-24 py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-brand-700 text-xs font-semibold tracking-[0.22em] uppercase">
                Cómo funciona
              </p>
              <h2 className="mt-3 text-4xl text-balance sm:text-5xl">
                Tres pasos. Cero fricción.
              </h2>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                {
                  icon: Scissors,
                  step: "01",
                  title: "Elegí el servicio",
                  text: "Duración, precio y profesional a la vista. Sin sorpresas.",
                },
                {
                  icon: CalendarCheck,
                  step: "02",
                  title: "Mirá la disponibilidad real",
                  text: "Solo aparecen horarios que de verdad se pueden reservar.",
                },
                {
                  icon: CheckCircle2,
                  step: "03",
                  title: "Confirmá y listo",
                  text: "Recibís el detalle del turno y podés gestionarlo desde tu cuenta.",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="border-ink-900/8 bg-cream-50 relative rounded-3xl border p-7"
                >
                  <span className="font-display text-ink-900/8 absolute top-5 right-6 text-4xl">
                    {item.step}
                  </span>
                  <span className="bg-brand-700 flex h-12 w-12 items-center justify-center rounded-2xl text-white">
                    <item.icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-6 text-xl">{item.title}</h3>
                  <p className="text-ink-500 mt-2 text-sm leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------- PARA EL EQUIPO ---------------- */}
        <section
          id="equipo"
          className="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 sm:px-8"
        >
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <p className="text-brand-700 text-xs font-semibold tracking-[0.22em] uppercase">
                Para el equipo
              </p>
              <h2 className="mt-3 text-4xl text-balance sm:text-5xl">
                Una agenda que también es un tablero de control
              </h2>
              <p className="text-ink-500 mt-4 max-w-xl">
                Métricas del día, ocupación, ingresos y historial de cada cambio. Todo lo
                que necesitás para decidir sin adivinar.
              </p>

              <ul className="mt-8 space-y-4">
                {[
                  {
                    icon: Users,
                    title: "Roles y permisos reales",
                    text: "Administración, profesionales y clientes con accesos separados.",
                  },
                  {
                    icon: BarChart3,
                    title: "Métricas en vivo",
                    text: "Turnos de hoy, ocupación e ingresos del mes, sin planillas.",
                  },
                  {
                    icon: ShieldCheck,
                    title: "Auditoría de cada cambio",
                    text: "Quién confirmó, canceló o reprogramó, con fecha y motivo.",
                  },
                  {
                    icon: CreditCard,
                    title: "Notificaciones automáticas",
                    text: "Cola de emails tolerante a fallos, con reintentos.",
                  },
                ].map((item) => (
                  <li key={item.title} className="flex gap-4">
                    <span className="bg-brand-50 text-brand-700 mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                      <item.icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-medium">{item.title}</p>
                      <p className="text-ink-500 text-sm">{item.text}</p>
                    </div>
                  </li>
                ))}
              </ul>

              <Link
                href="/login"
                className={buttonStyles({
                  variant: "primary",
                  size: "md",
                  className: "mt-9",
                })}
              >
                Entrar al panel demo
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {/* Mini dashboard mock */}
            <div className="relative">
              <div className="from-brand-100 via-cream-100 to-gold-300/30 absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br blur-2xl" />
              <div className="border-ink-900/8 relative rounded-[2rem] border bg-white p-6 shadow-[0_40px_80px_-40px_rgba(10,23,20,0.5)]">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-ink-500 text-xs tracking-wider uppercase">
                      Resumen de hoy
                    </p>
                    <p className="font-display mt-1 text-2xl">
                      {formatDateLong(new Date(), tz)}
                    </p>
                  </div>
                  <Badge tone="brand">Panel admin</Badge>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  {[
                    { label: "Turnos hoy", value: "12", delta: "+3" },
                    { label: "Ocupación", value: "78%", delta: "+6%" },
                    { label: "Ingresos mes", value: "$1,4M", delta: "+12%" },
                    { label: "Clientes nuevos", value: "8", delta: "+2" },
                  ].map((kpi) => (
                    <div key={kpi.label} className="bg-cream-100 rounded-2xl p-4">
                      <p className="text-ink-500 text-[11px] tracking-wider uppercase">
                        {kpi.label}
                      </p>
                      <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-xl font-semibold">{kpi.value}</span>
                        <span className="text-brand-700 text-[11px] font-medium">
                          {kpi.delta}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-ink-900/8 mt-5 rounded-2xl border p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-ink-700 text-xs font-medium">Ocupación semanal</p>
                    <p className="text-ink-500 text-[11px]">Últimos 7 días</p>
                  </div>
                  <div className="mt-4 flex h-24 items-end gap-2">
                    {[42, 58, 35, 76, 88, 64, 30].map((height, index) => (
                      <div
                        key={index}
                        className="flex flex-1 flex-col items-center gap-1"
                      >
                        <div
                          className="bg-brand-600/80 w-full rounded-t-md"
                          style={{ height: `${height}%` }}
                        />
                        <span className="text-ink-500 text-[9px]">
                          {["L", "M", "M", "J", "V", "S", "D"][index]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------- DEMO ---------------- */}
        <section className="mx-auto max-w-7xl px-5 pb-20 sm:px-8">
          <div className="border-ink-900/8 bg-cream-100 rounded-[2rem] border p-8 sm:p-10">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="text-brand-700 text-xs font-semibold tracking-[0.22em] uppercase">
                  Probá el proyecto
                </p>
                <h2 className="mt-3 text-3xl sm:text-4xl">
                  Entrá con una cuenta de demostración
                </h2>
                <p className="text-ink-500 mt-3 max-w-xl text-sm">
                  Tres perfiles con permisos distintos. Hacé clic en una tarjeta para
                  copiar las credenciales.
                </p>
              </div>
              <Link
                href="/login"
                className={buttonStyles({ variant: "secondary", size: "md" })}
              >
                Ir al login
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-7">
              <DemoCredentials />
            </div>
          </div>
        </section>

        {/* ---------------- CTA ---------------- */}
        <section className="bg-brand-800 relative overflow-hidden py-20 text-white">
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "radial-gradient(40rem 20rem at 80% 20%, rgba(212,180,131,0.35), transparent 70%)",
            }}
          />
          <div className="relative mx-auto flex max-w-4xl flex-col items-center px-5 text-center sm:px-8">
            <Sparkles className="text-gold-400 h-6 w-6" />
            <h2 className="mt-4 text-4xl text-balance sm:text-5xl">
              Menos mensajes. Más turnos.
            </h2>
            <p className="text-brand-100/80 mt-4 max-w-xl">
              Reservá en menos de 30 segundos o explorá el panel con la cuenta de
              administración.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                href="/book"
                className={buttonStyles({ variant: "gold", size: "lg" })}
              >
                Reservar turno
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className={buttonStyles({
                  variant: "outline",
                  size: "lg",
                  className:
                    "border-white/25 bg-transparent text-white hover:bg-white/10",
                })}
              >
                Ver el panel
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
