import { revalidatePath } from "next/cache";
import { createGame, getGames, type NewBoardGame } from "@/lib/games";
import { jsonError, readJson, serverError } from "@/lib/http";

const complexities = ["Light", "Medium", "Heavy"] as const;

function isComplexity(
  value: unknown,
): value is NewBoardGame["complexity"] {
  return complexities.some((option) => option === value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseNewGame(value: unknown):
  | { ok: true; game: NewBoardGame }
  | { ok: false; fields: Record<string, string> } {
  if (!isRecord(value)) {
    return {
      ok: false,
      fields: { body: "Send a JSON object with the game details." },
    };
  }

  const fields: Record<string, string> = {};
  const title = typeof value.title === "string" ? value.title.trim() : "";
  const description =
    typeof value.description === "string" ? value.description.trim() : "";
  const minPlayers =
    typeof value.minPlayers === "number" && Number.isInteger(value.minPlayers)
      ? value.minPlayers
      : undefined;
  const maxPlayers =
    typeof value.maxPlayers === "number" && Number.isInteger(value.maxPlayers)
      ? value.maxPlayers
      : undefined;
  const playTimeMinutes =
    typeof value.playTimeMinutes === "number" &&
    Number.isInteger(value.playTimeMinutes)
      ? value.playTimeMinutes
      : undefined;
  const complexity = value.complexity;
  const coverImageUrl = value.coverImageUrl;

  if (title.length < 1 || title.length > 80) {
    fields.title = "Enter a title between 1 and 80 characters.";
  }
  if (description.length < 1 || description.length > 500) {
    fields.description = "Enter a description between 1 and 500 characters.";
  }
  if (minPlayers === undefined || minPlayers < 1 || minPlayers > 12) {
    fields.minPlayers = "Choose a whole number from 1 to 12.";
  }
  if (maxPlayers === undefined || maxPlayers < 1 || maxPlayers > 12) {
    fields.maxPlayers = "Choose a whole number from 1 to 12.";
  } else if (minPlayers !== undefined && maxPlayers < minPlayers) {
    fields.maxPlayers = "Maximum players must be at least the minimum.";
  }
  if (
    playTimeMinutes === undefined ||
    playTimeMinutes < 1 ||
    playTimeMinutes > 600
  ) {
    fields.playTimeMinutes = "Choose a whole number from 1 to 600.";
  }
  if (!isComplexity(complexity)) {
    fields.complexity = "Choose Light, Medium, or Heavy.";
  }

  let normalizedCoverUrl: string | null = null;
  if (coverImageUrl !== undefined && coverImageUrl !== null && coverImageUrl !== "") {
    if (typeof coverImageUrl !== "string") {
      fields.coverImageUrl = "Enter a valid HTTP or HTTPS URL.";
    } else {
      try {
        const url = new URL(coverImageUrl);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          fields.coverImageUrl = "Enter a valid HTTP or HTTPS URL.";
        } else {
          normalizedCoverUrl = url.toString();
        }
      } catch {
        fields.coverImageUrl = "Enter a valid HTTP or HTTPS URL.";
      }
    }
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields };
  }
  if (
    minPlayers === undefined ||
    maxPlayers === undefined ||
    playTimeMinutes === undefined ||
    !isComplexity(complexity)
  ) {
    return { ok: false, fields: { body: "Invalid game details." } };
  }

  return {
    ok: true,
    game: {
      title,
      description,
      minPlayers,
      maxPlayers,
      playTimeMinutes,
      complexity,
      coverImageUrl: normalizedCoverUrl,
    },
  };
}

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

  const parsed = parseNewGame(body.value);
  if (!parsed.ok) {
    return jsonError(422, "Invalid game details.", parsed.fields);
  }

  try {
    const game = await createGame(parsed.game);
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
    return serverError(error);
  }
}
