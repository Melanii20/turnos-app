"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff, Loader2, LogIn, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

type Mode = "login" | "register";

type FieldErrors = Record<string, string>;

const demoAccounts = [
  { label: "Admin", email: "admin@aurea.studio", password: "Admin123!" },
  { label: "Profesional", email: "camila@aurea.studio", password: "Staff123!" },
  { label: "Cliente", email: "cliente@demo.com", password: "Cliente123!" },
];

export function AuthForm({ mode, next }: { mode: Mode; next?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });

  const isLogin = mode === "login";

  function update(key: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: "" }));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setFieldErrors({});

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isLogin
            ? { email: form.email, password: form.password }
            : {
                name: form.name,
                email: form.email,
                phone: form.phone,
                password: form.password,
              },
        ),
      });

      const payload = await response.json();

      if (!response.ok) {
        setError(payload?.error?.message ?? "No pudimos completar la operación");
        const fields = payload?.error?.details?.fields;
        if (Array.isArray(fields)) {
          setFieldErrors(
            Object.fromEntries(
              fields.map((field: { path: string; message: string }) => [
                field.path,
                field.message,
              ]),
            ),
          );
        }
        return;
      }

      const role = payload?.data?.user?.role;
      const destination =
        next && next.startsWith("/") ? next : role === "CLIENT" ? "/dashboard" : "/admin";
      router.push(destination);
      router.refresh();
    } catch {
      setError("Error de conexión. Revisá tu red e intentá de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(account: (typeof demoAccounts)[number]) {
    setForm((prev) => ({
      ...prev,
      email: account.email,
      password: account.password,
    }));
    setError(null);
    setFieldErrors({});
  }

  return (
    <div>
      <div className="mb-7">
        <p className="text-brand-700 text-xs font-semibold tracking-[0.22em] uppercase">
          {isLogin ? "Bienvenido de nuevo" : "Creá tu cuenta"}
        </p>
        <h1 className="mt-2 text-4xl">
          {isLogin ? "Ingresá a tu agenda" : "Empezá en 30 segundos"}
        </h1>
        <p className="text-ink-500 mt-2 text-sm">
          {isLogin
            ? "Gestioná tus turnos o entrá al panel del equipo."
            : "Creá tu cuenta de cliente para reservar y gestionar tus turnos."}
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {!isLogin ? (
          <Field label="Nombre y apellido" htmlFor="name" error={fieldErrors.name}>
            <Input
              id="name"
              name="name"
              autoComplete="name"
              placeholder="Sofía Gómez"
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              required
            />
          </Field>
        ) : null}

        <Field label="Email" htmlFor="email" error={fieldErrors.email}>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="vos@email.com"
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
            required
          />
        </Field>

        {!isLogin ? (
          <Field
            label="Teléfono (opcional)"
            htmlFor="phone"
            error={fieldErrors.phone}
            hint="Lo usamos solo para avisos del turno."
          >
            <Input
              id="phone"
              name="phone"
              autoComplete="tel"
              placeholder="+54 9 11 5555-0000"
              value={form.phone}
              onChange={(e) => update("phone", e.target.value)}
            />
          </Field>
        ) : null}

        <Field label="Contraseña" htmlFor="password" error={fieldErrors.password}>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={isLogin ? "current-password" : "new-password"}
              placeholder="••••••••"
              className="pr-11"
              value={form.password}
              onChange={(e) => update("password", e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="text-ink-500 hover:bg-ink-900/5 absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1.5"
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </Field>

        {!isLogin ? (
          <p className="text-ink-500 text-xs">
            Mínimo 8 caracteres, con al menos una letra y un número.
          </p>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isLogin ? (
            <LogIn className="h-4 w-4" />
          ) : (
            <UserPlus className="h-4 w-4" />
          )}
          {loading ? "Procesando..." : isLogin ? "Ingresar" : "Crear cuenta"}
        </Button>
      </form>

      {isLogin ? (
        <div className="mt-6">
          <p className="text-ink-500 text-xs font-medium tracking-wider uppercase">
            Cuentas de demostración
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {demoAccounts.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => fillDemo(account)}
                className="border-ink-900/10 text-ink-700 hover:border-brand-600/40 hover:text-brand-800 rounded-full border bg-white px-3 py-1.5 text-xs transition-colors"
              >
                Usar {account.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <p className="text-ink-500 mt-7 text-sm">
        {isLogin ? "¿Todavía no tenés cuenta?" : "¿Ya tenés una cuenta?"}{" "}
        <Link
          href={isLogin ? "/register" : "/login"}
          className="text-brand-700 font-medium underline-offset-4 hover:underline"
        >
          {isLogin ? "Registrate" : "Ingresá"}
        </Link>
      </p>
    </div>
  );
}
