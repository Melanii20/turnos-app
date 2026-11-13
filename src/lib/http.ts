import "server-only";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError, ErrorCodes } from "@/lib/errors";
import { logger } from "@/lib/logger";

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ data }, init);
}

export function created<T>(data: T) {
  return NextResponse.json({ data }, { status: 201 });
}

export function fail(code: string, message: string, status = 400, details?: unknown) {
  return NextResponse.json<ApiErrorBody>(
    { error: { code, message, details } },
    { status },
  );
}

function isOverlapViolation(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const message = JSON.stringify(error.meta ?? {}) + " " + error.message;
    return (
      message.includes("appointment_no_overlap") ||
      message.includes("23P01") ||
      message.includes("exclusion constraint")
    );
  }
  return false;
}

export function handleRouteError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return fail(error.code, error.message, error.status, error.details);
  }

  if (error instanceof ZodError) {
    return fail(ErrorCodes.VALIDATION_ERROR, "Datos inválidos", 422, {
      fields: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (isOverlapViolation(error)) {
    return fail(
      ErrorCodes.SLOT_TAKEN,
      "Ese horario acaba de ser reservado por otra persona. Elegí otro.",
      409,
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return fail(ErrorCodes.CONFLICT, "El recurso ya existe", 409);
    }
    if (error.code === "P2025") {
      return fail(ErrorCodes.NOT_FOUND, "El recurso no existe", 404);
    }
    if (error.code === "P2034") {
      return fail(
        ErrorCodes.CONFLICT,
        "La operación chocó con otra reserva simultánea. Reintentá.",
        409,
      );
    }
  }

  logger.error("Unhandled route error", { error });
  return fail(ErrorCodes.INTERNAL, "Error interno del servidor", 500);
}

/** Valida que las mutaciones vengan del mismo origen (defensa CSRF extra). */
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return; // clientes no-browser (curl, tests)
  const host = request.headers.get("host");
  try {
    const originHost = new URL(origin).host;
    if (host && originHost !== host) {
      throw new AppError(ErrorCodes.FORBIDDEN, "Origen no permitido", 403);
    }
  } catch {
    throw new AppError(ErrorCodes.FORBIDDEN, "Origen inválido", 403);
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}
