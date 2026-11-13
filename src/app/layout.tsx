import type { Metadata } from "next";
import { businessConfig } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${businessConfig.name} — Turnos online`,
    template: `%s · ${businessConfig.name}`,
  },
  description:
    "Reservá tu turno en segundos. Agenda inteligente, confirmación inmediata y recordatorios automáticos para clientes y profesionales.",
  keywords: ["turnos", "reservas", "agenda", "salón de belleza", "barbería"],
  openGraph: {
    title: `${businessConfig.name} — Turnos online`,
    description:
      "Reservá tu turno en segundos. Agenda inteligente con disponibilidad en tiempo real.",
    type: "website",
    locale: "es_AR",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
