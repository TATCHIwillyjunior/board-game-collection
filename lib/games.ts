import "server-only";

import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export type BoardGame = {
  id: number;
  slug: string;
  title: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  playTimeMinutes: number;
  complexity: "Light" | "Medium" | "Heavy";
  coverImageUrl: string | null;
};

export type NewBoardGame = Omit<BoardGame, "id" | "slug">;

export type PlaySession = {
  id: string;
  gameSlug: string;
  playedAt: string;
  playerCount: number;
  winnerName: string;
  scores: { playerName: string; score: number }[];
  notes: string;
};

const gamesFile = join(process.cwd(), "data", "games.json");
let writeQueue: Promise<void> = Promise.resolve();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isComplexity(
  value: unknown,
): value is NewBoardGame["complexity"] {
  return value === "Light" || value === "Medium" || value === "Heavy";
}

function isBoardGame(value: unknown): value is BoardGame {
  if (!isRecord(value)) return false;
  const game = value;

  return (
    typeof game.id === "number" &&
    typeof game.slug === "string" &&
    typeof game.title === "string" &&
    typeof game.description === "string" &&
    typeof game.minPlayers === "number" &&
    typeof game.maxPlayers === "number" &&
    typeof game.playTimeMinutes === "number" &&
    isComplexity(game.complexity) &&
    (typeof game.coverImageUrl === "string" || game.coverImageUrl === null)
  );
}

export async function getGames(): Promise<BoardGame[]> {
  const contents = await readFile(gamesFile, "utf8");
  const value: unknown = JSON.parse(contents);

  if (!Array.isArray(value) || !value.every(isBoardGame)) {
    throw new Error("The game data file has an invalid shape.");
  }

  return value;
}

function makeSlug(title: string, existingGames: BoardGame[]): string {
  const base =
    title
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "game";

  let slug = base;
  let suffix = 2;
  while (existingGames.some((game) => game.slug === slug)) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }

  return slug;
}

export function createGame(input: NewBoardGame): Promise<BoardGame> {
  const operation = writeQueue.then(async () => {
    const existingGames = await getGames();
    const game: BoardGame = {
      ...input,
      id: existingGames.reduce((highest, current) => Math.max(highest, current.id), 0) + 1,
      slug: makeSlug(input.title, existingGames),
    };

    await writeFile(
      gamesFile,
      `${JSON.stringify([...existingGames, game], null, 2)}\n`,
      "utf8",
    );

    return game;
  });

  writeQueue = operation.then(
    () => undefined,
    () => undefined,
  );

  return operation;
}

export async function getGameBySlug(
  slug: string,
): Promise<BoardGame | undefined> {
  const games = await getGames();
  return games.find((game) => game.slug === slug);
}

export async function getGameDetails(
  slug: string,
): Promise<BoardGame | undefined> {
  await new Promise((resolve) => setTimeout(resolve, 1000));
  return getGameBySlug(slug);
}

export const playSessions: PlaySession[] = [
  {
    id: "session-1",
    gameSlug: "moonlit-market",
    playedAt: "2026-10-24",
    playerCount: 3,
    winnerName: "Player A",
    scores: [
      { playerName: "Player A", score: 42 },
      { playerName: "Player B", score: 35 },
      { playerName: "Player C", score: 31 },
    ],
    notes: "A close finish after a late stall upgrade.",
  },
  {
    id: "session-2",
    gameSlug: "skyward-signals",
    playedAt: "2026-11-02",
    playerCount: 2,
    winnerName: "Player B",
    scores: [
      { playerName: "Player A", score: 28 },
      { playerName: "Player B", score: 34 },
    ],
    notes: "The western observatory completed the final constellation.",
  },
  {
    id: "session-3",
    gameSlug: "lanternwood-trails",
    playedAt: "2026-11-09",
    playerCount: 4,
    winnerName: "Player C",
    scores: [
      { playerName: "Player A", score: 19 },
      { playerName: "Player B", score: 22 },
      { playerName: "Player C", score: 27 },
      { playerName: "Player D", score: 21 },
    ],
    notes: "The group found the north trail just before dusk.",
  },
  {
    id: "session-4",
    gameSlug: "moonlit-market",
    playedAt: "2026-11-15",
    playerCount: 4,
    winnerName: "Player D",
    scores: [
      { playerName: "Player A", score: 36 },
      { playerName: "Player B", score: 39 },
      { playerName: "Player C", score: 33 },
      { playerName: "Player D", score: 41 },
    ],
    notes: "A new market route made the final round unpredictable.",
  },
];

export function getSessionsByGameSlug(gameSlug: string): PlaySession[] {
  return playSessions.filter((session) => session.gameSlug === gameSlug);
}
