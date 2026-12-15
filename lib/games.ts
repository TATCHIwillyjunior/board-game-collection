import "server-only";

import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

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
  playCount: number;
};

export type NewBoardGame = Omit<BoardGame, "id" | "slug" | "playCount">;

export type PlaySession = {
  id: string;
  gameSlug: string;
  playedAt: string;
  playerCount: number;
  winnerName: string;
  scores: { playerName: string; score: number }[];
  notes: string;
};

export type NewPlaySession = Omit<PlaySession, "id" | "gameSlug">;

type PlaySessionWithScores = Prisma.PlaySessionGetPayload<{
  include: { scores: true };
}>;

function toPlaySession(row: PlaySessionWithScores): PlaySession {
  return {
    id: row.id,
    gameSlug: row.gameSlug,
    playedAt: row.playedAt.toISOString().slice(0, 10),
    playerCount: row.playerCount,
    winnerName: row.winnerName,
    scores: row.scores.map(({ playerName, score }) => ({ playerName, score })),
    notes: row.notes,
  };
}

export async function getGames(): Promise<BoardGame[]> {
  return prisma.boardGame.findMany({ orderBy: { id: "asc" } });
}

async function makeSlug(title: string): Promise<string> {
  const base =
    title
      .normalize("NFKD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "game";

  let slug = base;
  let suffix = 2;
  while (await prisma.boardGame.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }

  return slug;
}

export async function createGame(input: NewBoardGame): Promise<BoardGame> {
  return prisma.boardGame.create({
    data: { ...input, slug: await makeSlug(input.title) },
  });
}

export function hasPrismaCode(
  error: unknown,
  code: "P2002" | "P2003" | "P2025",
): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

export async function updateGame(
  slug: string,
  input: NewBoardGame,
): Promise<BoardGame | undefined> {
  try {
    return await prisma.boardGame.update({ where: { slug }, data: input });
  } catch (error) {
    if (hasPrismaCode(error, "P2025")) return undefined;
    throw error;
  }
}

export type DeleteGameResult =
  | { ok: true }
  | { ok: false; reason: "not_found" | "has_sessions" };

export async function deleteGame(slug: string): Promise<DeleteGameResult> {
  try {
    await prisma.boardGame.delete({ where: { slug } });
    return { ok: true };
  } catch (error) {
    if (hasPrismaCode(error, "P2025")) {
      return { ok: false, reason: "not_found" };
    }
    if (hasPrismaCode(error, "P2003")) {
      return { ok: false, reason: "has_sessions" };
    }
    throw error;
  }
}

export async function getGameBySlug(
  slug: string,
): Promise<BoardGame | undefined> {
  return (await prisma.boardGame.findUnique({ where: { slug } })) ?? undefined;
}

export async function getGameDetails(
  slug: string,
): Promise<BoardGame | undefined> {
  await new Promise((resolve) => setTimeout(resolve, 1000));
  return getGameBySlug(slug);
}

export async function getSessionsByGameSlug(
  gameSlug: string,
): Promise<PlaySession[]> {
  const rows = await prisma.playSession.findMany({
    where: { gameSlug },
    orderBy: [{ playedAt: "desc" }, { id: "desc" }],
    include: { scores: { orderBy: { id: "asc" } } },
  });
  return rows.map(toPlaySession);
}

export async function createPlaySession(
  gameSlug: string,
  input: NewPlaySession,
): Promise<PlaySession | undefined> {
  try {
    const row = await prisma.$transaction(async (transaction) => {
      const session = await transaction.playSession.create({
        data: {
          id: randomUUID(),
          gameSlug,
          playedAt: new Date(`${input.playedAt}T00:00:00.000Z`),
          playerCount: input.playerCount,
          winnerName: input.winnerName,
          notes: input.notes,
          scores: { create: input.scores },
        },
        include: { scores: { orderBy: { id: "asc" } } },
      });

      await transaction.boardGame.update({
        where: { slug: gameSlug },
        data: { playCount: { increment: 1 } },
      });

      return session;
    });

    return toPlaySession(row);
  } catch (error) {
    if (hasPrismaCode(error, "P2003") || hasPrismaCode(error, "P2025")) {
      return undefined;
    }
    throw error;
  }
}

export async function getSessions(): Promise<PlaySession[]> {
  const rows = await prisma.playSession.findMany({
    orderBy: [{ playedAt: "desc" }, { id: "desc" }],
    include: { scores: { orderBy: { id: "asc" } } },
  });
  return rows.map(toPlaySession);
}

export function getSessionCount(): Promise<number> {
  return prisma.playSession.count();
}
