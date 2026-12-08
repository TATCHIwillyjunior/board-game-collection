export type ApiError = {
  error: string;
  fields?: Record<string, string>;
};

export type ReadJsonResult =
  | { ok: true; value: unknown }
  | { ok: false; response: Response };

export function jsonError(
  status: number,
  error: string,
  fields?: Record<string, string>,
): Response {
  const body: ApiError = fields ? { error, fields } : { error };
  return Response.json(body, { status });
}

export async function readJson(request: Request): Promise<ReadJsonResult> {
  try {
    return { ok: true, value: await request.json() };
  } catch {
    return {
      ok: false,
      response: jsonError(400, "The request body must be valid JSON."),
    };
  }
}

export function serverError(error: unknown): Response {
  console.error(error);
  return jsonError(500, "Internal server error.");
}
