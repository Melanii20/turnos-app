import { handleRouteError, ok } from "@/lib/http";
import { availabilityQuerySchema } from "@/lib/validation";
import { getAvailability } from "@/lib/availability";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = availabilityQuerySchema.parse({
      serviceId: url.searchParams.get("serviceId") ?? undefined,
      date: url.searchParams.get("date") ?? undefined,
      staffId: url.searchParams.get("staffId") ?? undefined,
    });

    const availability = await getAvailability(query);
    return ok(availability);
  } catch (error) {
    return handleRouteError(error);
  }
}
