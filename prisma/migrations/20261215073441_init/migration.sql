-- CreateEnum
CREATE TYPE "Complexity" AS ENUM ('Light', 'Medium', 'Heavy');

-- CreateTable
CREATE TABLE "BoardGame" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "minPlayers" INTEGER NOT NULL,
    "maxPlayers" INTEGER NOT NULL,
    "playTimeMinutes" INTEGER NOT NULL,
    "complexity" "Complexity" NOT NULL,
    "coverImageUrl" TEXT,

    CONSTRAINT "BoardGame_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlaySession" (
    "id" TEXT NOT NULL,
    "gameSlug" TEXT NOT NULL,
    "playedAt" DATE NOT NULL,
    "playerCount" INTEGER NOT NULL,
    "winnerName" TEXT NOT NULL,
    "notes" TEXT NOT NULL,

    CONSTRAINT "PlaySession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Score" (
    "id" SERIAL NOT NULL,
    "playerName" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "playSessionId" TEXT NOT NULL,

    CONSTRAINT "Score_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BoardGame_slug_key" ON "BoardGame"("slug");

-- CreateIndex
CREATE INDEX "PlaySession_gameSlug_idx" ON "PlaySession"("gameSlug");

-- CreateIndex
CREATE UNIQUE INDEX "Score_playSessionId_playerName_key" ON "Score"("playSessionId", "playerName");

-- AddForeignKey
ALTER TABLE "PlaySession" ADD CONSTRAINT "PlaySession_gameSlug_fkey" FOREIGN KEY ("gameSlug") REFERENCES "BoardGame"("slug") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Score" ADD CONSTRAINT "Score_playSessionId_fkey" FOREIGN KEY ("playSessionId") REFERENCES "PlaySession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
