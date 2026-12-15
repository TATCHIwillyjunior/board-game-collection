"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type { ApiError } from "@/lib/http";
import type { BoardGame } from "@/lib/games";

type SubmitState = "idle" | "submitting" | "error" | "success";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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
    typeof game.playCount === "number" &&
    (game.complexity === "Light" ||
      game.complexity === "Medium" ||
      game.complexity === "Heavy") &&
    (typeof game.coverImageUrl === "string" || game.coverImageUrl === null)
  );
}

function isApiError(value: unknown): value is ApiError {
  if (
    typeof value !== "object" ||
    value === null ||
    !("error" in value) ||
    typeof value.error !== "string"
  ) {
    return false;
  }

  return (
    !("fields" in value) ||
    (typeof value.fields === "object" &&
      value.fields !== null &&
      !Array.isArray(value.fields) &&
      Object.values(value.fields).every((field) => typeof field === "string"))
  );
}

export default function NewGamePage() {
  const [status, setStatus] = useState<SubmitState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [createdGame, setCreatedGame] = useState<BoardGame | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("submitting");
    setError(null);
    setFieldErrors({});

    const formData = new FormData(event.currentTarget);
    const payload = {
      title: String(formData.get("title") ?? ""),
      description: String(formData.get("description") ?? ""),
      minPlayers: Number(formData.get("minPlayers")),
      maxPlayers: Number(formData.get("maxPlayers")),
      playTimeMinutes: Number(formData.get("playTimeMinutes")),
      complexity: String(formData.get("complexity") ?? ""),
      coverImageUrl: String(formData.get("coverImageUrl") ?? "").trim() || null,
    };

    try {
      const response = await fetch("/api/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const value: unknown = await response.json();

      if (!response.ok) {
        if (isApiError(value)) {
          setError(value.error);
          setFieldErrors(value.fields ?? {});
        } else {
          setError(`The API answered ${response.status}.`);
        }
        setStatus("error");
        return;
      }

      if (
        typeof value !== "object" ||
        value === null ||
        !("game" in value) ||
        !isBoardGame(value.game)
      ) {
        throw new Error("The API returned an invalid game.");
      }

      setCreatedGame(value.game);
      setStatus("success");
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Network error.",
      );
      setStatus("error");
    }
  }

  return (
    <main className="py-8">
      <h1 className="text-3xl font-bold tracking-tight">Add a game</h1>
      <p className="mt-2 max-w-2xl text-zinc-600">
        Add a board game to the shared collection.
      </p>

      {createdGame && (
        <section
          role="status"
          className="mt-6 max-w-2xl rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950"
        >
          <h2 className="text-lg font-semibold">
            {createdGame.title} was added
          </h2>
          <p className="mt-2">{createdGame.description}</p>
          <p className="mt-2 text-sm">
            {createdGame.minPlayers}–{createdGame.maxPlayers} players ·{" "}
            {createdGame.playTimeMinutes} min · {createdGame.complexity}
          </p>
          <Link
            href={`/games/${createdGame.slug}`}
            className="mt-4 inline-block font-semibold underline"
          >
            View game details
          </Link>
        </section>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-8 grid max-w-2xl gap-5 rounded-xl border border-zinc-200 bg-white p-6 text-zinc-900 shadow-sm"
      >
        <label className="grid gap-2 text-sm font-medium">
          Title
          <input
            name="title"
            type="text"
            maxLength={80}
            required
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? "title-error" : undefined}
            className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
          />
          {fieldErrors.title && (
            <span id="title-error" className="font-normal text-red-700">
              {fieldErrors.title}
            </span>
          )}
        </label>

        <label className="grid gap-2 text-sm font-medium">
          Description
          <textarea
            name="description"
            rows={3}
            maxLength={500}
            required
            aria-invalid={Boolean(fieldErrors.description)}
            aria-describedby={
              fieldErrors.description ? "description-error" : undefined
            }
            className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
          />
          {fieldErrors.description && (
            <span id="description-error" className="font-normal text-red-700">
              {fieldErrors.description}
            </span>
          )}
        </label>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="grid gap-2 text-sm font-medium">
            Minimum players
            <input
              name="minPlayers"
              type="number"
              min={1}
              max={12}
              required
              aria-invalid={Boolean(fieldErrors.minPlayers)}
              className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
            />
            {fieldErrors.minPlayers && (
              <span className="font-normal text-red-700">
                {fieldErrors.minPlayers}
              </span>
            )}
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Maximum players
            <input
              name="maxPlayers"
              type="number"
              min={1}
              max={12}
              required
              aria-invalid={Boolean(fieldErrors.maxPlayers)}
              className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
            />
            {fieldErrors.maxPlayers && (
              <span className="font-normal text-red-700">
                {fieldErrors.maxPlayers}
              </span>
            )}
          </label>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="grid gap-2 text-sm font-medium">
            Play time (minutes)
            <input
              name="playTimeMinutes"
              type="number"
              min={1}
              max={600}
              required
              aria-invalid={Boolean(fieldErrors.playTimeMinutes)}
              className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
            />
            {fieldErrors.playTimeMinutes && (
              <span className="font-normal text-red-700">
                {fieldErrors.playTimeMinutes}
              </span>
            )}
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Complexity
            <select
              name="complexity"
              defaultValue=""
              required
              aria-invalid={Boolean(fieldErrors.complexity)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 font-normal"
            >
              <option value="" disabled>
                Choose a level
              </option>
              <option>Light</option>
              <option>Medium</option>
              <option>Heavy</option>
            </select>
            {fieldErrors.complexity && (
              <span className="font-normal text-red-700">
                {fieldErrors.complexity}
              </span>
            )}
          </label>
        </div>

        <label className="grid gap-2 text-sm font-medium">
          Cover image URL (optional)
          <input
            name="coverImageUrl"
            type="url"
            aria-invalid={Boolean(fieldErrors.coverImageUrl)}
            className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
          />
          {fieldErrors.coverImageUrl && (
            <span className="font-normal text-red-700">
              {fieldErrors.coverImageUrl}
            </span>
          )}
        </label>

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={status === "submitting"}
          className="w-fit rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60"
        >
          {status === "submitting" ? "Saving..." : "Add game"}
        </button>
      </form>
    </main>
  );
}
