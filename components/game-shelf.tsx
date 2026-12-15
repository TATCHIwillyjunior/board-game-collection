"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { BoardGame } from "@/lib/games";

type ShelfState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; games: BoardGame[] };

function isBoardGame(value: unknown): value is BoardGame {
  if (typeof value !== "object" || value === null) return false;
  const game = value as Record<string, unknown>;

  return (
    typeof game.id === "number" &&
    typeof game.slug === "string" &&
    typeof game.title === "string" &&
    typeof game.description === "string" &&
    typeof game.minPlayers === "number" &&
    typeof game.maxPlayers === "number" &&
    typeof game.playTimeMinutes === "number" &&
    typeof game.playCount === "number" &&
    (game.complexity === "Light" ||
      game.complexity === "Medium" ||
      game.complexity === "Heavy") &&
    (typeof game.coverImageUrl === "string" || game.coverImageUrl === null)
  );
}

function apiErrorMessage(value: unknown, fallback: string): string {
  if (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "string"
  ) {
    return value.error;
  }

  return fallback;
}

export function GameShelf({ sessionCount }: { sessionCount: number }) {
  const [state, setState] = useState<ShelfState>({ status: "loading" });
  const [playerCount, setPlayerCount] = useState("all");
  const [complexity, setComplexity] = useState("all");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadGames() {
      try {
        const response = await fetch("/api/games", {
          signal: controller.signal,
        });
        const value: unknown = await response.json();

        if (!response.ok) {
          throw new Error(apiErrorMessage(value, `The API answered ${response.status}.`));
        }
        if (!Array.isArray(value) || !value.every(isBoardGame)) {
          throw new Error("The API returned an invalid game list.");
        }

        setState({ status: "ready", games: value });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState({
          status: "error",
          message: error instanceof Error ? error.message : "Network error.",
        });
      }
    }

    void loadGames();
    return () => controller.abort();
  }, [attempt]);

  const games = state.status === "ready" ? state.games : [];
  const filteredGames = games.filter((game) => {
    const matchesPlayerCount =
      playerCount === "all" ||
      (game.minPlayers <= Number(playerCount) &&
        Number(playerCount) <= game.maxPlayers);
    const matchesComplexity =
      complexity === "all" || game.complexity === complexity;

    return matchesPlayerCount && matchesComplexity;
  });

  return (
    <>
      <section
        aria-label="Collection summary"
        className="mb-6 grid gap-4 sm:grid-cols-2"
      >
        <div className="rounded-xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-sm">
          <p className="text-sm text-zinc-600">Games in the collection</p>
          <p className="mt-1 text-3xl font-semibold">
            {state.status === "ready" ? games.length : "—"}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-sm">
          <p className="text-sm text-zinc-600">Play sessions logged</p>
          <p className="mt-1 text-3xl font-semibold">{sessionCount}</p>
        </div>
      </section>

      {state.status === "loading" ? (
        <p role="status" className="rounded-xl border p-5 text-zinc-600">
          Loading games...
        </p>
      ) : state.status === "error" ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-5 text-red-900"
        >
          <p>Games could not be loaded: {state.message}</p>
          <button
            type="button"
            onClick={() => {
              setState({ status: "loading" });
              setAttempt((current) => current + 1);
            }}
            className="rounded-lg bg-red-800 px-4 py-2 text-sm font-semibold text-white hover:bg-red-900"
          >
            Try again
          </button>
        </div>
      ) : games.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 p-5 text-zinc-600">
          No games have been added to the collection yet.
        </p>
      ) : (
        <>
          <div className="mb-5 grid gap-4 rounded-xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-sm sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium">
              Number of players
              <select
                value={playerCount}
                onChange={(event) => setPlayerCount(event.target.value)}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2"
              >
                <option value="all">Any group size</option>
                {[1, 2, 3, 4, 5, 6].map((count) => (
                  <option key={count} value={count}>
                    {count} {count === 1 ? "player" : "players"}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-2 text-sm font-medium">
              Complexity
              <select
                value={complexity}
                onChange={(event) => setComplexity(event.target.value)}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2"
              >
                <option value="all">Any complexity</option>
                <option value="Light">Light</option>
                <option value="Medium">Medium</option>
                <option value="Heavy">Heavy</option>
              </select>
            </label>
          </div>

          <p role="status" className="mb-3 text-sm text-zinc-600">
            {filteredGames.length}{" "}
            {filteredGames.length === 1 ? "game matches" : "games match"} these
            filters.
          </p>

          {filteredGames.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-300 p-5 text-zinc-600">
              No games match both filters. Try changing your selection.
            </p>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {filteredGames.map((game) => (
                <li key={game.id}>
                  <Link
                    href={`/games/${game.slug}`}
                    className="block h-full rounded-xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-sm transition hover:border-emerald-600 hover:shadow-md"
                  >
                    <h3 className="text-xl font-semibold">{game.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-zinc-600">
                      {game.description}
                    </p>
                    <p className="mt-4 text-sm font-medium text-zinc-700">
                      {game.minPlayers}–{game.maxPlayers} players
                      <span aria-hidden="true"> · </span>
                      {game.playTimeMinutes} min
                      <span aria-hidden="true"> · </span>
                      {game.complexity}
                    </p>
                    <span className="mt-4 inline-block text-sm font-semibold text-emerald-800">
                      View game and play history
                      <span aria-hidden="true"> →</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
