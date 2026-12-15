"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { BoardGame } from "@/lib/games";

type Props = {
  game: BoardGame;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function GameActions({ game }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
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
      const response = await fetch(`/api/games/${encodeURIComponent(game.slug)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const value: unknown = await response.json();

      if (!response.ok) {
        if (isRecord(value) && typeof value.error === "string") {
          setError(value.error);
          if (isRecord(value.fields)) {
            setFieldErrors(
              Object.fromEntries(
                Object.entries(value.fields).filter(
                  (entry): entry is [string, string] =>
                    typeof entry[1] === "string",
                ),
              ),
            );
          }
        } else {
          setError(`The API answered ${response.status}.`);
        }
        return;
      }

      setEditing(false);
      router.refresh();
    } catch (updateError) {
      setError(
        updateError instanceof Error ? updateError.message : "Network error.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);

    try {
      const response = await fetch(`/api/games/${encodeURIComponent(game.slug)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const value: unknown = await response.json();
        setError(
          isRecord(value) && typeof value.error === "string"
            ? value.error
            : `The API answered ${response.status}.`,
        );
        return;
      }

      router.replace("/");
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Network error.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="mt-8 rounded-xl border border-zinc-200 bg-white p-6 text-zinc-900 shadow-sm">
      <h2 className="text-xl font-semibold">Manage game</h2>
      {!editing ? (
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setEditing(true);
            }}
            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
          >
            Edit game
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
          >
            {deleting ? "Deleting..." : "Delete game"}
          </button>
        </div>
      ) : (
        <form onSubmit={handleUpdate} className="mt-5 grid gap-5">
          <label className="grid gap-2 text-sm font-medium">
            Title
            <input
              name="title"
              type="text"
              defaultValue={game.title}
              maxLength={80}
              required
              aria-invalid={Boolean(fieldErrors.title)}
              className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
            />
            {fieldErrors.title && (
              <span className="font-normal text-red-700">{fieldErrors.title}</span>
            )}
          </label>

          <label className="grid gap-2 text-sm font-medium">
            Description
            <textarea
              name="description"
              defaultValue={game.description}
              rows={3}
              maxLength={500}
              required
              aria-invalid={Boolean(fieldErrors.description)}
              className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
            />
            {fieldErrors.description && (
              <span className="font-normal text-red-700">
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
                defaultValue={game.minPlayers}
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
                defaultValue={game.maxPlayers}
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
                defaultValue={game.playTimeMinutes}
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
                defaultValue={game.complexity}
                required
                aria-invalid={Boolean(fieldErrors.complexity)}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 font-normal"
              >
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
              defaultValue={game.coverImageUrl ?? ""}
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

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setError(null);
                setFieldErrors({});
              }}
              disabled={saving}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {!editing && error && (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
