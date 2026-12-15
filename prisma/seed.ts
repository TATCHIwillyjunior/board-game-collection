import "dotenv/config";
import { readFile } from "node:fs/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

type SeedGame = {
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

type SeedSession = {
  id: string;
  gameSlug: string;
  playedAt: string;
  playerCount: number;
  winnerName: string;
  scores: { playerName: string; score: number }[];
  notes: string;
};

async function load<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8")) as T;
}

async function main() {
  const games = await load<SeedGame[]>("data/seed/games.json");
  const sessions = await load<SeedSession[]>("data/seed/sessions.json");

  await prisma.$executeRaw`TRUNCATE TABLE "Score", "PlaySession", "BoardGame" RESTART IDENTITY`;
  await prisma.boardGame.createMany({
    data: games.map((game) => ({
      slug: game.slug,
      title: game.title,
      description: game.description,
      minPlayers: game.minPlayers,
      maxPlayers: game.maxPlayers,
      playTimeMinutes: game.playTimeMinutes,
      complexity: game.complexity,
      coverImageUrl: game.coverImageUrl,
      playCount: sessions.filter((session) => session.gameSlug === game.slug).length,
    })),
  });

  for (const session of sessions) {
    await prisma.playSession.create({
      data: {
        ...session,
        playedAt: new Date(`${session.playedAt}T00:00:00.000Z`),
        scores: { create: session.scores },
      },
    });
  }

  console.log(`Seeded ${games.length} games and ${sessions.length} play sessions`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
