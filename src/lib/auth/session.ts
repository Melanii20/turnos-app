import "server-only";
import { cookies } from "next/headers";
import { env, isProduction } from "@/lib/env";
import { signSessionToken, verifySessionToken, type SessionUser } from "@/lib/auth/jwt";

const COOKIE = env.AUTH_COOKIE_NAME;
const MAX_AGE = env.SESSION_TTL_DAYS * 24 * 60 * 60;

export async function startSession(user: SessionUser) {
  const token = await signSessionToken(user, env.SESSION_TTL_DAYS);
  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  const store = await cookies();
  store.set(COOKIE, "", {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  return verifySessionToken(store.get(COOKIE)?.value);
}
