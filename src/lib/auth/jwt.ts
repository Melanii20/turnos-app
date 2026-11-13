import { SignJWT, jwtVerify } from "jose";

export type Role = "ADMIN" | "STAFF" | "CLIENT";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

const encoder = new TextEncoder();

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET no está configurado (mínimo 32 caracteres)");
  }
  return encoder.encode(secret);
}

export async function signSessionToken(user: SessionUser, ttlDays: number) {
  return new SignJWT({
    email: user.email,
    name: user.name,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${ttlDays}d`)
    .sign(getSecret());
}

export async function verifySessionToken(
  token: string | undefined,
): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      algorithms: ["HS256"],
    });
    if (!payload.sub || typeof payload.role !== "string") return null;
    return {
      id: payload.sub,
      email: String(payload.email ?? ""),
      name: String(payload.name ?? ""),
      role: payload.role as Role,
    };
  } catch {
    return null;
  }
}

export const ROLE_RANK: Record<Role, number> = {
  CLIENT: 1,
  STAFF: 2,
  ADMIN: 3,
};

export function hasRole(user: SessionUser | null, ...roles: Role[]) {
  if (!user) return false;
  return roles.includes(user.role);
}

export function isAtLeast(user: SessionUser | null, role: Role) {
  if (!user) return false;
  return ROLE_RANK[user.role] >= ROLE_RANK[role];
}
