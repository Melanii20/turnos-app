import "server-only";
import { AppError, ErrorCodes } from "@/lib/errors";
import { getSession } from "@/lib/auth/session";
import { isAtLeast, type Role, type SessionUser } from "@/lib/auth/jwt";

export async function getCurrentUser(): Promise<SessionUser | null> {
  return getSession();
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSession();
  if (!user) {
    throw new AppError(ErrorCodes.UNAUTHORIZED, "Necesitás iniciar sesión", 401);
  }
  return user;
}

export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) {
    throw new AppError(ErrorCodes.FORBIDDEN, "No tenés permisos para esta acción", 403);
  }
  return user;
}

export async function requireAtLeast(role: Role): Promise<SessionUser> {
  const user = await requireUser();
  if (!isAtLeast(user, role)) {
    throw new AppError(ErrorCodes.FORBIDDEN, "No tenés permisos para esta acción", 403);
  }
  return user;
}
