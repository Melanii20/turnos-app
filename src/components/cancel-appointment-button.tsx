"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, X } from "lucide-react";
import { Button, buttonStyles } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";

export function CancelAppointmentButton({
  appointmentId,
  disabled,
  disabledReason,
}: {
  appointmentId: string;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/appointments/${appointmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CANCELLED", reason }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "No pudimos cancelar el turno");
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError("Error de conexión. Intentá de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        title={disabled ? disabledReason : undefined}
        className={buttonStyles({
          variant: "ghost",
          size: "sm",
          className: "text-red-600 hover:bg-red-50",
        })}
      >
        Cancelar
      </button>

      {open ? (
        <div
          className="bg-ink-900/40 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <h2 id="cancel-title" className="text-2xl">
                Cancelar turno
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-ink-500 hover:bg-ink-900/5 rounded-full p-2"
                aria-label="Cerrar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-ink-500 mt-2 text-sm">
              El horario vuelve a quedar disponible para otras personas. Contanos el
              motivo (opcional).
            </p>

            {error ? (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            ) : null}

            <div className="mt-4">
              <Textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Ej: me surgió un imprevisto"
                maxLength={300}
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>
                Volver
              </Button>
              <Button variant="danger" onClick={cancel} disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Sí, cancelar
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
