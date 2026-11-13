import { assertSameOrigin, getClientIp, handleRouteError, ok } from "@/lib/http";
import { loginSchema } from "@/lib/validation";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { startSession } from "@/lib/auth/session";
import { AppError, ErrorCodes } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import { recordAudit } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request);
    const body = loginSchema.parse(await request.json());

    await enforceRateLimit(`login:${ip}:${body.email}`, 10, 15 * 60 * 1000);

    const user = await prisma.user.findUnique({ where: { email: body.email } });
    const valid = user ? await verifyPassword(body.password, user.passwordHash) : false;

    if (!user || !valid) {
      throw new AppError(
        ErrorCodes.INVALID_CREDENTIALS,
        "Email o contraseña incorrectos",
        401,
      );
    }
    if (!user.isActive) {
      throw new AppError(ErrorCodes.FORBIDDEN, "Tu cuenta está deshabilitada", 403);
    }

    await startSession({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    await recordAudit(prisma, {
      actorId: user.id,
      action: "auth.login",
      entity: "User",
      entityId: user.id,
      ip,
    });

    return ok({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
