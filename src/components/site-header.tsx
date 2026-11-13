import Link from "next/link";
import { ArrowRight, CalendarDays, LayoutDashboard } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { Logo } from "@/components/logo";
import { LogoutButton } from "@/components/logout-button";
import { Avatar } from "@/components/ui/avatar";
import { buttonStyles } from "@/components/ui/button";

export async function SiteHeader() {
  const user = await getSession();

  return (
    <header className="border-ink-900/8 bg-cream-50/85 sticky top-0 z-40 border-b backdrop-blur-xl">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-6 px-5 py-4 sm:px-8">
        <Logo />

        <nav className="text-ink-700 hidden items-center gap-8 text-sm md:flex">
          <Link href="/#servicios" className="hover:text-brand-700 transition-colors">
            Servicios
          </Link>
          <Link href="/#como-funciona" className="hover:text-brand-700 transition-colors">
            Cómo funciona
          </Link>
          <Link href="/#equipo" className="hover:text-brand-700 transition-colors">
            Para el equipo
          </Link>
        </nav>

        {user ? (
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href={user.role === "CLIENT" ? "/dashboard" : "/admin"}
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              {user.role === "CLIENT" ? (
                <CalendarDays className="h-4 w-4" />
              ) : (
                <LayoutDashboard className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {user.role === "CLIENT" ? "Mi agenda" : "Panel"}
              </span>
            </Link>
            <div className="border-ink-900/8 flex items-center gap-2 rounded-full border bg-white py-1 pr-1 pl-1 sm:pr-3">
              <Avatar name={user.name} size="sm" />
              <span className="text-ink-700 hidden text-sm font-medium sm:inline">
                {user.name.split(" ")[0]}
              </span>
            </div>
            <LogoutButton />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className={buttonStyles({ variant: "ghost", size: "sm" })}
            >
              Ingresar
            </Link>
            <Link
              href="/book"
              className={buttonStyles({ variant: "primary", size: "sm" })}
            >
              Reservar turno
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
