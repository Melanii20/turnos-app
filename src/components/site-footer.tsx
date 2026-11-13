import Link from "next/link";
import { AtSign, Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="bg-ink-900 text-cream-100">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo variant="light" />
          <p className="text-cream-200/70 mt-5 max-w-sm text-sm leading-relaxed">
            Agenda online para estudios de belleza. Turnos sin llamadas, sin
            superposiciones y con recordatorios automáticos.
          </p>
          <p className="text-cream-200/40 mt-6 text-xs">
            Proyecto de portfolio. Los datos y las cuentas son de demostración.
          </p>
        </div>

        <div>
          <h3 className="text-cream-200/50 text-xs font-semibold tracking-[0.2em]">
            EXPLORAR
          </h3>
          <ul className="text-cream-200/80 mt-4 space-y-3 text-sm">
            <li>
              <Link href="/#servicios" className="hover:text-white">
                Servicios
              </Link>
            </li>
            <li>
              <Link href="/book" className="hover:text-white">
                Reservar turno
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-white">
                Ingresar
              </Link>
            </li>
            <li>
              <Link href="/admin" className="hover:text-white">
                Panel del equipo
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-cream-200/50 text-xs font-semibold tracking-[0.2em]">
            CONTACTO
          </h3>
          <ul className="text-cream-200/80 mt-4 space-y-3 text-sm">
            <li className="flex items-center gap-2.5">
              <MapPin className="text-gold-400 h-4 w-4" />
              Palermo, Buenos Aires
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="text-gold-400 h-4 w-4" />
              +54 11 5555-1000
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="text-gold-400 h-4 w-4" />
              hola@aurea.studio
            </li>
            <li className="flex items-center gap-2.5">
              <AtSign className="text-gold-400 h-4 w-4" />
              @aurea.studio
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="text-cream-200/40 mx-auto flex max-w-7xl flex-col gap-2 px-5 py-5 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>© {new Date().getFullYear()} Aurea Studio</span>
          <span>Hecho con Next.js, TypeScript, PostgreSQL y Prisma.</span>
        </div>
      </div>
    </footer>
  );
}
