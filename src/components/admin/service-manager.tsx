"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Clock, Loader2, Pencil, Plus, Scissors, Users, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export type ServiceRow = {
  id: string;
  name: string;
  description: string;
  durationMin: number;
  bufferBeforeMin: number;
  bufferAfterMin: number;
  priceCents: number;
  color: string;
  isActive: boolean;
  staffCount: number;
};

type FormState = {
  name: string;
  description: string;
  durationMin: string;
  bufferBeforeMin: string;
  bufferAfterMin: string;
  price: string;
  color: string;
  isActive: boolean;
};

const emptyForm: FormState = {
  name: "",
  description: "",
  durationMin: "45",
  bufferBeforeMin: "0",
  bufferAfterMin: "10",
  price: "15000",
  color: "#0f766e",
  isActive: true,
};

const COLORS = ["#0f766e", "#7e22ce", "#be123c", "#c2410c", "#0369a1", "#b45309"];

export function ServiceManager({ services }: { services: ServiceRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setError(null);
    setOpen(true);
  }

  function openEdit(service: ServiceRow) {
    setEditing(service);
    setForm({
      name: service.name,
      description: service.description,
      durationMin: String(service.durationMin),
      bufferBeforeMin: String(service.bufferBeforeMin),
      bufferAfterMin: String(service.bufferAfterMin),
      price: String(Math.round(service.priceCents / 100)),
      color: service.color,
      isActive: service.isActive,
    });
    setError(null);
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: form.name,
        description: form.description,
        durationMin: Number(form.durationMin),
        bufferBeforeMin: Number(form.bufferBeforeMin),
        bufferAfterMin: Number(form.bufferAfterMin),
        priceCents: Math.round(Number(form.price) * 100),
        color: form.color,
        isActive: form.isActive,
      };

      const response = await fetch(
        editing ? `/api/services/${editing.id}` : "/api/services",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const body = await response.json();
      if (!response.ok) {
        setError(body?.error?.message ?? "No se pudo guardar");
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError("Error de conexión");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(service: ServiceRow) {
    setTogglingId(service.id);
    try {
      await fetch(`/api/services/${service.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !service.isActive }),
      });
      router.refresh();
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-brand-700 text-xs font-semibold tracking-[0.22em] uppercase">
            Catálogo
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl">Servicios</h1>
          <p className="text-ink-500 mt-1 text-sm">
            Duración, buffers y precio. La agenda usa estos datos para calcular
            disponibilidad.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Nuevo servicio
        </Button>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {services.map((service) => (
          <Card
            key={service.id}
            className={cn(
              "flex flex-col p-5 transition-opacity",
              !service.isActive && "opacity-60",
            )}
          >
            <div className="flex items-start justify-between">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: `${service.color}18`,
                  color: service.color,
                }}
              >
                <Scissors className="h-5 w-5" />
              </span>
              <Badge tone={service.isActive ? "success" : "neutral"}>
                {service.isActive ? "Activo" : "Archivado"}
              </Badge>
            </div>

            <h2 className="mt-4 text-xl">{service.name}</h2>
            <p className="text-ink-500 mt-1 line-clamp-2 flex-1 text-sm">
              {service.description}
            </p>

            <div className="text-ink-500 mt-4 flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {service.durationMin} min
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {service.staffCount}
              </span>
              <span className="font-display text-ink-900 ml-auto text-lg">
                {formatCurrency(service.priceCents)}
              </span>
            </div>

            <div className="border-ink-900/6 mt-4 flex items-center justify-between border-t pt-3">
              <button
                type="button"
                onClick={() => toggleActive(service)}
                disabled={togglingId === service.id}
                className="text-ink-500 hover:text-brand-700 text-xs font-medium"
              >
                {togglingId === service.id
                  ? "Guardando..."
                  : service.isActive
                    ? "Archivar"
                    : "Reactivar"}
              </button>
              <button
                type="button"
                onClick={() => openEdit(service)}
                className={buttonStyles({ variant: "ghost", size: "sm" })}
              >
                <Pencil className="h-3.5 w-3.5" />
                Editar
              </button>
            </div>
          </Card>
        ))}
      </div>

      {open ? (
        <div
          className="bg-ink-900/40 fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 py-10 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={save}
            className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-2xl">
                  {editing ? "Editar servicio" : "Nuevo servicio"}
                </h2>
                <p className="text-ink-500 mt-1 text-sm">
                  Los cambios impactan en la disponibilidad al instante.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-ink-500 hover:bg-ink-900/5 rounded-full p-2"
                aria-label="Cerrar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error ? (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            ) : null}

            <div className="mt-5 space-y-4">
              <Field label="Nombre" htmlFor="name">
                <Input
                  id="name"
                  value={form.name}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, name: event.target.value }))
                  }
                  required
                />
              </Field>

              <Field label="Descripción" htmlFor="description">
                <Textarea
                  id="description"
                  value={form.description}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, description: event.target.value }))
                  }
                  required
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Duración (min)" htmlFor="duration">
                  <Input
                    id="duration"
                    type="number"
                    min={5}
                    max={480}
                    value={form.durationMin}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, durationMin: event.target.value }))
                    }
                    required
                  />
                </Field>
                <Field label="Precio (ARS)" htmlFor="price">
                  <Input
                    id="price"
                    type="number"
                    min={0}
                    step={100}
                    value={form.price}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, price: event.target.value }))
                    }
                    required
                  />
                </Field>
                <Field
                  label="Buffer antes (min)"
                  htmlFor="bufferBefore"
                  hint="Preparación previa"
                >
                  <Input
                    id="bufferBefore"
                    type="number"
                    min={0}
                    max={60}
                    value={form.bufferBeforeMin}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        bufferBeforeMin: event.target.value,
                      }))
                    }
                  />
                </Field>
                <Field
                  label="Buffer después (min)"
                  htmlFor="bufferAfter"
                  hint="Limpieza o cierre"
                >
                  <Input
                    id="bufferAfter"
                    type="number"
                    min={0}
                    max={60}
                    value={form.bufferAfterMin}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        bufferAfterMin: event.target.value,
                      }))
                    }
                  />
                </Field>
              </div>

              <div>
                <p className="text-ink-700 mb-1.5 text-sm font-medium">Color</p>
                <div className="flex gap-2">
                  {COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, color }))}
                      className={cn(
                        "h-8 w-8 rounded-full ring-offset-2 transition-all",
                        form.color === color ? "ring-ink-900 ring-2" : "ring-0",
                      )}
                      style={{ backgroundColor: color }}
                      aria-label={`Color ${color}`}
                    />
                  ))}
                </div>
              </div>

              <label className="text-ink-700 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, isActive: event.target.checked }))
                  }
                  className="border-ink-900/20 h-4 w-4 rounded"
                />
                Servicio activo (visible para reservas)
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {editing ? "Guardar cambios" : "Crear servicio"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
