import type { ZodType } from "zod";
import { ApiError, isApiError } from "./errors";
import { apiError } from "./response";

export async function parseJsonBody<T>(req: Request, schema: ZodType<T>) {
  let body: unknown;

  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON");
  }

  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    throw new ApiError(400, "VALIDATION_ERROR", "Request validation failed", parsed.error.flatten());
  }

  return parsed.data;
}

export function withApiHandler(
  handler: (req: Request, context: { params?: Promise<Record<string, string>> }) => Promise<Response>,
) {
  return async (
    req: Request,
    context: { params?: Promise<Record<string, string>> } = {},
  ) => {
    try {
      return await handler(req, context);
    } catch (error) {
      if (isApiError(error)) {
        return apiError(error.status, error.code, error.message, error.details);
      }

      console.error("Unhandled API error", error);
      return apiError(500, "INTERNAL_SERVER_ERROR", "Something went wrong");
    }
  };
}
