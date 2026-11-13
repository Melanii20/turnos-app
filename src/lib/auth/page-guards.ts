import "server-only";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { isAtLeast, type Role, type SessionUser } from "@/lib/auth/jwt";

export async function requirePageUser(nextPath = "/dashboard"): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

export async function requirePageRole(
  role: Role,
  nextPath = "/admin",
): Promise<SessionUser> {
  const user = await requirePageUser(nextPath);
  if (!isAtLeast(user, role)) redirect("/dashboard?forbidden=1");
  return user;
}

export async function redirectIfLoggedIn() {
  const user = await getSession();
  if (user) redirect(user.role === "CLIENT" ? "/dashboard" : "/admin");
}
