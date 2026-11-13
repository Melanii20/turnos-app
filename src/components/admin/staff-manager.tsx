"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Loader2, Mail, Plus, Users, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type StaffRow = {
  id: string;
  name: string;
  email: string;
  title: string;
  bio: string | null;
  color: string;
  services: { id: string; name: string; color: string }[];
};

export type ServiceOption = { id: string; name: string; color: string };

const COLORS = ["#0f766e", "#7e22ce", "#be123c", "#c2410c", "#0369a1", "#b45309"];

export function StaffManager({
  staff,
  services,
}: {
  staff: StaffRow[];
  services: ServiceOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    title: "",
    bio: "",
    password: "",
    color: COLORS[0]!,
    serviceIds: [] as string[],
  });

  function openCreate() {
    setForm({
      name: "",
      email: "",
      title: "",
      bio: "",
      password: "",
      color: COLORS[0]!,
      serviceIds: [],
    });
    setError(null);
    setTempPassword(null);
    setOpen(true);
  }

  function toggleService(id: string) {
    setForm((prev) => ({
      ...prev,
      serviceIds: prev.serviceIds.includes(id)
        ? prev.serviceIds.filter((serviceId) => serviceId !== id)
        : [...prev.serviceIds, id],
    }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          title: form.title,
          bio: form.bio,
          color: form.color,
          serviceIds: form.serviceIds,
          password: form.password || undefined,
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        setError(body?.error?.message ?? "No se pudo crear el profesional");
        return;
      }
      setTempPassword(body?.data?.temporaryPassword ?? null);
      router.refresh();
      if (!body?.data?.temporaryPassword) setOpen(false);
    } catch {
      setError("Error de conexión");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-brand-700 text-xs font-semibold tracking-[0.22em] uppercase">
            Equipo
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl">Profesionales</h1>
          <p className="text-ink-500 mt-1 text-sm">
            Cada profesional define qué servicios toma y su horario de trabajo.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Agregar profesional
        </Button>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {staff.map((member) => (
          <Card key={member.id} className="p-5">
            <div className="flex items-start gap-3">
              <Avatar name={member.name} color={member.color} size="lg" />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg">{member.name}</h2>
                <p className="text-ink-500 text-sm">{member.title}</p>
                <p className="text-ink-500 mt-1 inline-flex items-center gap-1 truncate text-xs">
                  <Mail className="h-3 w-3" />
                  {member.email}
                </p>
              </div>
            </div>

            {member.bio ? (
              <p className="text-ink-500 mt-4 line-clamp-2 text-sm">{member.bio}</p>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-1.5">
              {member.services.map((service) => (
                <Badge key={service.id} tone="neutral">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: service.color }}
                  />
                  {service.name}
                </Badge>
              ))}
            </div>

            <div className="border-ink-900/6 text-ink-500 mt-4 flex items-center gap-2 border-t pt-3 text-xs">
              <Users className="h-3.5 w-3.5" />
              {member.services.length} servicios asignados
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
                <h2 className="text-2xl">Nuevo profesional</h2>
                <p className="text-ink-500 mt-1 text-sm">
                  Se crea su usuario y su agenda con horario de lunes a sábado.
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

            {tempPassword ? (
              <div className="border-brand-600/20 bg-brand-50 text-brand-900 mt-4 rounded-xl border px-4 py-3 text-sm">
                Profesional creado. Contraseña temporal:{" "}
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">
                  {tempPassword}
                </code>
              </div>
            ) : null}

            <div className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nombre" htmlFor="staff-name">
                  <Input
                    id="staff-name"
                    value={form.name}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, name: event.target.value }))
                    }
                    required
                  />
                </Field>
                <Field label="Email" htmlFor="staff-email">
                  <Input
                    id="staff-email"
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, email: event.target.value }))
                    }
                    required
                  />
                </Field>
              </div>

              <Field label="Puesto" htmlFor="staff-title">
                <Input
                  id="staff-title"
                  placeholder="Ej: Colorista senior"
                  value={form.title}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, title: event.target.value }))
                  }
                  required
                />
              </Field>

              <Field label="Bio (opcional)" htmlFor="staff-bio">
                <Textarea
                  id="staff-bio"
                  value={form.bio}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, bio: event.target.value }))
                  }
                />
              </Field>

              <Field
                label="Contraseña inicial (opcional)"
                htmlFor="staff-password"
                hint="Si la dejás vacía generamos una temporal."
              >
                <Input
                  id="staff-password"
                  type="text"
                  value={form.password}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, password: event.target.value }))
                  }
                  placeholder="Mínimo 8 caracteres, con número"
                />
              </Field>

              <div>
                <p className="text-ink-700 mb-1.5 text-sm font-medium">
                  Servicios que realiza
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {services.map((service) => {
                    const checked = form.serviceIds.includes(service.id);
                    return (
                      <button
                        key={service.id}
                        type="button"
                        onClick={() => toggleService(service.id)}
                        className={cn(
                          "flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                          checked
                            ? "border-brand-600 bg-brand-50/60 text-brand-900"
                            : "border-ink-900/10 text-ink-700 hover:border-ink-900/25",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-4 w-4 items-center justify-center rounded border",
                            checked
                              ? "border-brand-700 bg-brand-700 text-white"
                              : "border-ink-900/25",
                          )}
                        >
                          {checked ? <Check className="h-3 w-3" /> : null}
                        </span>
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: service.color }}
                        />
                        {service.name}
                      </button>
                    );
                  })}
                </div>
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
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cerrar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Crear profesional
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
