import { revalidatePath } from "next/cache";
import { assertSameOrigin, getClientIp, handleRouteError, ok } from "@/lib/http";
import { updateStatusSchema } from "@/lib/validation";
import { requireUser } from "@/lib/auth/guards";
import { updateAppointmentStatus } from "@/lib/booking";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const { id } = await params;
    const body = updateStatusSchema.parse(await request.json());

    const appointment = await updateAppointmentStatus({
      appointmentId: id,
      status: body.status,
      reason: body.reason,
      actor: user,
      ip: getClientIp(request),
    });

    revalidatePath("/admin");
    revalidatePath("/admin/appointments");
    revalidatePath("/dashboard");

    return ok({ appointment });
  } catch (error) {
    return handleRouteError(error);
  }
}
