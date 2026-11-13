import { assertSameOrigin, created, handleRouteError, ok } from "@/lib/http";
import { staffSchema } from "@/lib/validation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { AppError, ErrorCodes } from "@/lib/errors";
import { recordAudit } from "@/lib/audit";

export async function GET() {
  try {
    const staff = await prisma.staffProfile.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
      include: {
        user: { select: { id: true, name: true, email: true } },
        services: { include: { service: true } },
      },
    });
    return ok({ staff });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireRole("ADMIN");
    const body = staffSchema.parse(await request.json());

    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) {
      throw new AppError(ErrorCodes.EMAIL_IN_USE, "Ese email ya está registrado", 409);
    }

    const services = await prisma.service.findMany({
      where: { id: { in: body.serviceIds }, isActive: true },
      select: { id: true },
    });
    if (services.length === 0) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        "Asigná al menos un servicio válido",
        422,
      );
    }

    const tempPassword = body.password ?? `Aurea${Math.random().toString(36).slice(-8)}1`;

    const staff = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: body.name,
          email: body.email,
          passwordHash: await hashPassword(tempPassword),
          role: "STAFF",
        },
      });

      return tx.staffProfile.create({
        data: {
          userId: user.id,
          title: body.title,
          bio: body.bio || null,
          color: body.color,
          services: { create: services.map((s) => ({ serviceId: s.id })) },
          workingHours: {
            create: [1, 2, 3, 4, 5, 6].map((weekday) => ({
              weekday,
              startMinute: 9 * 60,
              endMinute: 19 * 60,
            })),
          },
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
          services: { include: { service: true } },
        },
      });
    });

    await recordAudit(prisma, {
      actorId: admin.id,
      action: "staff.created",
      entity: "StaffProfile",
      entityId: staff.id,
      metadata: { name: body.name },
    });

    return created({
      staff,
      // Solo se devuelve al admin que lo creó, para comunicar el acceso inicial.
      temporaryPassword: body.password ? undefined : tempPassword,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
