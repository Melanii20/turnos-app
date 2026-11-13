import { assertSameOrigin, handleRouteError, ok } from "@/lib/http";
import { serviceSchema } from "@/lib/validation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guards";
import { recordAudit } from "@/lib/audit";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    assertSameOrigin(request);
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    const body = serviceSchema.partial().parse(await request.json());

    const service = await prisma.service.update({
      where: { id },
      data: body,
    });

    await recordAudit(prisma, {
      actorId: admin.id,
      action: "service.updated",
      entity: "Service",
      entityId: service.id,
      metadata: { fields: Object.keys(body) },
    });

    return ok({ service });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, { params }: Params) {
  try {
    assertSameOrigin(request);
    const admin = await requireRole("ADMIN");
    const { id } = await params;

    const service = await prisma.service.update({
      where: { id },
      data: { isActive: false },
    });

    await recordAudit(prisma, {
      actorId: admin.id,
      action: "service.archived",
      entity: "Service",
      entityId: service.id,
    });

    return ok({ service });
  } catch (error) {
    return handleRouteError(error);
  }
}
