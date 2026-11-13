import { handleRouteError, ok } from "@/lib/http";
import { env } from "@/lib/env";
import { requireRole } from "@/lib/auth/guards";
import { dispatchPendingNotifications } from "@/lib/notifications";
import { AppError, ErrorCodes } from "@/lib/errors";

/**
 * Worker de la cola de emails. Puede invocarlo EventBridge Scheduler con el
 * header x-cron-secret o un admin desde el panel.
 */
export async function POST(request: Request) {
  try {
    const secret = request.headers.get("x-cron-secret");
    if (!env.CRON_SECRET || secret !== env.CRON_SECRET) {
      await requireRole("ADMIN");
    }

    const result = await dispatchPendingNotifications(50);
    return ok(result);
  } catch (error) {
    if (error instanceof AppError) return handleRouteError(error);
    return handleRouteError(new AppError(ErrorCodes.INTERNAL, "Fallo el worker", 500));
  }
}
