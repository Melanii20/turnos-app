"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { addDays, format, parseISO } from "date-fns";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/format";

export type ServiceOption = {
  id: string;
  name: string;
  description: string;
  durationMin: number;
  priceCents: number;
  color: string;
};

export type StaffOption = {
  id: string;
  name: string;
  title: string;
  color: string;
  serviceIds: string[];
};

type AvailabilitySlot = { startsAt: string; endsAt: string; label: string };
type StaffAvailability = {
  staffId: string;
  name: string;
  title: string;
  color: string;
  slots: AvailabilitySlot[];
};
type AvailabilityResponse = {
  date: string;
  timezone: string;
  service: { id: string; name: string; durationMin: number; priceCents: number };
  staff: StaffAvailability[];
};

type ConfirmedAppointment = {
  id: string;
  startsAt: string;
  service: { name: string };
  staff: { user: { name: string } };
};

const STEPS = ["Servicio", "Profesional", "Horario", "Confirmar"] as const;

export function BookingWizard({
  services,
  staff,
  initialServiceId,
  todayKey,
  clientName,
}: {
  services: ServiceOption[];
  staff: StaffOption[];
  initialServiceId?: string;
  todayKey: string;
  clientName: string;
}) {
  const [step, setStep] = useState(initialServiceId ? 2 : 1);
  const [serviceId, setServiceId] = useState(initialServiceId ?? "");
  const [staffId, setStaffId] = useState<string>("any");
  const [dateKey, setDateKey] = useState(todayKey);
  const [slot, setSlot] = useState<AvailabilitySlot | null>(null);
  const [notes, setNotes] = useState("");
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedAppointment | null>(null);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const slotStaffName =
    (slot as (AvailabilitySlot & { staffNames?: string[] }) | null)?.staffNames?.[0] ??
    null;

  const eligibleStaff = useMemo(
    () => staff.filter((member) => !service || member.serviceIds.includes(service.id)),
    [staff, service],
  );

  // Si el servicio cambia y el profesional ya no lo realiza, caemos a "cualquiera".
  const activeStaffId =
    staffId !== "any" && !eligibleStaff.some((member) => member.id === staffId)
      ? "any"
      : staffId;

  const selectedStaff =
    activeStaffId === "any" ? null : (staff.find((s) => s.id === activeStaffId) ?? null);

  const days = useMemo(() => {
    const base = parseISO(todayKey);
    return Array.from({ length: 21 }, (_, index) => {
      const day = addDays(base, index);
      return {
        key: format(day, "yyyy-MM-dd"),
        weekday: new Intl.DateTimeFormat("es-AR", { weekday: "short" }).format(day),
        dayNumber: format(day, "d"),
        month: new Intl.DateTimeFormat("es-AR", { month: "short" }).format(day),
      };
    });
  }, [todayKey]);

  // Cargamos disponibilidad cuando cambia el paso, el servicio o la fecha.
  // El estado de "cargando" se activa en los handlers, no en el efecto.
  useEffect(() => {
    if (step !== 3 || !serviceId) return;
    const controller = new AbortController();
    let cancelled = false;

    const params = new URLSearchParams({ serviceId, date: dateKey });
    if (activeStaffId !== "any") params.set("staffId", activeStaffId);

    fetch(`/api/availability?${params.toString()}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload?.error?.message ?? "Error");
        if (!cancelled) setAvailability(payload.data as AvailabilityResponse);
      })
      .catch((err: unknown) => {
        if (cancelled || (err instanceof Error && err.name === "AbortError")) return;
        setError("No pudimos cargar la disponibilidad. Probá de nuevo.");
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [step, serviceId, activeStaffId, dateKey, refreshToken]);

  const mergedSlots = useMemo(() => {
    if (!availability) return [] as Array<AvailabilitySlot & { staffNames: string[] }>;
    const map = new Map<string, AvailabilitySlot & { staffNames: string[] }>();
    for (const member of availability.staff) {
      for (const item of member.slots) {
        const existing = map.get(item.startsAt);
        if (existing) existing.staffNames.push(member.name);
        else map.set(item.startsAt, { ...item, staffNames: [member.name] });
      }
    }
    return [...map.values()].sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
    );
  }, [availability]);

  const slotsForSelection = useMemo(() => {
    if (activeStaffId === "any") return mergedSlots;
    const member = availability?.staff.find((s) => s.staffId === activeStaffId);
    return (member?.slots ?? []).map((item) => ({ ...item, staffNames: [member!.name] }));
  }, [availability, mergedSlots, activeStaffId]);

  const groups = useMemo(() => {
    const result = { morning: [], afternoon: [], evening: [] } as Record<
      "morning" | "afternoon" | "evening",
      typeof slotsForSelection
    >;
    for (const item of slotsForSelection) {
      const hour = Number(item.label.slice(0, 2));
      if (hour < 12) result.morning.push(item);
      else if (hour < 17) result.afternoon.push(item);
      else result.evening.push(item);
    }
    return result;
  }, [slotsForSelection]);

  function goToStep(next: number) {
    if (next === 3) {
      setLoadingSlots(true);
      setSlot(null);
      setError(null);
    }
    setStep(next);
  }

  async function confirm() {
    if (!service || !slot) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: service.id,
          staffId: activeStaffId === "any" ? undefined : activeStaffId,
          startsAt: slot.startsAt,
          notes,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "No pudimos confirmar el turno");
        if (
          payload?.error?.code === "SLOT_TAKEN" ||
          payload?.error?.code === "SLOT_UNAVAILABLE"
        ) {
          setStep(3);
          setSlot(null);
          setAvailability(null);
          setRefreshToken((value) => value + 1);
        }
        return;
      }
      setConfirmed(payload.data.appointment as ConfirmedAppointment);
    } catch {
      setError("Error de conexión. Intentá nuevamente.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="border-brand-600/15 rounded-[2rem] border bg-white p-8 text-center shadow-[0_30px_80px_-50px_rgba(10,23,20,0.5)] sm:p-12">
          <span className="bg-brand-50 text-brand-700 mx-auto flex h-16 w-16 items-center justify-center rounded-full">
            <CheckCircle2 className="h-8 w-8" />
          </span>
          <h2 className="mt-6 text-3xl">¡Turno confirmado!</h2>
          <p className="text-ink-500 mt-2">
            Te enviamos el detalle por email. Podés gestionarlo desde tu agenda.
          </p>

          <div className="bg-cream-100 mt-8 space-y-3 rounded-2xl p-5 text-left">
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-500">Servicio</span>
              <span className="font-medium">{confirmed.service.name}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-500">Profesional</span>
              <span className="font-medium">{confirmed.staff.user.name}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-500">Fecha</span>
              <span className="font-medium">
                {new Intl.DateTimeFormat("es-AR", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                }).format(new Date(confirmed.startsAt))}
              </span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/dashboard" className={buttonStyles({ size: "lg" })}>
              Ver mi agenda
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setConfirmed(null);
                setStep(1);
                setSlot(null);
                setNotes("");
              }}
              className={buttonStyles({ variant: "outline", size: "lg" })}
            >
              Reservar otro turno
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div>
        {/* Stepper */}
        <ol className="flex items-center gap-2 sm:gap-3">
          {STEPS.map((label, index) => {
            const number = index + 1;
            const isDone = step > number;
            const isCurrent = step === number;
            return (
              <li key={label} className="flex flex-1 items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (number < step) setStep(number);
                  }}
                  disabled={number > step}
                  className={cn(
                    "flex items-center gap-2 rounded-full px-1 py-1 text-left text-xs font-medium transition-colors sm:text-sm",
                    isCurrent && "text-brand-800",
                    isDone && "text-ink-700 hover:text-brand-700",
                    !isCurrent && !isDone && "text-ink-500/60",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                      isCurrent && "bg-brand-700 text-white",
                      isDone && "bg-brand-100 text-brand-800",
                      !isCurrent && !isDone && "bg-cream-200 text-ink-500",
                    )}
                  >
                    {isDone ? <Check className="h-3.5 w-3.5" /> : number}
                  </span>
                  <span className="hidden sm:inline">{label}</span>
                </button>
                {index < STEPS.length - 1 ? (
                  <span
                    className={cn(
                      "h-px flex-1",
                      step > number ? "bg-brand-600/40" : "bg-ink-900/10",
                    )}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>

        <div className="border-ink-900/8 mt-8 rounded-[2rem] border bg-white p-6 shadow-[0_20px_60px_-45px_rgba(10,23,20,0.5)] sm:p-8">
          {error ? (
            <div
              role="alert"
              className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          ) : null}

          {/* STEP 1 */}
          {step === 1 ? (
            <div>
              <h2 className="text-2xl">¿Qué servicio querés?</h2>
              <p className="text-ink-500 mt-1 text-sm">
                Elegí una opción para ver los horarios disponibles.
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {services.map((item) => {
                  const active = serviceId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setServiceId(item.id);
                        setStaffId("any");
                        setSlot(null);
                      }}
                      className={cn(
                        "group relative rounded-2xl border p-5 text-left transition-all",
                        active
                          ? "border-brand-600 bg-brand-50/60 ring-brand-600/10 ring-4"
                          : "border-ink-900/10 hover:border-ink-900/25 bg-white",
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-xs font-semibold"
                          style={{
                            backgroundColor: `${item.color}18`,
                            color: item.color,
                          }}
                        >
                          {item.durationMin}′
                        </span>
                        {active ? (
                          <span className="bg-brand-700 flex h-6 w-6 items-center justify-center rounded-full text-white">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-3 font-medium">{item.name}</p>
                      <p className="text-ink-500 mt-1 line-clamp-2 text-xs leading-relaxed">
                        {item.description}
                      </p>
                      <p className="text-ink-900 mt-3 text-sm font-semibold">
                        {formatCurrency(item.priceCents)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* STEP 2 */}
          {step === 2 ? (
            <div>
              <h2 className="text-2xl">¿Con quién querés atenderte?</h2>
              <p className="text-ink-500 mt-1 text-sm">
                Podés elegir un profesional o dejar que asignemos el primero libre.
              </p>
              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  aria-pressed={staffId === "any"}
                  onClick={() => {
                    setStaffId("any");
                    setSlot(null);
                  }}
                  className={cn(
                    "flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-all",
                    staffId === "any"
                      ? "border-brand-600 bg-brand-50/60 ring-brand-600/10 ring-4"
                      : "border-ink-900/10 hover:border-ink-900/25",
                  )}
                >
                  <span className="bg-brand-100 text-brand-800 flex h-11 w-11 items-center justify-center rounded-full">
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <span className="flex-1">
                    <span className="block font-medium">Cualquiera disponible</span>
                    <span className="text-ink-500 block text-xs">
                      Te mostramos todos los horarios libres del equipo.
                    </span>
                  </span>
                  {staffId === "any" ? (
                    <Check className="text-brand-700 h-5 w-5" />
                  ) : null}
                </button>

                {eligibleStaff.map((member) => {
                  const active = staffId === member.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setStaffId(member.id);
                        setSlot(null);
                      }}
                      className={cn(
                        "flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-all",
                        active
                          ? "border-brand-600 bg-brand-50/60 ring-brand-600/10 ring-4"
                          : "border-ink-900/10 hover:border-ink-900/25",
                      )}
                    >
                      <Avatar name={member.name} color={member.color} />
                      <span className="flex-1">
                        <span className="block font-medium">{member.name}</span>
                        <span className="text-ink-500 block text-xs">{member.title}</span>
                      </span>
                      {active ? <Check className="text-brand-700 h-5 w-5" /> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* STEP 3 */}
          {step === 3 ? (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl">Elegí fecha y horario</h2>
                  <p className="text-ink-500 mt-1 text-sm">
                    Mostramos solo horarios realmente disponibles.
                  </p>
                </div>
                <Badge tone="brand">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {selectedStaff ? selectedStaff.name : "Todo el equipo"}
                </Badge>
              </div>

              <div className="scrollbar-slim mt-5 flex gap-2 overflow-x-auto pb-2">
                {days.map((day) => {
                  const active = dateKey === day.key;
                  return (
                    <button
                      key={day.key}
                      type="button"
                      data-date={day.key}
                      onClick={() => {
                        setDateKey(day.key);
                        setSlot(null);
                        setError(null);
                        setLoadingSlots(true);
                      }}
                      className={cn(
                        "flex min-w-[64px] shrink-0 flex-col items-center rounded-2xl border px-3 py-2.5 transition-all",
                        active
                          ? "border-brand-700 bg-brand-700 text-white"
                          : "border-ink-900/10 text-ink-700 hover:border-ink-900/25 bg-white",
                      )}
                    >
                      <span
                        className={cn(
                          "text-[10px] tracking-wider uppercase",
                          active ? "text-brand-100/80" : "text-ink-500",
                        )}
                      >
                        {day.weekday}
                      </span>
                      <span className="text-lg leading-tight font-semibold">
                        {day.dayNumber}
                      </span>
                      <span
                        className={cn(
                          "text-[10px]",
                          active ? "text-brand-100/70" : "text-ink-500",
                        )}
                      >
                        {day.month}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 min-h-[240px]">
                {loadingSlots ? (
                  <div className="text-ink-500 flex h-56 flex-col items-center justify-center gap-3 text-sm">
                    <Loader2 className="text-brand-700 h-6 w-6 animate-spin" />
                    Buscando horarios libres...
                  </div>
                ) : slotsForSelection.length === 0 ? (
                  <div className="border-ink-900/15 flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed text-center">
                    <Clock className="text-ink-500/50 h-7 w-7" />
                    <p className="mt-3 font-medium">No hay horarios ese día</p>
                    <p className="text-ink-500 mt-1 max-w-xs text-sm">
                      Probá con otra fecha o con otro profesional.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {(
                      [
                        ["morning", "Mañana"],
                        ["afternoon", "Tarde"],
                        ["evening", "Noche"],
                      ] as const
                    ).map(([key, label]) =>
                      groups[key].length > 0 ? (
                        <div key={key}>
                          <p className="text-ink-500 text-xs font-semibold tracking-wider uppercase">
                            {label}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {groups[key].map((item) => {
                              const active = slot?.startsAt === item.startsAt;
                              return (
                                <button
                                  key={item.startsAt}
                                  type="button"
                                  data-time={item.label}
                                  aria-pressed={active}
                                  onClick={() => setSlot(item)}
                                  className={cn(
                                    "rounded-xl border px-3.5 py-2 text-sm font-medium transition-all",
                                    active
                                      ? "border-brand-700 bg-brand-700 text-white"
                                      : "border-ink-900/12 text-ink-800 hover:border-brand-600/50 hover:text-brand-800 bg-white",
                                  )}
                                  title={
                                    item.staffNames.length > 1
                                      ? `Disponible con ${item.staffNames.join(", ")}`
                                      : item.staffNames[0]
                                  }
                                >
                                  {item.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : null,
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {/* STEP 4 */}
          {step === 4 ? (
            <div>
              <h2 className="text-2xl">Confirmá tu turno</h2>
              <p className="text-ink-500 mt-1 text-sm">
                Revisá el detalle y dejanos un comentario si lo necesitás.
              </p>

              <div className="bg-cream-100 mt-6 space-y-3 rounded-2xl p-5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-500">Servicio</span>
                  <span className="font-medium">{service?.name}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-500">Profesional</span>
                  <span className="font-medium">
                    {selectedStaff
                      ? selectedStaff.name
                      : (slotStaffName ?? "Cualquiera disponible")}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-500">Duración</span>
                  <span className="font-medium">{service?.durationMin} minutos</span>
                </div>
                <div className="border-ink-900/8 flex items-center justify-between border-t pt-3 text-base">
                  <span className="text-ink-500">Total</span>
                  <span className="font-semibold">
                    {service ? formatCurrency(service.priceCents) : ""}
                  </span>
                </div>
              </div>

              <div className="mt-5">
                <label
                  htmlFor="notes"
                  className="text-ink-700 mb-1.5 block text-sm font-medium"
                >
                  Comentarios (opcional)
                </label>
                <Textarea
                  id="notes"
                  placeholder="Ej: necesito estacionamiento, es mi primera visita..."
                  value={notes}
                  maxLength={500}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </div>

              <p className="text-ink-500 mt-4 flex items-start gap-2 text-xs">
                <UserRound className="mt-0.5 h-4 w-4 shrink-0" />
                La reserva queda a nombre de {clientName}. Podés cancelar sin costo hasta
                2 horas antes.
              </p>
            </div>
          ) : null}

          {/* Footer nav */}
          <div className="border-ink-900/8 mt-8 flex items-center justify-between gap-3 border-t pt-5">
            <button
              type="button"
              onClick={() => setStep((current) => Math.max(1, current - 1))}
              disabled={step === 1 || submitting}
              className={buttonStyles({
                variant: "ghost",
                size: "md",
                className: step === 1 ? "invisible" : "",
              })}
            >
              <ArrowLeft className="h-4 w-4" />
              Atrás
            </button>

            {step < 4 ? (
              <Button
                type="button"
                size="md"
                disabled={
                  (step === 1 && !serviceId) ||
                  (step === 3 && !slot) ||
                  (step === 2 && eligibleStaff.length === 0)
                }
                onClick={() => goToStep(Math.min(4, step + 1))}
              >
                Continuar
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                size="md"
                onClick={confirm}
                disabled={submitting || !slot}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {submitting ? "Confirmando..." : "Confirmar turno"}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Summary */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="border-ink-900/8 rounded-[2rem] border bg-white p-6">
          <p className="text-brand-700 text-xs font-semibold tracking-[0.18em] uppercase">
            Tu reserva
          </p>

          <div className="mt-4 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <span className="bg-cream-100 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
                <Sparkles className="text-ink-700 h-4 w-4" />
              </span>
              <div>
                <p className="text-ink-500 text-xs">Servicio</p>
                <p className="font-medium">{service?.name ?? "Sin elegir"}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="bg-cream-100 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
                <UserRound className="text-ink-700 h-4 w-4" />
              </span>
              <div>
                <p className="text-ink-500 text-xs">Profesional</p>
                <p className="font-medium">
                  {selectedStaff ? selectedStaff.name : "Cualquiera disponible"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="bg-cream-100 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
                <CalendarDays className="text-ink-700 h-4 w-4" />
              </span>
              <div>
                <p className="text-ink-500 text-xs">Fecha y hora</p>
                <p className="font-medium">
                  {slot
                    ? `${new Intl.DateTimeFormat("es-AR", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                      }).format(new Date(slot.startsAt))} · ${slot.label} hs`
                    : "Sin elegir"}
                </p>
              </div>
            </div>
          </div>

          <div className="border-ink-900/8 mt-5 flex items-center justify-between border-t pt-4">
            <span className="text-ink-500 text-sm">Total</span>
            <span className="font-display text-2xl">
              {service ? formatCurrency(service.priceCents) : "—"}
            </span>
          </div>

          <p className="text-ink-500 mt-4 text-xs leading-relaxed">
            Sin cargos por reservar. Si necesitás cancelar, podés hacerlo hasta 2 horas
            antes desde tu agenda.
          </p>
        </div>
      </aside>
    </div>
  );
}
