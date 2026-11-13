import { assertSameOrigin, created, handleRouteError, ok } from "@/lib/http";
import { serviceSchema } from "@/lib/validation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guards";
import { slugify } from "@/lib/utils";
import { recordAudit } from "@/lib/audit";
import { AppError, ErrorCodes } from "@/lib/errors";

export async function GET() {
  try {
    const services = await prisma.service.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { staff: true } } },
    });
    return ok({ services });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireRole("ADMIN");
    const body = serviceSchema.parse(await request.json());

    const baseSlug = slugify(body.name) || "servicio";
    let slug = baseSlug;
    let suffix = 1;
    while (await prisma.service.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${++suffix}`;
    }

    const service = await prisma.service.create({
      data: {
        name: body.name,
        slug,
        description: body.description,
        durationMin: body.durationMin,
        bufferBeforeMin: body.bufferBeforeMin,
        bufferAfterMin: body.bufferAfterMin,
        priceCents: body.priceCents,
        color: body.color,
        isActive: body.isActive,
      },
    });

    await recordAudit(prisma, {
      actorId: admin.id,
      action: "service.created",
      entity: "Service",
      entityId: service.id,
      metadata: { name: service.name },
    });

    return created({ service });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT() {
  return handleRouteError(
    new AppError(ErrorCodes.VALIDATION_ERROR, "Usá POST o PATCH /api/services/:id", 405),
  );
}
