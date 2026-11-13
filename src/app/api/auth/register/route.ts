import { assertSameOrigin, created, getClientIp, handleRouteError } from "@/lib/http";
import { registerSchema } from "@/lib/validation";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";
import { startSession } from "@/lib/auth/session";
import { AppError, ErrorCodes } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import { recordAudit } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request);
    await enforceRateLimit(`register:${ip}`, 5, 60 * 60 * 1000);

    const body = registerSchema.parse(await request.json());

    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) {
      throw new AppError(ErrorCodes.EMAIL_IN_USE, "Ese email ya está registrado", 409);
    }

    const user = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email,
        phone: body.phone || null,
        passwordHash: await hashPassword(body.password),
        role: "CLIENT",
      },
      select: { id: true, name: true, email: true, role: true },
    });

    await startSession(user);
    await recordAudit(prisma, {
      actorId: user.id,
      action: "auth.registered",
      entity: "User",
      entityId: user.id,
      ip,
    });

    return created({ user });
  } catch (error) {
    return handleRouteError(error);
  }
}
