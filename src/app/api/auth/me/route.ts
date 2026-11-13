import { handleRouteError, ok } from "@/lib/http";
import { getSession } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await getSession();
    return ok({ user });
  } catch (error) {
    return handleRouteError(error);
  }
}
