"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, CheckCheck, Loader2, UserX, X } from "lucide-react";
import type { AppointmentStatus } from "@prisma/client";
import { buttonStyles } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";

export function AppointmentActions({
  appointmentId,
  status,
}: {
  appointmentId: string;
  status: AppointmentStatus;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");

  async function update(nextStatus: AppointmentStatus, cancelReason?: string) {
    setLoading(nextStatus);
    setError(null);
    try {
      const response = await fetch(`/api/appointments/${appointmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, reason: cancelReason }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "No se pudo actualizar");
        return;
      }
      setCancelOpen(false);
      setReason("");
      router.refresh();
    } catch {
      setError("Error de conexión");
    } finally {
      setLoading(null);
    }
  }

  if (status === "COMPLETED" || status === "CANCELLED" || status === "NO_SHOW") {
    return <span className="text-ink-500 text-xs">—</span>;
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      {error ? (
        <span className="mr-2 text-xs text-red-600" role="alert">
          {error}
        </span>
      ) : null}

      {status === "PENDING" ? (
        <button
          type="button"
          onClick={() => update("CONFIRMED")}
          disabled={loading !== null}
          title="Confirmar turno"
          className={buttonStyles({
            variant: "primary",
            size: "sm",
            className: "h-8 px-3 text-xs",
          })}
        >
          {loading === "CONFIRMED" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
          Confirmar
        </button>
      ) : null}

      {status === "CONFIRMED" ? (
        <button
          type="button"
          onClick={() => update("COMPLETED")}
          disabled={loading !== null}
          title="Marcar como completado"
          className={buttonStyles({
            variant: "outline",
            size: "sm",
            className: "h-8 px-3 text-xs",
          })}
        >
          {loading === "COMPLETED" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <CheckCheck className="h-3.5 w-3.5" />
          )}
          Completar
        </button>
      ) : null}

      <button
        type="button"
        onClick={() => update("NO_SHOW")}
        disabled={loading !== null}
        title="Marcar como no asistió"
        className={buttonStyles({
          variant: "ghost",
          size: "sm",
          className: "h-8 px-2 text-xs",
        })}
      >
        {loading === "NO_SHOW" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <UserX className="h-3.5 w-3.5" />
        )}
      </button>

      <button
        type="button"
        onClick={() => setCancelOpen(true)}
        disabled={loading !== null}
        title="Cancelar turno"
        className={buttonStyles({
          variant: "ghost",
          size: "sm",
          className: "h-8 px-2 text-xs text-red-600 hover:bg-red-50",
        })}
      >
        <X className="h-3.5 w-3.5" />
      </button>

      {cancelOpen ? (
        <div
          className="bg-ink-900/40 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-left shadow-2xl">
            <h2 className="text-xl">Cancelar turno</h2>
            <p className="text-ink-500 mt-1 text-sm">
              El horario se libera automáticamente para otro cliente.
            </p>
            <div className="mt-4">
              <Textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Motivo de la cancelación (opcional)"
                maxLength={300}
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelOpen(false)}
                className={buttonStyles({ variant: "outline", size: "sm" })}
              >
                Volver
              </button>
              <button
                type="button"
                onClick={() => update("CANCELLED", reason)}
                disabled={loading !== null}
                className={buttonStyles({ variant: "danger", size: "sm" })}
              >
                {loading === "CANCELLED" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Cancelar turno
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
