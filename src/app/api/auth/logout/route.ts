import { handleRouteError, ok } from "@/lib/http";
import { destroySession } from "@/lib/auth/session";

export async function POST() {
  try {
    await destroySession();
    return ok({ success: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
