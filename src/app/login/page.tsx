import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CalendarCheck, ShieldCheck, Sparkles } from "lucide-react";
import { redirectIfLoggedIn } from "@/lib/auth/page-guards";
import { AuthForm } from "@/components/auth-form";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Ingresar" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  await redirectIfLoggedIn();
  const { next } = await searchParams;

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="bg-ink-900 text-cream-50 relative hidden overflow-hidden p-12 lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(40rem 30rem at 90% 10%, rgba(20,184,166,0.25), transparent 60%), radial-gradient(30rem 20rem at 10% 90%, rgba(212,180,131,0.2), transparent 60%)",
          }}
        />
        <div className="relative">
          <Logo variant="light" />
        </div>

        <div className="relative max-w-md">
          <Sparkles className="text-gold-400 h-6 w-6" />
          <blockquote className="font-display mt-5 text-3xl leading-snug">
            “Antes perdíamos turnos por mensajes cruzados. Ahora la agenda se ordena sola
            y el equipo trabaja tranquilo.”
          </blockquote>
          <p className="text-cream-200/60 mt-5 text-sm">
            Valentina Ríos · Directora de Aurea Studio
          </p>

          <div className="mt-10 space-y-3">
            {[
              { icon: CalendarCheck, text: "Disponibilidad real, sin dobles reservas" },
              { icon: ShieldCheck, text: "Roles y permisos separados por perfil" },
            ].map((item) => (
              <div
                key={item.text}
                className="text-cream-200/80 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm"
              >
                <item.icon className="text-gold-400 h-4 w-4" />
                {item.text}
              </div>
            ))}
          </div>
        </div>

        <p className="text-cream-200/35 relative text-xs">
          © {new Date().getFullYear()} Aurea Studio · Proyecto de portfolio
        </p>
      </aside>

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
          <AuthForm mode="login" next={next} />
        </div>
      </main>
    </div>
  );
}
