import { assertSameOrigin, created, getClientIp, handleRouteError, ok } from "@/lib/http";
import { createAppointmentSchema, listAppointmentsQuerySchema } from "@/lib/validation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/guards";
import { createAppointment } from "@/lib/booking";
import { enforceRateLimit } from "@/lib/rate-limit";
import { AppError, ErrorCodes } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const url = new URL(request.url);
    const query = listAppointmentsQuerySchema.parse({
      status: url.searchParams.get("status") ?? undefined,
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });

    const from = query.from ? new Date(query.from) : new Date();
    const to = query.to ? new Date(query.to) : undefined;

    const where: Record<string, unknown> = {
      startsAt: { gte: from, ...(to ? { lte: to } : {}) },
      ...(query.status ? { status: query.status } : {}),
    };

    if (user.role === "CLIENT") {
      where.clientId = user.id;
    } else if (user.role === "STAFF") {
      const profile = await prisma.staffProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      where.staffId = profile?.id ?? "__none__";
    }

    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        service: true,
        staff: { include: { user: { select: { name: true } } } },
        client: { select: { id: true, name: true, email: true, phone: true } },
      },
      orderBy: { startsAt: "asc" },
      take: query.limit,
    });

    return ok({ appointments });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const ip = getClientIp(request);

    await enforceRateLimit(`booking:${user.id}`, 20, 60 * 60 * 1000);

    const body = createAppointmentSchema.parse(await request.json());

    if (body.clientId && body.clientId !== user.id && user.role === "CLIENT") {
      throw new AppError(
        ErrorCodes.FORBIDDEN,
        "No podés reservar para otra persona",
        403,
      );
    }

    const appointment = await createAppointment({
      clientId: user.role === "CLIENT" ? user.id : (body.clientId ?? user.id),
      serviceId: body.serviceId,
      staffId: body.staffId,
      startsAt: body.startsAt,
      notes: body.notes || undefined,
      createdById: user.id,
      ip,
    });

    return created({ appointment });
  } catch (error) {
    return handleRouteError(error);
  }
}
