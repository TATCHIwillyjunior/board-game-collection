import { revalidatePath } from "next/cache";
import {
  deleteGame,
  getGameBySlug,
  hasPrismaCode,
  updateGame,
} from "@/lib/games";
import { jsonError, readJson, serverError } from "@/lib/http";
import { parseBoardGame } from "@/lib/validation";

type Context = {
  params: Promise<{ slug: string }>;
};

export async function GET(_request: Request, { params }: Context): Promise<Response> {
  const { slug } = await params;

  try {
    const game = await getGameBySlug(slug);
    return game
      ? Response.json({ game })
      : jsonError(404, "Game not found.");
  } catch (error) {
    return serverError(error);
  }
}

export async function PUT(request: Request, { params }: Context): Promise<Response> {
  const body = await readJson(request);
  if (!body.ok) return body.response;

  const parsed = parseBoardGame(body.value);
  if (!parsed.ok) {
    return jsonError(422, "Invalid game details.", parsed.fields);
  }

  const { slug } = await params;
  try {
    const game = await updateGame(slug, parsed.value);
    if (!game) return jsonError(404, "Game not found.");

    revalidatePath("/");
    revalidatePath(`/games/${slug}`);
    return Response.json({ game });
  } catch (error) {
    if (hasPrismaCode(error, "P2002")) {
      return jsonError(409, "A game with that slug already exists.");
    }
    return serverError(error);
  }
}

export async function DELETE(_request: Request, { params }: Context): Promise<Response> {
  const { slug } = await params;

  try {
    const result = await deleteGame(slug);
    if (!result.ok) {
      return result.reason === "not_found"
        ? jsonError(404, "Game not found.")
        : jsonError(409, "A game with play sessions cannot be deleted.");
    }

    revalidatePath("/");
    revalidatePath(`/games/${slug}`);
    return new Response(null, { status: 204 });
  } catch (error) {
    return serverError(error);
  }
}
