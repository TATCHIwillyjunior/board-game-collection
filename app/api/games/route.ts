import { revalidatePath } from "next/cache";
import {
  createGame,
  getGames,
  hasPrismaCode,
} from "@/lib/games";
import { jsonError, readJson, serverError } from "@/lib/http";
import { parseBoardGame } from "@/lib/validation";

const complexities = ["Light", "Medium", "Heavy"] as const;

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const complexity = url.searchParams.get("complexity");

    if (
      url.searchParams.has("complexity") &&
      !complexities.some((option) => option === complexity)
    ) {
      return jsonError(
        400,
        "Invalid complexity filter.",
        { complexity: "Choose Light, Medium, or Heavy." },
      );
    }

    const games = await getGames();
    return Response.json(
      complexity ? games.filter((game) => game.complexity === complexity) : games,
    );
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  const body = await readJson(request);
  if (!body.ok) return body.response;

  const parsed = parseBoardGame(body.value);
  if (!parsed.ok) {
    return jsonError(422, "Invalid game details.", parsed.fields);
  }

  try {
    const game = await createGame(parsed.value);
    revalidatePath("/");
    revalidatePath(`/games/${game.slug}`);
    return Response.json(
      { game },
      {
        status: 201,
        headers: { Location: `/games/${game.slug}` },
      },
    );
  } catch (error) {
    if (hasPrismaCode(error, "P2002")) {
      return jsonError(409, "A game with that slug already exists.");
    }
    return serverError(error);
  }
}
