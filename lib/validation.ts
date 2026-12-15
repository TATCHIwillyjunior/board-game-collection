import type { NewBoardGame, NewPlaySession } from "@/lib/games";

type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; fields: Record<string, string> };

const complexities = ["Light", "Medium", "Heavy"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isComplexity(
  value: unknown,
): value is NewBoardGame["complexity"] {
  return complexities.some((option) => option === value);
}

export function parseBoardGame(value: unknown): ValidationResult<NewBoardGame> {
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
  if (
    coverImageUrl !== undefined &&
    coverImageUrl !== null &&
    coverImageUrl !== ""
  ) {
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
    value: {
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

function isDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parsePlaySession(
  value: unknown,
): ValidationResult<NewPlaySession> {
  if (!isRecord(value)) {
    return {
      ok: false,
      fields: { body: "Send a JSON object with the play-session details." },
    };
  }

  const fields: Record<string, string> = {};
  const playedAt = typeof value.playedAt === "string" ? value.playedAt : "";
  const playerCount =
    typeof value.playerCount === "number" && Number.isInteger(value.playerCount)
      ? value.playerCount
      : undefined;
  const winnerName =
    typeof value.winnerName === "string" ? value.winnerName.trim() : "";
  const notes = typeof value.notes === "string" ? value.notes.trim() : "";

  if (!isDateOnly(playedAt)) {
    fields.playedAt = "Enter a valid date.";
  }
  if (playerCount === undefined || playerCount < 1 || playerCount > 12) {
    fields.playerCount = "Choose a whole number from 1 to 12.";
  }
  if (winnerName.length < 1 || winnerName.length > 80) {
    fields.winnerName = "Enter a winner name between 1 and 80 characters.";
  }
  if (notes.length > 500) {
    fields.notes = "Keep notes to 500 characters or fewer.";
  }

  const scores: NewPlaySession["scores"] = [];
  const playerNames = new Set<string>();
  if (!Array.isArray(value.scores) || value.scores.length < 1 || value.scores.length > 12) {
    fields.scores = "Enter scores for 1 to 12 players.";
  } else {
    value.scores.forEach((entry, index) => {
      const field = `scores.${index}`;
      if (!isRecord(entry)) {
        fields[field] = "Enter a player name and score.";
        return;
      }

      const playerName =
        typeof entry.playerName === "string" ? entry.playerName.trim() : "";
      const score =
        typeof entry.score === "number" && Number.isInteger(entry.score)
          ? entry.score
          : undefined;

      if (playerName.length < 1 || playerName.length > 80) {
        fields[`${field}.playerName`] = "Enter a player name from 1 to 80 characters.";
      } else if (playerNames.has(playerName.toLowerCase())) {
        fields[`${field}.playerName`] = "Each player can only have one score.";
      } else {
        playerNames.add(playerName.toLowerCase());
      }
      if (score === undefined || score < -10000 || score > 10000) {
        fields[`${field}.score`] = "Enter a whole-number score from -10000 to 10000.";
      }
      if (playerName.length > 0 && score !== undefined) {
        scores.push({ playerName, score });
      }
    });

    if (playerCount !== undefined && value.scores.length !== playerCount) {
      fields.playerCount = "Player count must match the number of scores.";
    }
    if (winnerName && !playerNames.has(winnerName.toLowerCase())) {
      fields.winnerName = "The winner must be included in the scores.";
    }
  }

  if (Object.keys(fields).length > 0 || playerCount === undefined) {
    return {
      ok: false,
      fields:
        Object.keys(fields).length > 0
          ? fields
          : { playerCount: "Choose a whole number from 1 to 12." },
    };
  }

  return {
    ok: true,
    value: { playedAt, playerCount, winnerName, scores, notes },
  };
}
