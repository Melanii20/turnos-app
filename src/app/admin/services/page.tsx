import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePageRole } from "@/lib/auth/page-guards";
import { ServiceManager } from "@/components/admin/service-manager";

export const metadata: Metadata = { title: "Servicios" };

export default async function AdminServicesPage() {
  await requirePageRole("STAFF", "/admin/services");

  const services = await prisma.service.findMany({
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
    include: { _count: { select: { staff: true } } },
  });

  return (
    <ServiceManager
      services={services.map((service) => ({
        id: service.id,
        name: service.name,
        description: service.description,
        durationMin: service.durationMin,
        bufferBeforeMin: service.bufferBeforeMin,
        bufferAfterMin: service.bufferAfterMin,
        priceCents: service.priceCents,
        color: service.color,
        isActive: service.isActive,
        staffCount: service._count.staff,
      }))}
    />
  );
}
