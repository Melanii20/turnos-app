"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, LayoutDashboard, Scissors, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { Avatar } from "@/components/ui/avatar";
import { LogoutButton } from "@/components/logout-button";
import type { SessionUser } from "@/lib/auth/jwt";

const links = [
  { href: "/admin", label: "Resumen", icon: LayoutDashboard, exact: true },
  { href: "/admin/appointments", label: "Turnos", icon: CalendarDays },
  { href: "/admin/services", label: "Servicios", icon: Scissors },
  { href: "/admin/staff", label: "Equipo", icon: Users },
];

export function AdminSidebar({ user }: { user: SessionUser }) {
  const pathname = usePathname();

  return (
    <aside className="bg-ink-900 text-cream-100 flex flex-col lg:sticky lg:top-0 lg:h-dvh">
      <div className="flex items-center justify-between px-5 py-5 lg:px-6">
        <Logo variant="light" />
        <div className="lg:hidden">
          <LogoutButton className="text-cream-200/70 hover:bg-white/10 hover:text-white" />
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-4 lg:pb-0">
        {links.map((link) => {
          const active = link.exact
            ? pathname === link.href
            : pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                active
                  ? "bg-white/10 text-white"
                  : "text-cream-200/60 hover:text-cream-100 hover:bg-white/5",
              )}
            >
              <link.icon className="h-4 w-4" />
              {link.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto hidden p-4 lg:block">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-2.5">
            <Avatar name={user.name} size="sm" color="#14b8a6" />
            <div className="min-w-0 flex-1">
              <p className="text-cream-50 truncate text-sm font-medium">{user.name}</p>
              <p className="text-cream-200/50 text-[11px]">
                {user.role === "ADMIN" ? "Administración" : "Profesional"}
              </p>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2">
            <Link href="/" className="text-cream-200/50 hover:text-cream-100 text-[11px]">
              Ver sitio
            </Link>
            <LogoutButton className="text-cream-200/60 px-2 py-1 text-xs hover:bg-white/10 hover:text-white" />
          </div>
        </div>
      </div>
    </aside>
  );
}
