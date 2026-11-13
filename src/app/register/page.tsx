import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { redirectIfLoggedIn } from "@/lib/auth/page-guards";
import { AuthForm } from "@/components/auth-form";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function RegisterPage() {
  await redirectIfLoggedIn();

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <main className="flex flex-col px-5 py-8 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between lg:hidden">
          <Logo />
          <Link
            href="/"
            className="text-ink-500 hover:text-ink-900 inline-flex items-center gap-1.5 text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            Inicio
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <AuthForm mode="register" />
        </div>
      </main>

      <aside className="bg-cream-100 relative hidden overflow-hidden p-12 lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              "radial-gradient(35rem 25rem at 80% 15%, rgba(20,184,166,0.14), transparent 65%), radial-gradient(25rem 20rem at 15% 85%, rgba(212,180,131,0.25), transparent 65%)",
          }}
        />
        <div className="relative flex justify-end">
          <Logo />
        </div>

        <div className="relative max-w-md">
          <h2 className="font-display text-3xl leading-snug">
            Tu agenda, tus reglas. Sin llamados ni idas y vueltas.
          </h2>
          <ul className="mt-8 space-y-4">
            {[
              "Reservá y cancelá cuando quieras",
              "Recordatorios automáticos antes del turno",
              "Historial completo de tus visitas",
              "Elegí profesional, servicio y horario",
            ].map((item) => (
              <li key={item} className="text-ink-700 flex items-start gap-3 text-sm">
                <CheckCircle2 className="text-brand-700 mt-0.5 h-5 w-5 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-ink-500 relative text-xs">
          Al crear una cuenta aceptás las políticas de demostración del proyecto.
        </p>
      </aside>
    </div>
  );
}
