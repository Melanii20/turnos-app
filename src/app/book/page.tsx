import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { businessConfig } from "@/lib/config";
import { requirePageUser } from "@/lib/auth/page-guards";
import { dayKeyInTz } from "@/lib/format";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BookingWizard } from "@/components/booking-wizard";

export const metadata: Metadata = { title: "Reservar turno" };

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>;
}) {
  const user = await requirePageUser("/book");
  const { service } = await searchParams;

  const [services, staff] = await Promise.all([
    prisma.service.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        durationMin: true,
        priceCents: true,
        color: true,
      },
    }),
    prisma.staffProfile.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
      include: {
        user: { select: { name: true } },
        services: { select: { serviceId: true } },
      },
    }),
  ]);

  const initialServiceId = services.some((item) => item.id === service)
    ? service
    : undefined;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link
              href="/dashboard"
              className="text-ink-500 hover:text-ink-900 inline-flex items-center gap-1.5 text-sm transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Mi agenda
            </Link>
            <h1 className="mt-3 text-4xl sm:text-5xl">Reservá tu turno</h1>
            <p className="text-ink-500 mt-2 max-w-xl">
              Elegí servicio, profesional y horario. La disponibilidad se actualiza en
              tiempo real.
            </p>
          </div>
          <div className="border-ink-900/8 text-ink-500 rounded-2xl border bg-white px-4 py-3 text-xs">
            Zona horaria:{" "}
            <span className="text-ink-700 font-medium">{businessConfig.timezone}</span>
          </div>
        </div>

        <BookingWizard
          services={services}
          staff={staff.map((member) => ({
            id: member.id,
            name: member.user.name,
            title: member.title,
            color: member.color,
            serviceIds: member.services.map((s) => s.serviceId),
          }))}
          initialServiceId={initialServiceId}
          todayKey={dayKeyInTz(new Date(), businessConfig.timezone)}
          clientName={user.name}
        />
      </main>
      <SiteFooter />
    </>
  );
}
