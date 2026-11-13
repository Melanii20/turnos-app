import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePageRole } from "@/lib/auth/page-guards";
import { StaffManager } from "@/components/admin/staff-manager";

export const metadata: Metadata = { title: "Equipo" };

export default async function AdminStaffPage() {
  await requirePageRole("STAFF", "/admin/staff");

  const [staff, services] = await Promise.all([
    prisma.staffProfile.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
      include: {
        user: { select: { name: true, email: true } },
        services: { include: { service: true } },
      },
    }),
    prisma.service.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, color: true },
    }),
  ]);

  return (
    <StaffManager
      staff={staff.map((member) => ({
        id: member.id,
        name: member.user.name,
        email: member.user.email,
        title: member.title,
        bio: member.bio,
        color: member.color,
        services: member.services.map(({ service }) => ({
          id: service.id,
          name: service.name,
          color: service.color,
        })),
      }))}
      services={services}
    />
  );
}
