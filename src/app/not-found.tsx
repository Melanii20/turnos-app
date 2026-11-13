import Link from "next/link";
import { Logo } from "@/components/logo";
import { buttonStyles } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="bg-cream-100 flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <Logo />
      <p className="font-display text-brand-700 mt-10 text-7xl">404</p>
      <h1 className="mt-3 text-3xl">No encontramos esta página</h1>
      <p className="text-ink-500 mt-2 max-w-md text-sm">
        Puede que el link esté roto o que el turno ya no exista.
      </p>
      <Link href="/" className={buttonStyles({ size: "md", className: "mt-7" })}>
        Volver al inicio
      </Link>
    </div>
  );
}
