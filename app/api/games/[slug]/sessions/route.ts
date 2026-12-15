import { revalidatePath } from "next/cache";
import { createPlaySession, hasPrismaCode } from "@/lib/games";
import { jsonError, readJson, serverError } from "@/lib/http";
import { parsePlaySession } from "@/lib/validation";

type Context = {
  params: Promise<{ slug: string }>;
};

export async function POST(
  request: Request,
  { params }: Context,
): Promise<Response> {
  const body = await readJson(request);
  if (!body.ok) return body.response;

  const parsed = parsePlaySession(body.value);
  if (!parsed.ok) {
    return jsonError(422, "Invalid play-session details.", parsed.fields);
  }

  const { slug } = await params;
  try {
    const session = await createPlaySession(slug, parsed.value);
    if (!session) return jsonError(404, "Game not found.");

    revalidatePath("/");
    revalidatePath("/sessions");
    revalidatePath(`/games/${slug}`);
    return Response.json(
      { session },
      {
        status: 201,
        headers: { Location: `/games/${slug}` },
      },
    );
  } catch (error) {
    if (hasPrismaCode(error, "P2002")) {
      return jsonError(409, "A player can only have one score per session.");
    }
    return serverError(error);
  }
}
